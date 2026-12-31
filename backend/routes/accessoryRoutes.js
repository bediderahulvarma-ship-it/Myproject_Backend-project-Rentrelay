const express = require('express');
const accessoryController = require('../controllers/accessoryController');
const { authenticateUser, authorizeRoles } = require('../middleware/auth');
const { validateObjectId, validateRequest } = require('../middleware/validateRequest');
const {
  validateCreateAccessory,
  validateUpdateAccessory,
} = require('../validators/accessoryValidator');

const router = express.Router();

router.get('/', accessoryController.listAccessories);

router.post(
  '/',
  authenticateUser,
  authorizeRoles('admin'),
  validateRequest(validateCreateAccessory),
  accessoryController.createAccessory
);

router.put(
  '/:id',
  authenticateUser,
  validateObjectId('id'),
  authorizeRoles('admin'),
  validateRequest(validateUpdateAccessory),
  accessoryController.updateAccessory
);

router.delete(
  '/:id',
  authenticateUser,
  validateObjectId('id'),
  authorizeRoles('admin'),
  accessoryController.deleteAccessory
);

module.exports = router;
