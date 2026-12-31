const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { validateEnv } = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Equipment = require('../models/Equipment');
const Accessory = require('../models/Accessory');

const CATALOG_ITEMS = [
  // Cameras (8)
  {
    name: 'Canon EOS R6 Mark II',
    category: 'Cameras',
    brand: 'Canon',
    model: 'EOS R6 Mark II',
    description:
      '24.2MP full-frame mirrorless camera with 4K 60p oversampled video, dual UHS-II SD slots, and dual batteries.',
    pricePerDay: 2200,
    quantity: 3,
    condition: 'excellent',
    status: 'available',
    location: 'Koramangala Studio Hub',
    images: [
      'https://images.unsplash.com/photo-1519183071298-a2962feb14f4?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Sony Alpha A7 IV',
    category: 'Cameras',
    brand: 'Sony',
    model: 'ILCE-7M4',
    description:
      '33MP full-frame hybrid mirrorless body featuring real-time Eye AF, 10-bit 4:2:2 video, and 5-axis IBIS.',
    pricePerDay: 2100,
    quantity: 3,
    condition: 'excellent',
    status: 'available',
    location: 'Indiranagar Studio Hub',
    images: [
      'https://images.unsplash.com/photo-1581591524425-c7e0978865fc?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Sony FX3 Cinema Line',
    category: 'Cameras',
    brand: 'Sony',
    model: 'ILME-FX3',
    description:
      'Full-frame 4K 120p cinema camera with S-Cinetone color science, active cooling fan, and XLR top handle.',
    pricePerDay: 3400,
    quantity: 2,
    condition: 'new',
    status: 'available',
    location: 'Koramangala Studio Hub',
    images: [
      'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Nikon Z6 III',
    category: 'Cameras',
    brand: 'Nikon',
    model: 'Z6 III',
    description:
      'Partially stacked 24.5MP full-frame sensor with fast continuous shooting and internal N-RAW video.',
    pricePerDay: 1950,
    quantity: 2,
    condition: 'new',
    status: 'available',
    location: 'Jayanagar Rental Hub',
    images: [
      'https://images.unsplash.com/photo-1516724562728-afc824a36e84?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Fujifilm X-T5',
    category: 'Cameras',
    brand: 'Fujifilm',
    model: 'X-T5',
    description:
      '40.2MP APS-C mirrorless body with classic exposure dials, 7-stop IBIS, and film simulation profiles.',
    pricePerDay: 1650,
    quantity: 3,
    condition: 'excellent',
    status: 'available',
    location: 'HSR Layout Studio Hub',
    images: [
      'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Canon EOS R5',
    category: 'Cameras',
    brand: 'Canon',
    model: 'EOS R5',
    description:
      '45MP high-resolution full-frame camera capable of 8K RAW internal video for commercial shoots and portraits.',
    pricePerDay: 3200,
    quantity: 2,
    condition: 'excellent',
    status: 'available',
    location: 'HSR Layout Studio Hub',
    images: [
      'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Panasonic Lumix S5 IIX',
    category: 'Cameras',
    brand: 'Panasonic',
    model: 'Lumix S5 IIX',
    description:
      'Full-frame phase-hybrid AF cinema hybrid camera with ProRes RAW recording and active heat dispersion.',
    pricePerDay: 2400,
    quantity: 2,
    condition: 'new',
    status: 'available',
    location: 'Indiranagar Studio Hub',
    images: [
      'https://images.unsplash.com/photo-1510127034890-ba27508e9f1c?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'GoPro HERO13 Black Creator',
    category: 'Cameras',
    brand: 'GoPro',
    model: 'HERO13 Black',
    description:
      '5.3K60 waterproof action camera kit with Enduro batteries, Volta grip, and helmet/handlebar mounts.',
    pricePerDay: 850,
    quantity: 4,
    condition: 'excellent',
    status: 'available',
    location: 'Koramangala Studio Hub',
    images: [
      'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=1000&q=80',
    ],
  },

  // Cars (8)
  {
    name: 'Toyota Fortuner 4x4 AT',
    category: 'Cars',
    brand: 'Toyota',
    model: 'Fortuner',
    description:
      '7-seater full-size SUV with automatic transmission, 4x4 drivetrain, cruise control, and spacious luggage bay.',
    pricePerDay: 4800,
    quantity: 2,
    condition: 'excellent',
    status: 'available',
    location: 'Whitefield Fleet Hub',
    images: [
      'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Mahindra Thar LX Hard Top',
    category: 'Cars',
    brand: 'Mahindra',
    model: 'Thar LX',
    description:
      'Iconic 4x4 adventure SUV with hard-top roof, touchscreen infotainment, and high ground clearance.',
    pricePerDay: 3600,
    quantity: 2,
    condition: 'excellent',
    status: 'available',
    location: 'Koramangala Fleet Hub',
    images: [
      'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Hyundai Creta SX',
    category: 'Cars',
    brand: 'Hyundai',
    model: 'Creta SX',
    description:
      'Popular mid-size 5-seater SUV with panoramic sunroof, Android Auto/CarPlay, and comfortable highway ride.',
    pricePerDay: 3100,
    quantity: 3,
    condition: 'excellent',
    status: 'available',
    location: 'Indiranagar Fleet Hub',
    images: [
      'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Kia Seltos HTX',
    category: 'Cars',
    brand: 'Kia',
    model: 'Seltos HTX',
    description:
      'Refined compact SUV featuring 10.25-inch navigation display, rear camera, and spacious weekend boot.',
    pricePerDay: 3250,
    quantity: 2,
    condition: 'new',
    status: 'available',
    location: 'Indiranagar Fleet Hub',
    images: [
      'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Tata Nexon XZ+',
    category: 'Cars',
    brand: 'Tata',
    model: 'Nexon XZ+',
    description:
      '5-star safety rated compact SUV with high ground clearance, multi-drive modes, and chilled AC.',
    pricePerDay: 2200,
    quantity: 3,
    condition: 'good',
    status: 'available',
    location: 'Hebbal Fleet Hub',
    images: [
      'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Honda City ZX CVT',
    category: 'Cars',
    brand: 'Honda',
    model: 'City ZX',
    description:
      'Spacious 5-seater automatic petrol sedan with lane-watch camera, cruise control, and clean AC cabin.',
    pricePerDay: 2600,
    quantity: 2,
    condition: 'excellent',
    status: 'available',
    location: 'HSR Layout Fleet Hub',
    images: [
      'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Maruti Suzuki Jimny Alpha 4x4',
    category: 'Cars',
    brand: 'Maruti Suzuki',
    model: 'Jimny Alpha',
    description:
      'Compact ladder-frame 4x4 off-roader with AllGrip Pro transfer case, LED headlamps, and hill descent control.',
    pricePerDay: 2950,
    quantity: 2,
    condition: 'new',
    status: 'available',
    location: 'Koramangala Fleet Hub',
    images: [
      'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'MG Hector Sharp Pro',
    category: 'Cars',
    brand: 'MG',
    model: 'Hector Sharp Pro',
    description:
      'Plush highway cruiser SUV with 14-inch portrait infotainment, 360-degree camera, and panoramic sunroof.',
    pricePerDay: 3500,
    quantity: 2,
    condition: 'excellent',
    status: 'available',
    location: 'Whitefield Fleet Hub',
    images: [
      'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1000&q=80',
    ],
  },

  // Bikes (8)
  {
    name: 'Royal Enfield Classic 350',
    category: 'Bikes',
    brand: 'Royal Enfield',
    model: 'Classic 350',
    description:
      'Iconic J-series thumper cruiser tuned for relaxed city rides and weekend highway trips with ISI helmet.',
    pricePerDay: 1100,
    quantity: 4,
    condition: 'good',
    status: 'available',
    location: 'Koramangala Moto Hub',
    images: [
      'https://images.unsplash.com/photo-1599819811279-d5ad9cccf838?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Royal Enfield Himalayan 450',
    category: 'Bikes',
    brand: 'Royal Enfield',
    model: 'Himalayan 450',
    description:
      'Adventure touring motorcycle with Tripper navigation, long-travel suspension, and dual-channel ABS.',
    pricePerDay: 1450,
    quantity: 3,
    condition: 'excellent',
    status: 'available',
    location: 'Indiranagar Moto Hub',
    images: [
      'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'KTM Duke 390',
    category: 'Bikes',
    brand: 'KTM',
    model: '390 Duke',
    description:
      'Lightweight street naked motorcycle with quickshifter, cornering ABS, and full-color TFT display.',
    pricePerDay: 1400,
    quantity: 2,
    condition: 'excellent',
    status: 'available',
    location: 'HSR Layout Moto Hub',
    images: [
      'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Bajaj Pulsar NS200',
    category: 'Bikes',
    brand: 'Bajaj',
    model: 'Pulsar NS200',
    description:
      'Agile 200cc liquid-cooled streetfighter with perimeter frame and USD front forks for nimble city rides.',
    pricePerDay: 850,
    quantity: 4,
    condition: 'good',
    status: 'available',
    location: 'Jayanagar Moto Hub',
    images: [
      'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Yamaha R15 V4',
    category: 'Bikes',
    brand: 'Yamaha',
    model: 'R15 V4',
    description:
      '155cc liquid-cooled sport motorcycle featuring USD front forks, traction control, and slipper clutch.',
    pricePerDay: 950,
    quantity: 3,
    condition: 'good',
    status: 'available',
    location: 'Koramangala Moto Hub',
    images: [
      'https://upload.wikimedia.org/wikipedia/commons/b/bc/Yamaha_R15_V3.0.jpg',
    ],
  },
  {
    name: 'Honda CB350 Hness',
    category: 'Bikes',
    brand: 'Honda',
    model: 'CB350',
    description:
      'Smooth retro-classic 350cc roadster with selectable torque control and comfortable pillion seat.',
    pricePerDay: 1050,
    quantity: 3,
    condition: 'excellent',
    status: 'available',
    location: 'Jayanagar Moto Hub',
    images: [
      'https://images.unsplash.com/photo-1558980664-769d59546b3d?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Triumph Speed 400',
    category: 'Bikes',
    brand: 'Triumph',
    model: 'Speed 400',
    description:
      'Torquey 398cc modern-classic roadster with gold USD forks, ride-by-wire throttle, and dual ABS.',
    pricePerDay: 1350,
    quantity: 3,
    condition: 'new',
    status: 'available',
    location: 'Indiranagar Moto Hub',
    images: [
      'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=1000&q=80',
    ],
  },
  {
    name: 'Kawasaki Ninja 300',
    category: 'Bikes',
    brand: 'Kawasaki',
    model: 'Ninja 300',
    description:
      'Parallel-twin faired sport tourer with assist-and-slipper clutch and smooth highway cruising manners.',
    pricePerDay: 1850,
    quantity: 2,
    condition: 'excellent',
    status: 'available',
    location: 'HSR Layout Moto Hub',
    images: [
      'https://images.unsplash.com/photo-1449426468159-d96dbf08f19f?auto=format&fit=crop&w=1000&q=80',
    ],
  },
];

const ACCESSORY_ITEMS = [
  {
    name: 'Canon RF 24-70mm F2.8 L IS USM',
    type: 'Lens',
    brand: 'Canon',
    model: 'RF 24-70mm F2.8L',
    description:
      'Flagship standard zoom lens with fast f/2.8 constant aperture and 5-stop optical image stabilization.',
    pricePerDay: 1200,
    compatibleBrands: ['Canon'],
    compatibleModels: ['EOS R6 Mark II', 'EOS R5'],
    compatibilityLabel: 'Canon EOS R6 Mark II, Canon EOS R5',
    status: 'available',
    images: [
      'https://images.unsplash.com/photo-1617005082133-548c4dd27f35?auto=format&fit=crop&w=900&q=80',
    ],
  },
  {
    name: 'Canon RF 70-200mm F2.8 L IS USM',
    type: 'Lens',
    brand: 'Canon',
    model: 'RF 70-200mm F2.8L',
    description:
      'Compact telephoto L-series zoom ideal for events, sports, weddings, and compressed portrait photography.',
    pricePerDay: 1500,
    compatibleBrands: ['Canon'],
    compatibleModels: ['EOS R6 Mark II', 'EOS R5'],
    compatibilityLabel: 'Canon EOS R6 Mark II, Canon EOS R5',
    status: 'available',
    images: [
      'https://images.unsplash.com/photo-1606983340126-99ab4feaa64a?auto=format&fit=crop&w=900&q=80',
    ],
  },
  {
    name: 'Sony FE 24-70mm F2.8 GM II',
    type: 'Lens',
    brand: 'Sony',
    model: 'SEL2470GM2',
    description:
      'Lightweight G Master II standard zoom with four XD linear AF motors and aperture de-click switch.',
    pricePerDay: 1350,
    compatibleBrands: ['Sony'],
    compatibleModels: ['ILCE-7M4', 'ILME-FX3'],
    compatibilityLabel: 'Sony Alpha A7 IV, Sony FX3',
    status: 'available',
    images: [
      'https://images.unsplash.com/photo-1495707902641-75cac588d2e9?auto=format&fit=crop&w=900&q=80',
    ],
  },
  {
    name: 'Sony FE 70-200mm F2.8 GM OSS II',
    type: 'Lens',
    brand: 'Sony',
    model: 'SEL70200GM2',
    description:
      'Professional telephoto G Master II zoom with Optical SteadyShot and crisp edge-to-edge sharpness.',
    pricePerDay: 1650,
    compatibleBrands: ['Sony'],
    compatibleModels: ['ILCE-7M4', 'ILME-FX3'],
    compatibilityLabel: 'Sony Alpha A7 IV, Sony FX3',
    status: 'available',
    images: [
      'https://images.unsplash.com/photo-1500634245200-e5245c7574ef?auto=format&fit=crop&w=900&q=80',
    ],
  },
  {
    name: 'Sigma 18-50mm F2.8 DC DN',
    type: 'Lens',
    brand: 'Sigma',
    model: '18-50mm F2.8 DC DN',
    description:
      'Compact constant f/2.8 zoom lens for mirrorless cameras, great for gimbals and travel vlogging.',
    pricePerDay: 650,
    compatibleBrands: ['Sony', 'Fujifilm'],
    compatibleModels: ['ILCE-7M4', 'ILME-FX3', 'X-T5'],
    compatibilityLabel: 'Sony E-mount & Fujifilm X-T5',
    status: 'available',
    images: [
      'https://images.unsplash.com/photo-1617005082133-548c4dd27f35?auto=format&fit=crop&w=900&q=80',
    ],
  },
  {
    name: 'Nikon NIKKOR Z 24-70mm f/2.8 S',
    type: 'Lens',
    brand: 'Nikon',
    model: 'NIKKOR Z 24-70mm',
    description:
      'Fast Z-mount professional standard zoom with Nano Crystal and ARNEO anti-reflective coatings.',
    pricePerDay: 1250,
    compatibleBrands: ['Nikon'],
    compatibleModels: ['Z6 III'],
    compatibilityLabel: 'Nikon Z6 III',
    status: 'available',
    images: [
      'https://images.unsplash.com/photo-1606983340126-99ab4feaa64a?auto=format&fit=crop&w=900&q=80',
    ],
  },
  {
    name: 'Fujifilm XF 16-55mm F2.8 R LM WR',
    type: 'Lens',
    brand: 'Fujifilm',
    model: 'XF 16-55mm F2.8',
    description:
      'Weather-sealed Red Badge constant f/2.8 zoom engineered for high-resolution X-Trans sensors.',
    pricePerDay: 900,
    compatibleBrands: ['Fujifilm'],
    compatibleModels: ['X-T5'],
    compatibilityLabel: 'Fujifilm X-T5',
    status: 'available',
    images: [
      'https://images.unsplash.com/photo-1495707902641-75cac588d2e9?auto=format&fit=crop&w=900&q=80',
    ],
  },
  {
    name: 'Rode VideoMic Pro+ Shotgun Mic',
    type: 'Audio',
    brand: 'Rode',
    model: 'VideoMic Pro+',
    description:
      'Directional on-camera condenser microphone with rechargeable LB-1 battery and high-pass filter.',
    pricePerDay: 400,
    compatibleBrands: ['Universal'],
    compatibleModels: [],
    compatibilityLabel: 'All Canon, Sony, Nikon & Fujifilm cameras',
    status: 'available',
    images: [],
  },
  {
    name: 'DJI RS 3 Pro Gimbal Stabilizer',
    type: 'Tripod & Stabilization',
    brand: 'DJI',
    model: 'RS 3 Pro',
    description:
      'Carbon-fiber 3-axis cinema gimbal stabilizer supporting up to 4.5kg full-frame camera + zoom lens payloads.',
    pricePerDay: 850,
    compatibleBrands: ['Universal'],
    compatibleModels: [],
    compatibilityLabel: 'All mirrorless & cinema camera bodies',
    status: 'available',
    images: [],
  },
];

async function seedAccessories({ ownerId }) {
  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const item of ACCESSORY_ITEMS) {
    const existing = await Accessory.findOne({
      name: item.name,
      brand: item.brand,
    });

    if (existing) {
      let dirty = false;
      const desiredModels = item.compatibleModels || [];
      if (JSON.stringify(existing.compatibleModels || []) !== JSON.stringify(desiredModels)) {
        existing.compatibleModels = desiredModels;
        existing.compatibleBrands = item.compatibleBrands || [];
        existing.compatibilityLabel = item.compatibilityLabel || '';
        dirty = true;
      }
      if ((!existing.images || existing.images.length === 0) && item.images.length > 0) {
        existing.images = item.images;
        dirty = true;
      }
      if (dirty) {
        await existing.save();
        updated += 1;
      } else {
        skipped += 1;
      }
      continue;
    }

    await Accessory.create({
      ...item,
      operatorId: ownerId,
    });
    inserted += 1;
  }

  return {
    totalAccessoryItems: ACCESSORY_ITEMS.length,
    inserted,
    updated,
    skipped,
    alreadyExisted: updated + skipped,
  };
}

async function seedEquipmentCatalog({ ownerId }) {
  let inserted = 0;
  let skipped = 0;
  let updated = 0;

  for (const item of CATALOG_ITEMS) {
    const existing = await Equipment.findOne({
      brand: item.brand,
      model: item.model,
      category: item.category,
    });

    if (existing) {
      // Preserve existing pricing/bookings; sync refreshed external catalog photos if not custom-uploaded
      const currentFirst = existing.images?.[0] || '';
      const desiredFirst = item.images?.[0] || '';
      const isCustomUpload =
        currentFirst.startsWith('/uploads/') && !currentFirst.includes('yamaha-r15.jpg');
      if (!isCustomUpload && desiredFirst && currentFirst !== desiredFirst) {
        existing.images = item.images;
        await existing.save();
        updated += 1;
      } else {
        skipped += 1;
      }
      continue;
    }

    await Equipment.create({
      ...item,
      operatorId: ownerId,
    });
    inserted += 1;
  }

  const accessories = await seedAccessories({ ownerId });

  return {
    totalCatalogItems: CATALOG_ITEMS.length,
    inserted,
    updated,
    skipped,
    alreadyExisted: updated + skipped,
    accessories,
  };
}

/**
 * Resolve a valid catalog owner without granting or hardcoding admin access.
 * Prefers an active Admin user; falls back to an unloginable system catalog hub account if needed.
 */
async function resolveCatalogOwner() {
  const adminUser = await User.findOne({
    role: 'admin',
    accountStatus: 'active',
    isDeleted: false,
  });

  if (adminUser) {
    return adminUser;
  }

  const hubEmail = 'catalog-hub@rentrelay.local';
  let hubOwner = await User.findOne({ email: hubEmail });
  if (!hubOwner) {
    const unguessableHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12);
    hubOwner = await User.create({
      name: 'RentRelay Local Hub',
      email: hubEmail,
      password: unguessableHash,
      phone: '9000000001',
      role: 'operator',
      accountStatus: 'active',
    });
  }
  return hubOwner;
}

async function runSeedCli() {
  validateEnv({ requireDb: true });
  await connectDB();

  try {
    const owner = await resolveCatalogOwner();
    const summary = await seedEquipmentCatalog({ ownerId: owner._id });
    console.log('[SeedEquipment] Catalog & accessories seeding completed:', summary);
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  runSeedCli().catch((err) => {
    console.error('[SeedEquipment] Failed:', err.message);
    process.exit(1);
  });
}

module.exports = {
  CATALOG_ITEMS,
  ACCESSORY_ITEMS,
  seedEquipmentCatalog,
  seedAccessories,
};
