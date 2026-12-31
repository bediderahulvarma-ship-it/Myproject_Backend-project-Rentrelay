const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { JWT_SECRET, JWT_EXPIRES_IN, NODE_ENV } = require('../config/env');

const AUTH_COOKIE_NAME = 'rentrelay_token';
const CSRF_COOKIE_NAME = 'rentrelay_csrf';
const STATE_CHANGING_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

/**
 * Create a signed JWT containing userId, role, and tokenVersion.
 */
function signAuthToken(user) {
  const payload = {
    userId: user._id.toString(),
    role: user.role,
    tokenVersion: user.tokenVersion,
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Build cookie flags:
 * - Local development/test uses sameSite='lax' over HTTP.
 * - Production HTTPS cross-origin uses sameSite='none' + secure=true.
 */
function getCookieOptions({ httpOnly = true, maxAgeMs = 60 * 60 * 1000 } = {}) {
  const isProd = NODE_ENV === 'production';
  const sameSite = process.env.COOKIE_SAME_SITE || (isProd ? 'none' : 'lax');
  const secure = isProd || sameSite === 'none';

  return {
    httpOnly,
    secure,
    sameSite,
    path: '/',
    maxAge: maxAgeMs,
  };
}

/**
 * Store the JWT in an HttpOnly cookie and a matching CSRF token in a readable cookie.
 */
function setAuthCookies(res, token) {
  const csrfToken = crypto.randomBytes(24).toString('hex');
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions({ httpOnly: true }));
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCookieOptions({ httpOnly: false }));
  return csrfToken;
}

/**
 * Remove both auth and CSRF cookies on logout.
 */
function clearAuthCookies(res) {
  const isProd = NODE_ENV === 'production';
  const sameSite = process.env.COOKIE_SAME_SITE || (isProd ? 'none' : 'lax');
  const secure = isProd || sameSite === 'none';

  res.clearCookie(AUTH_COOKIE_NAME, { httpOnly: true, secure, sameSite, path: '/' });
  res.clearCookie(CSRF_COOKIE_NAME, { httpOnly: false, secure, sameSite, path: '/' });
}

/**
 * Read the JWT either from the HttpOnly cookie or from the Authorization Bearer header.
 */
function extractToken(req) {
  if (req.cookies && req.cookies[AUTH_COOKIE_NAME]) {
    return { token: req.cookies[AUTH_COOKIE_NAME], authMethod: 'cookie' };
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      return { token, authMethod: 'bearer' };
    }
  }

  return { token: null, authMethod: null };
}

/**
 * Double-submit CSRF check: cookie CSRF token must match X-CSRF-Token header.
 */
function hasValidCsrfToken(req) {
  const cookieCsrf = req.cookies ? req.cookies[CSRF_COOKIE_NAME] : null;
  const headerCsrf = req.get('x-csrf-token');

  if (typeof cookieCsrf !== 'string' || typeof headerCsrf !== 'string') {
    return false;
  }
  if (cookieCsrf.length === 0 || cookieCsrf.length !== headerCsrf.length) {
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(cookieCsrf), Buffer.from(headerCsrf));
}

/**
 * Middleware: Verify JWT token, load user from MongoDB, and check account status.
 */
async function authenticateUser(req, _res, next) {
  try {
    const { token, authMethod } = extractToken(req);
    if (!token) {
      return next(new ApiError(401, 'Authentication required. Please log in.'));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (_err) {
      return next(new ApiError(401, 'Invalid or expired authentication token.'));
    }

    if (!decoded || !decoded.userId) {
      return next(new ApiError(401, 'Malformed authentication token.'));
    }

    const user = await User.findById(decoded.userId).select('-password');
    if (!user || user.isDeleted) {
      return next(new ApiError(401, 'Authentication failed. Account no longer exists.'));
    }

    if (user.accountStatus === 'suspended') {
      return next(
        new ApiError(403, 'Your account has been suspended. Please contact an administrator.')
      );
    }

    // tokenVersion increases on logout/password change to invalidate old tokens
    if (decoded.tokenVersion !== user.tokenVersion) {
      return next(new ApiError(401, 'Session is no longer valid. Please log in again.'));
    }

    const isWriteMethod = STATE_CHANGING_METHODS.includes(req.method);
    if (authMethod === 'cookie' && isWriteMethod && !hasValidCsrfToken(req)) {
      return next(new ApiError(403, 'Invalid or missing CSRF token.'));
    }

    req.user = user;
    req.authMethod = authMethod;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Middleware: Allow access only to specific user roles (e.g., 'admin', 'customer').
 */
function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You are not authorized to perform this action.'));
    }
    return next();
  };
}

/**
 * Middleware: Block pending/unapproved operators from creating or updating inventory.
 */
function requireApprovedOperator(req, _res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required.'));
  }
  if (req.user.role === 'operator' && req.user.accountStatus !== 'active') {
    return next(
      new ApiError(
        403,
        'Your operator account is pending administrator approval and cannot perform this action yet.'
      )
    );
  }
  return next();
}

/**
 * Middleware: Verify the logged-in user owns the resource (admins can always access).
 */
function checkOwnership(resolveOwnerId, { allowAdmin = true } = {}) {
  return async (req, _res, next) => {
    try {
      if (!req.user) {
        return next(new ApiError(401, 'Authentication required.'));
      }
      if (allowAdmin && req.user.role === 'admin') {
        return next();
      }

      const ownerId = await resolveOwnerId(req);
      if (!ownerId) {
        return next(new ApiError(404, 'Requested resource was not found.'));
      }
      if (ownerId.toString() !== req.user._id.toString()) {
        return next(
          new ApiError(403, 'You do not have permission to access or modify this resource.')
        );
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = {
  AUTH_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  signAuthToken,
  setAuthCookies,
  clearAuthCookies,
  authenticateUser,
  authorizeRoles,
  requireApprovedOperator,
  checkOwnership,
};
