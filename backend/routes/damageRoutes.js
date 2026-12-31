const express = require('express');
const damageController = require('../controllers/damageController');
const {
  authenticateUser,
  authorizeRoles,
  requireApprovedOperator,
} = require('../middleware/auth');
const { validateObjectId, validateRequest } = require('../middleware/validateRequest');
const {
  validateCreateDamageReport,
  validateUpdateDamageReport,
} = require('../validators/damageValidator');
const { createImageUploader } = require('../services/uploadService');

const router = express.Router();
const uploadDamageImages = createImageUploader('damage-reports', 5);

router.post(
  '/',
  authenticateUser,
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  uploadDamageImages.array('images', 5),
  validateRequest(validateCreateDamageReport),
  damageController.createDamageReport
);

router.get(
  '/',
  authenticateUser,
  authorizeRoles('operator', 'admin'),
  damageController.listDamageReports
);

router.get(
  '/:id',
  authenticateUser,
  validateObjectId('id'),
  authorizeRoles('operator', 'admin'),
  damageController.getDamageReportById
);

router.patch(
  '/:id',
  authenticateUser,
  validateObjectId('id'),
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  validateRequest(validateUpdateDamageReport),
  damageController.updateDamageReport
);

module.exports = router;
