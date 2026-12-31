const bcrypt = require('bcrypt');
const { validateEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Equipment = require('../models/Equipment');

/**
 * Optional demo catalog seeder for local testing against MongoDB Atlas.
 * Requires DEMO_DEFAULT_PASSWORD in backend/.env (never uses hardcoded credentials in code).
 */
async function seedDemo() {
  try {
    validateEnv({ requireDb: true });
    const demoPassword = process.env.DEMO_DEFAULT_PASSWORD;
    if (!demoPassword || demoPassword.length < 8) {
      throw new Error(
        'Set DEMO_DEFAULT_PASSWORD (min 8 chars) in backend/.env before running seed:demo.'
      );
    }

    await connectDB();
    const hashedPassword = await bcrypt.hash(demoPassword, 12);

    const operator = await User.findOneAndUpdate(
      { email: 'operator@rentrelay.local' },
      {
        $setOnInsert: {
          name: 'Apex Local Rentals',
          email: 'operator@rentrelay.local',
          password: hashedPassword,
          phone: '9876543210',
          role: 'operator',
          accountStatus: 'active',
        },
      },
      { upsert: true, new: true }
    );

    await User.findOneAndUpdate(
      { email: 'customer@rentrelay.local' },
      {
        $setOnInsert: {
          name: 'Aarav Sharma',
          email: 'customer@rentrelay.local',
          password: hashedPassword,
          phone: '9123456789',
          role: 'customer',
          accountStatus: 'active',
        },
      },
      { upsert: true, new: true }
    );

    const sampleItems = [
      {
        name: 'Canon EOS R6 Mirrorless Camera Kit',
        category: 'Cameras',
        description:
          'Full-frame 20MP mirrorless camera with 24-105mm f/4L lens, two batteries, and dual charger.',
        pricePerDay: 1800,
        quantity: 3,
        condition: 'excellent',
        status: 'available',
        location: 'Koramangala Studio Hub',
        operatorId: operator._id,
      },
      {
        name: 'Bosch GSB 18V-50 Cordless Hammer Drill',
        category: 'Bikes',
        description:
          'Heavy-duty 18V brushless cordless drill driver with 2x 4.0Ah batteries and masonry bit case.',
        pricePerDay: 450,
        quantity: 5,
        condition: 'good',
        status: 'available',
        location: 'Indiranagar Hardware Depot',
        operatorId: operator._id,
      },
      {
        name: 'Rode Wireless PRO Dual Microphone Set',
        category: 'Cars',
        description:
          'Dual-channel wireless lavalier microphone system with 32-bit float onboard recording and charging case.',
        pricePerDay: 650,
        quantity: 4,
        condition: 'new',
        status: 'available',
        location: 'Koramangala Studio Hub',
        operatorId: operator._id,
      },
    ];

    for (const item of sampleItems) {
      await Equipment.findOneAndUpdate(
        { name: item.name, operatorId: operator._id },
        { $setOnInsert: item },
        { upsert: true, new: true }
      );
    }

    console.log('[SeedDemo] Demo operator, customer, and sample equipment ready in MongoDB.');
  } finally {
    await disconnectDB();
  }
}

seedDemo().catch((err) => {
  console.error('[SeedDemo] Failed:', err.message);
  process.exit(1);
});
