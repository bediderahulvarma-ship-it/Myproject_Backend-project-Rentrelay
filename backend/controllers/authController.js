const bcrypt = require('bcrypt');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const {
  signAuthToken,
  setAuthCookies,
  clearAuthCookies,
} = require('../middleware/auth');
const { recordAudit } = require('../services/auditService');

const SALT_ROUNDS = 12;

function formatUserResponse(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    accountStatus: user.accountStatus,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * POST /api/auth/register
 * Public registration for customers and operators (operators start as 'pending').
 * Public registration never permits 'admin' role.
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone = '', role = 'customer' } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  if (role === 'admin') {
    throw new ApiError(403, 'Administrator accounts cannot be created via public registration.');
  }

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const assignedRole = role === 'operator' ? 'operator' : 'customer';
  const accountStatus = assignedRole === 'operator' ? 'pending' : 'active';

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    phone: phone.trim(),
    role: assignedRole,
    accountStatus,
  });

  await recordAudit({
    userId: user._id,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: user._id,
    description: `New ${assignedRole} registered (${user.email}) with status '${accountStatus}'.`,
  });

  const token = signAuthToken(user);
  const csrfToken = setAuthCookies(res, token);

  const message =
    assignedRole === 'operator'
      ? 'Operator registration submitted. Your account is pending administrator approval.'
      : 'Customer registration successful.';

  return sendSuccess(res, 201, message, {
    user: formatUserResponse(user),
    csrfToken,
  });
});

/**
 * POST /api/auth/login
 * Authenticate existing active/pending user and issue HttpOnly JWT cookie + CSRF token.
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user || user.isDeleted) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isPasswordMatch = await bcrypt.compare(password, user.password);
  if (!isPasswordMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (user.accountStatus === 'suspended') {
    throw new ApiError(403, 'Your account has been suspended. Please contact an administrator.');
  }

  const token = signAuthToken(user);
  const csrfToken = setAuthCookies(res, token);

  await recordAudit({
    userId: user._id,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user._id,
    description: `User ${user.email} (${user.role}) logged in.`,
  });

  return sendSuccess(res, 200, 'Login successful.', {
    user: formatUserResponse(user),
    csrfToken,
  });
});

/**
 * POST /api/auth/logout
 * Invalidate current server-side session tokenVersion and clear auth cookies.
 */
const logout = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } });
  clearAuthCookies(res);

  await recordAudit({
    userId: req.user._id,
    action: 'USER_LOGOUT',
    entityType: 'User',
    entityId: req.user._id,
    description: `User ${req.user.email} logged out.`,
  });

  return sendSuccess(res, 200, 'Logged out successfully.');
});

/**
 * GET /api/auth/me
 * Return authenticated user profile and refresh CSRF token if cookie-authenticated.
 */
const getMe = asyncHandler(async (req, res) => {
  const csrfToken = req.cookies?.rentrelay_csrf || null;
  return sendSuccess(res, 200, 'Current user fetched successfully.', {
    user: formatUserResponse(req.user),
    csrfToken,
  });
});

/**
 * PATCH /api/auth/change-password
 * Verify current password, update bcrypt hash, and rotate tokenVersion.
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user || user.isDeleted) {
    throw new ApiError(404, 'User account not found.');
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    throw new ApiError(401, 'Current password is incorrect.');
  }

  user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
  user.tokenVersion += 1;
  await user.save();

  const newToken = signAuthToken(user);
  const csrfToken = setAuthCookies(res, newToken);

  await recordAudit({
    userId: user._id,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: user._id,
    description: `User ${user.email} changed their password.`,
  });

  return sendSuccess(res, 200, 'Password updated successfully.', {
    csrfToken,
  });
});

module.exports = {
  register,
  login,
  logout,
  getMe,
  changePassword,
};
