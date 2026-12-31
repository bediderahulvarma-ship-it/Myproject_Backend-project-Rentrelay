const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');

const { getAllowedOrigins } = require('./config/env');
const { UPLOADS_ROOT } = require('./services/uploadService');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const equipmentRoutes = require('./routes/equipmentRoutes');
const accessoryRoutes = require('./routes/accessoryRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const handoverRoutes = require('./routes/handoverRoutes');
const damageRoutes = require('./routes/damageRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

// Trust reverse proxy in hosted deployments (Render, Railway, Fly, Vercel) so secure cookies & rate limiting work
app.set('trust proxy', 1);

// Security headers (allow cross-origin image display for frontend dev/prod origin)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS with credentials enabled for HttpOnly cookie sessions
const allowedOrigins = getAllowedOrigins();
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());

// Serve uploaded images from controlled directory
app.use(
  '/uploads',
  express.static(UPLOADS_ROOT, {
    dotfiles: 'deny',
    index: false,
  })
);

// Health check endpoint
app.get('/api/health', (_req, res) => {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const dbStatus = dbStates[mongoose.connection.readyState] || 'unknown';
  res.status(200).json({
    success: true,
    message: 'RentRelay API is running.',
    data: {
      status: 'ok',
      database: dbStatus,
      timestamp: new Date().toISOString(),
    },
  });
});

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/accessories', accessoryRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/handover', handoverRoutes);
app.use('/api/damage-reports', damageRoutes);
app.use('/api/admin', adminRoutes);

// 404 & centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
