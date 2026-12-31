const crypto = require('crypto');
const mongoose = require('mongoose');
const { JWT_SECRET } = require('../config/env');

const QR_VERSION = 2;
const QR_TYPE = 'RENTRELAY_HANDOVER';
const VALID_PURPOSES = ['pickup', 'return'];

/**
 * Derive a 32-byte encryption key from JWT_SECRET so tokens are never stored in plain text.
 */
function getEncryptionKey() {
  const secret = JWT_SECRET || process.env.JWT_SECRET || 'rentrelay_dev_fallback_key_min_32_chars';
  return crypto.createHash('sha256').update(String(secret)).digest();
}

/**
 * Generate a secure random 64-character hex token for single-use QR handover.
 */
function generateRawToken() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * One-way SHA-256 hash stored in MongoDB to verify scanned QR tokens safely.
 */
function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

/**
 * Encrypt the raw token before saving so only the authorized customer can view their active QR.
 */
function encryptToken(rawToken) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(rawToken), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypt the stored token back to the original QR token string for the authorized customer.
 */
function decryptToken(encryptedValue) {
  if (!encryptedValue || typeof encryptedValue !== 'string') {
    return null;
  }

  const parts = encryptedValue.split(':');
  if (parts.length !== 3) {
    return null;
  }

  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

/**
 * Compare two token hashes safely in constant time.
 */
function tokensEqual(hashA, hashB) {
  if (typeof hashA !== 'string' || typeof hashB !== 'string') {
    return false;
  }
  if (hashA.length === 0 || hashA.length !== hashB.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(hashA, 'utf8'), Buffer.from(hashB, 'utf8'));
}

/**
 * Calculate QR expiry time:
 * - Pickup QR expires 24h after booking endDate (minimum 7 days from issuance).
 * - Return QR expires 7 days after booking endDate (minimum 14 days from issuance) so late returns can still be scanned.
 */
function computeQrExpiry(booking, purpose = 'pickup') {
  const oneDayMs = 24 * 60 * 60 * 1000;
  const bookingEndMs = booking && booking.endDate ? new Date(booking.endDate).getTime() : Date.now();
  if (purpose === 'return') {
    return new Date(Math.max(bookingEndMs + 7 * oneDayMs, Date.now() + 14 * oneDayMs));
  }
  return new Date(Math.max(bookingEndMs + oneDayMs, Date.now() + 7 * oneDayMs));
}

/**
 * Build JSON string embedded inside the QR code image, stamped with purpose ('pickup' or 'return').
 */
function buildQrPayload(bookingId, rawToken, purpose = 'pickup') {
  return JSON.stringify({
    v: QR_VERSION,
    type: QR_TYPE,
    purpose,
    bookingId: String(bookingId),
    token: rawToken,
  });
}

/**
 * Create a new active QR token package ('pickup' or 'return') ready to save onto a Booking document.
 */
function buildHandoverQrState(booking, purpose = 'pickup') {
  const safePurpose = VALID_PURPOSES.includes(purpose) ? purpose : 'pickup';
  const rawToken = generateRawToken();
  const tokenHash = hashToken(rawToken);
  const encryptedToken = encryptToken(rawToken);
  const issuedAt = new Date();
  const expiresAt = computeQrExpiry(booking, safePurpose);

  return {
    rawToken,
    purpose: safePurpose,
    qrPayload: buildQrPayload(booking._id, rawToken, safePurpose),
    handoverQrDoc: {
      purpose: safePurpose,
      tokenHash,
      encryptedToken,
      issuedAt,
      expiresAt,
      status: 'active',
      consumedAt: null,
      consumedBy: null,
      revokedAt: null,
    },
  };
}

/**
 * Read bookingId, purpose, and secret token from a scanned QR string or body object.
 * Plain MongoDB ObjectIds without a token are always rejected.
 */
function parseQrCredentials({ qrPayload, bookingId, token, purpose } = {}) {
  let resolvedBookingId = typeof bookingId === 'string' ? bookingId.trim() : '';
  let resolvedToken = typeof token === 'string' ? token.trim() : '';
  let resolvedPurpose = typeof purpose === 'string' ? purpose.trim().toLowerCase() : '';

  if (typeof qrPayload === 'string') {
    const trimmed = qrPayload.trim();
    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object') {
          if (parsed.type && parsed.type !== QR_TYPE) {
            return { valid: false, message: 'Unsupported QR code type.' };
          }
          if (typeof parsed.bookingId === 'string') resolvedBookingId = parsed.bookingId.trim();
          if (typeof parsed.token === 'string') resolvedToken = parsed.token.trim();
          if (typeof parsed.purpose === 'string') {
            resolvedPurpose = parsed.purpose.trim().toLowerCase();
          }
        }
      } catch (_err) {
        return { valid: false, message: 'Malformed QR payload.' };
      }
    } else if (trimmed.startsWith('rr1:') || trimmed.startsWith('rr2:')) {
      const parts = trimmed.split(':');
      if (trimmed.startsWith('rr1:') && parts.length === 3) {
        resolvedBookingId = parts[1].trim();
        resolvedToken = parts[2].trim();
      } else if (trimmed.startsWith('rr2:') && parts.length === 4) {
        resolvedPurpose = parts[1].trim().toLowerCase();
        resolvedBookingId = parts[2].trim();
        resolvedToken = parts[3].trim();
      }
    } else {
      return { valid: false, message: 'Invalid handover QR format.' };
    }
  } else if (qrPayload && typeof qrPayload === 'object') {
    if (typeof qrPayload.bookingId === 'string') resolvedBookingId = qrPayload.bookingId.trim();
    if (typeof qrPayload.token === 'string') resolvedToken = qrPayload.token.trim();
    if (typeof qrPayload.purpose === 'string') {
      resolvedPurpose = qrPayload.purpose.trim().toLowerCase();
    }
  }

  if (!resolvedBookingId || !mongoose.Types.ObjectId.isValid(resolvedBookingId)) {
    return { valid: false, message: 'Valid booking identity is required in QR code.' };
  }

  if (!resolvedToken || resolvedToken.length < 32) {
    return {
      valid: false,
      message: 'Valid single-use handover token is required (plain booking IDs are not accepted).',
    };
  }

  if (resolvedPurpose && !VALID_PURPOSES.includes(resolvedPurpose)) {
    return { valid: false, message: 'Invalid QR purpose.' };
  }

  return {
    valid: true,
    bookingId: resolvedBookingId,
    token: resolvedToken,
    purpose: resolvedPurpose || null,
  };
}

module.exports = {
  QR_TYPE,
  VALID_PURPOSES,
  generateRawToken,
  hashToken,
  encryptToken,
  decryptToken,
  tokensEqual,
  computeQrExpiry,
  buildHandoverQrState,
  buildQrPayload,
  parseQrCredentials,
};
