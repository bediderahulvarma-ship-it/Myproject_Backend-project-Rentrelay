const express = require('express');
const Booking = require('../models/Booking');
const bookingController = require('../controllers/bookingController');
const {
  authenticateUser,
  authorizeRoles,
  requireApprovedOperator,
  checkOwnership,
} = require('../middleware/auth');
const { validateObjectId, validateRequest } = require('../middleware/validateRequest');
const { validateCreateBooking } = require('../validators/bookingValidator');

const router = express.Router();

async function resolveBookingOperator(req) {
  const booking = await Booking.findById(req.params.id).select('operatorId').lean();
  return booking ? booking.operatorId : null;
}

async function resolveBookingCustomer(req) {
  const booking = await Booking.findById(req.params.id).select('customerId').lean();
  return booking ? booking.customerId : null;
}

router.post(
  '/',
  authenticateUser,
  authorizeRoles('customer'),
  validateRequest(validateCreateBooking),
  bookingController.createBooking
);

router.get(
  '/my',
  authenticateUser,
  authorizeRoles('customer'),
  bookingController.getMyBookings
);

router.get(
  '/my-bookings',
  authenticateUser,
  authorizeRoles('customer'),
  bookingController.getMyBookings
);

router.get(
  '/',
  authenticateUser,
  authorizeRoles('operator', 'admin'),
  bookingController.listBookings
);

router.get(
  '/:id/receipt',
  authenticateUser,
  validateObjectId('id'),
  bookingController.getBookingReceipt
);

router.get(
  '/:id',
  authenticateUser,
  validateObjectId('id'),
  bookingController.getBookingById
);

router.patch(
  '/:id/approve',
  authenticateUser,
  validateObjectId('id'),
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  checkOwnership(resolveBookingOperator),
  bookingController.approveBooking
);

router.patch(
  '/:id/reject',
  authenticateUser,
  validateObjectId('id'),
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  checkOwnership(resolveBookingOperator),
  bookingController.rejectBooking
);

router.patch(
  '/:id/cancel',
  authenticateUser,
  validateObjectId('id'),
  authorizeRoles('customer', 'admin'),
  checkOwnership(resolveBookingCustomer),
  bookingController.cancelBooking
);

router.patch(
  '/:id/complete',
  authenticateUser,
  validateObjectId('id'),
  authorizeRoles('operator', 'admin'),
  requireApprovedOperator,
  checkOwnership(resolveBookingOperator),
  bookingController.completeBooking
);

module.exports = router;
