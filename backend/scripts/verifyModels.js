const assert = require('node:assert/strict');
require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');

/**
 * Phase 2 live MongoDB Atlas model verification script.
 * Creates temporary documents, checks validations & ObjectId references,
 * and cleans up all temporary test records before disconnecting.
 */
async function verifyModelsOnAtlas() {
  const createdUserIds = [];
  const createdEquipmentIds = [];
  const createdBookingIds = [];
  const tag = Date.now();

  await connectDB();

  try {
    console.log('[VerifyModels] 1. Testing User model creation & validation...');
    const adminUser = await User.create({
      name: 'Temp Verification Admin',
      email: `verify-admin-${tag}@rentrelay.test`,
      password: 'temporary_hashed_value_123',
      phone: '9000000001',
      role: 'admin',
      accountStatus: 'active',
    });
    createdUserIds.push(adminUser._id);

    const customerUser = await User.create({
      name: 'Temp Verification Customer',
      email: `verify-customer-${tag}@rentrelay.test`,
      password: 'temporary_hashed_value_123',
      phone: '9000000002',
      role: 'customer',
      accountStatus: 'active',
    });
    createdUserIds.push(customerUser._id);

    // Ensure invalid role is rejected
    let roleRejected = false;
    try {
      await User.create({
        name: 'Invalid Role User',
        email: `invalid-role-${tag}@rentrelay.test`,
        password: 'temporary_hashed_value_123',
        phone: '9000000003',
        role: 'invalid_role',
      });
    } catch (err) {
      if (err.name === 'ValidationError') roleRejected = true;
    }
    assert.equal(roleRejected, true, 'Invalid user role should be rejected');

    console.log('[VerifyModels] 2. Testing Equipment model (Cameras, Cars, Bikes) & validation...');
    const camera = await Equipment.create({
      name: 'Temp Sony ZV-E10',
      category: 'Cameras',
      brand: 'Sony',
      model: 'ZV-E10',
      description: 'Temporary camera verification document.',
      pricePerDay: 1200,
      quantity: 2,
      status: 'available',
      operatorId: adminUser._id,
    });
    createdEquipmentIds.push(camera._id);

    const bike = await Equipment.create({
      name: 'Temp Yamaha MT-15',
      category: 'Bikes',
      brand: 'Yamaha',
      model: 'MT-15',
      description: 'Temporary bike verification document.',
      pricePerDay: 900,
      quantity: 1,
      status: 'available',
      operatorId: adminUser._id,
    });
    createdEquipmentIds.push(bike._id);

    const car = await Equipment.create({
      name: 'Temp Swift Dzire',
      category: 'Cars',
      brand: 'Maruti Suzuki',
      model: 'Dzire',
      description: 'Temporary car verification document.',
      pricePerDay: 2000,
      quantity: 1,
      status: 'available',
      operatorId: adminUser._id,
    });
    createdEquipmentIds.push(car._id);

    let categoryRejected = false;
    try {
      await Equipment.create({
        name: 'Invalid Category Item',
        category: 'Helicopters',
        description: 'Should fail category enum check.',
        pricePerDay: 5000,
        quantity: 1,
        operatorId: adminUser._id,
      });
    } catch (err) {
      if (err.name === 'ValidationError') categoryRejected = true;
    }
    assert.equal(categoryRejected, true, 'Invalid equipment category should be rejected');

    console.log('[VerifyModels] 3. Testing Booking model ObjectId references & date validation...');
    const booking = await Booking.create({
      customerId: customerUser._id,
      equipmentId: camera._id,
      operatorId: adminUser._id,
      startDate: new Date('2027-04-01'),
      endDate: new Date('2027-04-03'),
      quantity: 1,
      pricePerDaySnapshot: camera.pricePerDay,
      totalAmount: 2400,
    });
    createdBookingIds.push(booking._id);

    const populatedBooking = await Booking.findById(booking._id)
      .populate('customerId', 'name role')
      .populate('equipmentId', 'name category brand')
      .populate('operatorId', 'name role');

    assert.equal(populatedBooking.customerId.name, 'Temp Verification Customer');
    assert.equal(populatedBooking.equipmentId.category, 'Cameras');
    assert.equal(populatedBooking.operatorId.role, 'admin');

    let invalidDateRejected = false;
    try {
      await Booking.create({
        customerId: customerUser._id,
        equipmentId: camera._id,
        operatorId: adminUser._id,
        startDate: new Date('2027-04-10'),
        endDate: new Date('2027-04-08'),
        quantity: 1,
        pricePerDaySnapshot: camera.pricePerDay,
        totalAmount: 1200,
      });
    } catch (err) {
      if (err.name === 'ValidationError') invalidDateRejected = true;
    }
    assert.equal(invalidDateRejected, true, 'Booking endDate before startDate should be rejected');

    console.log('[VerifyModels] All User, Equipment, and Booking validations passed on MongoDB Atlas.');
  } finally {
    if (createdBookingIds.length > 0) {
      await Booking.deleteMany({ _id: { $in: createdBookingIds } });
    }
    if (createdEquipmentIds.length > 0) {
      await Equipment.deleteMany({ _id: { $in: createdEquipmentIds } });
    }
    if (createdUserIds.length > 0) {
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    console.log('[VerifyModels] Temporary verification documents cleaned up.');
    await disconnectDB();
  }
}

verifyModelsOnAtlas().catch((err) => {
  console.error('[VerifyModels] Verification failed:', err.message);
  process.exit(1);
});
