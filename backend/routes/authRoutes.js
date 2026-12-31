const express = require('express');
const authController = require('../controllers/authController');
const { authenticateUser } = require('../middleware/auth');
const { authRateLimiter } = require('../middleware/rateLimiter');
const { validateRequest } = require('../middleware/validateRequest');
const {
  validateRegister,
  validateLogin,
  validateChangePassword,
} = require('../validators/authValidator');

const router = express.Router();

router.post(
  '/register',
  authRateLimiter,
  validateRequest(validateRegister),
  authController.register
);
router.post(
  '/login',
  authRateLimiter,
  validateRequest(validateLogin),
  authController.login
);
router.post('/logout', authenticateUser, authController.logout);
router.get('/me', authenticateUser, authController.getMe);
router.patch(
  '/change-password',
  authenticateUser,
  validateRequest(validateChangePassword),
  authController.changePassword
);

module.exports = router;
