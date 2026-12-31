const express = require('express');
const Equipment = require('../models/Equipment');
const equipmentController = require('../controllers/equipmentController');
const {
  authenticateUser,
  authorizeRoles,
  requireApprovedOperator,
  checkOwnership,
} = require('../middleware/auth');
const { validateObjectId, validateRequest } = require('../middleware/validateRequest');
const {
  validateCreateEquipment,
  validateUpdateEquipment,
} = require('../validators/equipmentValidator');
const { createImageUploader } = require('../services/uploadService');

const router = express.Router();
const uploadEquipmentImages = createImageUploader('equipment', 5);

async function resolveEquipmentOwner(req) {
  const eq = await Equipment.findById(req.params.id).select('operatorId').lean();
  return eq ? eq.operatorId : null;
}

router.get('/', equipmentController.listEquipment);

router.get(
  '/operator/mine',
  authenticateUser,
  authorizeRoles('operator', 'admin'),
  (req, res, next) => {
    req.query.operatorId = req.user._id.toString();
    return next();
  },
  equipmentController.listEquipment
);

router.get(
  '/:id/availability/calendar',
  validateObjectId('id'),
  equipmentController.getEquipmentCalendar
);

router.get(
  '/:id/availability',
  validateObjectId('id'),
  equipmentController.getEquipmentAvailability
);

router.get('/:id', validateObjectId('id'), equipmentController.getEquipmentById);

router.post(
  '/',
  authenticateUser,
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  uploadEquipmentImages.array('images', 5),
  validateRequest(validateCreateEquipment),
  equipmentController.createEquipment
);

router.put(
  '/:id',
  authenticateUser,
  validateObjectId('id'),
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  checkOwnership(resolveEquipmentOwner),
  uploadEquipmentImages.array('images', 5),
  validateRequest(validateUpdateEquipment),
  equipmentController.updateEquipment
);

router.patch(
  '/:id/clear-damage',
  authenticateUser,
  validateObjectId('id'),
  authorizeRoles('admin'),
  equipmentController.clearEquipmentDamage
);

router.delete(
  '/:id',
  authenticateUser,
  validateObjectId('id'),
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  checkOwnership(resolveEquipmentOwner),
  equipmentController.deleteEquipment
);

module.exports = router;
