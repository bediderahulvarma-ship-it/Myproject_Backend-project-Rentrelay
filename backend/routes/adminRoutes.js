const express = require('express');
const adminController = require('../controllers/adminController');
const { authenticateUser, authorizeRoles } = require('../middleware/auth');
const { validateObjectId, validateRequest } = require('../middleware/validateRequest');
const { validateUserStatusUpdate } = require('../validators/adminValidator');

const router = express.Router();

router.use(authenticateUser, authorizeRoles('admin'));

router.get('/dashboard', adminController.getDashboardStats);
router.get('/users', adminController.listUsers);
router.patch(
  '/users/:id/status',
  validateObjectId('id'),
  validateRequest(validateUserStatusUpdate),
  adminController.updateUserStatus
);
router.patch(
  '/operators/:id/approve',
  validateObjectId('id'),
  adminController.approveOperator
);
router.get('/audit-logs', adminController.listAuditLogs);
router.get('/reports/bookings.csv', adminController.exportBookingsCsv);

module.exports = router;
