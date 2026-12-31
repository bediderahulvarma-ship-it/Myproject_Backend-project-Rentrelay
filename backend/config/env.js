const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI = process.env.MONGODB_URI || '';
const JWT_SECRET = process.env.JWT_SECRET || '';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
const FRONTEND_URL =
  process.env.CLIENT_URL || process.env.FRONTEND_URL || 'http://localhost:5173';

function getAllowedOrigins() {
  const raw = [
    process.env.CORS_ORIGINS || '',
    process.env.CLIENT_URL || '',
    process.env.FRONTEND_URL || '',
    NODE_ENV === 'production' ? '' : 'http://localhost:5173',
  ]
    .join(',')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return Array.from(new Set(raw));
}

function validateEnv({ requireDb = true } = {}) {
  const missing = [];
  if (requireDb && !MONGODB_URI) {
    missing.push('MONGODB_URI');
  }
  if (!JWT_SECRET || JWT_SECRET.length < 32) {
    missing.push('JWT_SECRET (must be at least 32 characters)');
  }
  if (missing.length > 0) {
    throw new Error(
      `Missing or invalid required environment variables: ${missing.join(', ')}. Check backend/.env.`
    );
  }
}

module.exports = {
  NODE_ENV,
  PORT,
  MONGODB_URI,
  JWT_SECRET,
  JWT_EXPIRES_IN,
  FRONTEND_URL,
  getAllowedOrigins,
  validateEnv,
};
