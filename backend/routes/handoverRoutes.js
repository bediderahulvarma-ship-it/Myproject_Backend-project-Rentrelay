const express = require('express');
const Booking = require('../models/Booking');
const handoverController = require('../controllers/handoverController');
const {
  authenticateUser,
  authorizeRoles,
  requireApprovedOperator,
  checkOwnership,
} = require('../middleware/auth');
const { validateObjectId, validateRequest } = require('../middleware/validateRequest');
const {
  validatePickupHandover,
  validateReturnHandover,
  validateQrVerifyHandover,
  validateQrScanHandover,
  validateQrReturnScanHandover,
} = require('../validators/handoverValidator');
const { createImageUploader } = require('../services/uploadService');

const router = express.Router();
const uploadHandoverImages = createImageUploader('handovers', 5);

async function resolveBookingOperatorByParam(req) {
  const booking = await Booking.findById(req.params.bookingId).select('operatorId').lean();
  return booking ? booking.operatorId : null;
}

router.post(
  '/',
  authenticateUser,
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  uploadHandoverImages.array('pickupImages', 5),
  validateRequest(validatePickupHandover),
  handoverController.recordPickup
);

// Single-use QR Handover endpoints (registered before /:bookingId wildcard)
router.post(
  '/qr/verify',
  authenticateUser,
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  validateRequest(validateQrVerifyHandover),
  handoverController.verifyHandoverQr
);

router.post(
  '/qr/scan',
  authenticateUser,
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  uploadHandoverImages.array('pickupImages', 5),
  validateRequest(validateQrScanHandover),
  handoverController.scanHandoverQr
);

router.post(
  '/qr/return-scan',
  authenticateUser,
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  uploadHandoverImages.array('returnImages', 5),
  validateRequest(validateQrReturnScanHandover),
  handoverController.scanReturnQr
);

router.get(
  '/qr/:bookingId',
  authenticateUser,
  validateObjectId('bookingId'),
  handoverController.getHandoverQr
);

router.post(
  '/qr/:bookingId/regenerate',
  authenticateUser,
  validateObjectId('bookingId'),
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  checkOwnership(resolveBookingOperatorByParam),
  handoverController.regenerateHandoverQr
);

router.get(
  '/:bookingId',
  authenticateUser,
  validateObjectId('bookingId'),
  handoverController.getHandoverByBookingId
);

router.patch(
  '/:bookingId/return',
  authenticateUser,
  validateObjectId('bookingId'),
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  checkOwnership(resolveBookingOperatorByParam),
  uploadHandoverImages.array('returnImages', 5),
  validateRequest(validateReturnHandover),
  handoverController.recordReturn
);

module.exports = router;
