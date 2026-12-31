// TEMPORARY PHASE 7 FRONTEND SAMPLE DATA
// Used for UI demonstration only. Real backend API integration will replace this in Phase 8.
// Never store real passwords or authentication tokens here.

export const FALLBACK_IMAGES = {
  Cameras:
    'https://images.unsplash.com/photo-1519183071298-a2962feb14f4?auto=format&fit=crop&w=1000&q=80',
  Cars:
    'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1000&q=80',
  Bikes:
    'https://images.unsplash.com/photo-1599819811279-d5ad9cccf838?auto=format&fit=crop&w=1000&q=80',
};

export const OFFLINE_FALLBACK_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0D1119"/><stop offset="100%" stop-color="#1B2232"/></linearGradient></defs><rect width="800" height="500" fill="url(#g)"/><circle cx="400" cy="240" r="68" fill="none" stroke="rgba(34,211,238,0.4)" stroke-width="2"/><circle cx="400" cy="240" r="22" fill="rgba(245,158,11,0.18)" stroke="#22D3EE" stroke-width="2"/><text x="400" y="360" text-anchor="middle" fill="#A5B0C2" font-family="sans-serif" font-size="18" letter-spacing="2">RENTRELAY SHOWROOM</text></svg>'
  );

export const CATEGORIES = [
  {
    id: 'Cameras',
    title: 'Cameras',
    subtitle: 'Full-frame mirrorless bodies, cinema rigs & action cams with compatible lenses',
    image:
      'https://images.unsplash.com/photo-1519183071298-a2962feb14f4?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'Cars',
    title: 'Cars',
    subtitle: '4x4 off-roaders, executive sedans & city SUVs',
    image:
      'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1000&q=80',
  },
  {
    id: 'Bikes',
    title: 'Bikes',
    subtitle: 'Classic cruisers, adventure tourers & twin-cylinder sport bikes',
    image:
      'https://images.unsplash.com/photo-1599819811279-d5ad9cccf838?auto=format&fit=crop&w=1000&q=80',
  },
];

export const SAMPLE_EQUIPMENT = [
  {
    _id: 'eq-cam-1',
    name: 'Canon EOS R6 Mark II Kit',
    category: 'Cameras',
    brand: 'Canon',
    model: 'EOS R6 II',
    description:
      '24.2MP full-frame mirrorless camera paired with an RF 24-105mm f/4L IS USM lens, two batteries, and dual charger.',
    pricePerDay: 1800,
    quantity: 3,
    condition: 'excellent',
    status: 'available',
    location: 'Koramangala Hub, Bengaluru',
    images: ['https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80'],
    specs: ['24.2MP Full-Frame CMOS', '4K 60p 10-bit Video', 'Dual UHS-II SD Slots', '2x LP-E6NH Batteries'],
    operatorName: 'Apex Studio Rentals',
  },
  {
    _id: 'eq-cam-2',
    name: 'Sony Alpha A7 IV Body + 50mm',
    category: 'Cameras',
    brand: 'Sony',
    model: 'ILCE-7M4',
    description:
      'Versatile hybrid camera for weddings, college fests, and short films with crisp autofocus and 50mm f/1.8 prime lens.',
    pricePerDay: 1650,
    quantity: 2,
    condition: 'new',
    status: 'available',
    location: 'Indiranagar Hub, Bengaluru',
    images: ['https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=900&q=80'],
    specs: ['33MP Exmor R Sensor', 'Real-Time Eye AF', '5-Axis IBIS', '128GB CFexpress Card Included'],
    operatorName: 'FrameCraft Local Gear',
  },
  {
    _id: 'eq-cam-3',
    name: 'Fujifilm X-T5 Creator Kit',
    category: 'Cameras',
    brand: 'Fujifilm',
    model: 'X-T5',
    description:
      '40MP APS-C camera with 18-55mm lens, ideal for travel shoots, portraits, and documentary projects.',
    pricePerDay: 1350,
    quantity: 1,
    condition: 'good',
    status: 'unavailable',
    location: 'Jayanagar Pickup Point',
    images: ['https://images.unsplash.com/photo-1510127034890-ba27508e9f1c?auto=format&fit=crop&w=900&q=80'],
    specs: ['40.2MP X-Trans CMOS 5', '6.2K Video', 'Weather-Sealed Body', 'Includes Tripod'],
    operatorName: 'Apex Studio Rentals',
  },
  {
    _id: 'eq-car-1',
    name: 'Honda City ZX Automatic',
    category: 'Cars',
    brand: 'Honda',
    model: 'City ZX 2025',
    description:
      'Spacious 5-seater petrol automatic sedan with lane-watch camera, cruise control, and clean AC cabin.',
    pricePerDay: 2600,
    quantity: 2,
    condition: 'excellent',
    status: 'available',
    location: 'HSR Layout Sector 2',
    images: ['https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=900&q=80'],
    specs: ['5 Seats • Automatic CVT', 'Apple CarPlay & Android Auto', '506L Boot Space', 'FASTag Enabled'],
    operatorName: 'MetroDrive Local Fleet',
  },
  {
    _id: 'eq-car-2',
    name: 'Hyundai i20 N Line',
    category: 'Cars',
    brand: 'Hyundai',
    model: 'i20 N Line',
    description:
      'Sporty hatchback ideal for nimble city commutes and day trips with great fuel efficiency.',
    pricePerDay: 2100,
    quantity: 3,
    condition: 'good',
    status: 'available',
    location: 'Whitefield Hub',
    images: ['https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80'],
    specs: ['5 Seats • DCT Automatic', 'Sunroof & Rear Camera', '1.0L Turbo Petrol', 'Dual Front + Side Airbags'],
    operatorName: 'MetroDrive Local Fleet',
  },
  {
    _id: 'eq-car-3',
    name: 'Mahindra Thar 4x4 Hardtop',
    category: 'Cars',
    brand: 'Mahindra',
    model: 'Thar LX 4WD',
    description:
      'Rugged 4x4 SUV suited for weekend hill station drives and off-road adventures.',
    pricePerDay: 3400,
    quantity: 1,
    condition: 'excellent',
    status: 'available',
    location: 'Hebbal Hub',
    images: ['https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=900&q=80'],
    specs: ['4 Seats • 4WD', 'Diesel Automatic', 'All-Terrain Tires', 'Hill Descent Control'],
    operatorName: 'TrailWay Rentals',
  },
  {
    _id: 'eq-bike-1',
    name: 'Royal Enfield Himalayan 450',
    category: 'Bikes',
    brand: 'Royal Enfield',
    model: 'Himalayan 450',
    description:
      'Adventure touring motorcycle with Tripper navigation, long-travel suspension, and helmet included.',
    pricePerDay: 1450,
    quantity: 3,
    condition: 'excellent',
    status: 'available',
    location: 'Indiranagar Hub, Bengaluru',
    images: ['https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=900&q=80'],
    specs: ['452cc Sherpa Engine', 'Dual-Channel ABS', '17L Fuel Tank', 'DOT/ISI Helmet Included'],
    operatorName: 'RidgeLine Moto Hub',
  },
  {
    _id: 'eq-bike-2',
    name: 'Yamaha MT-15 V2 Streetfighter',
    category: 'Bikes',
    brand: 'Yamaha',
    model: 'MT-15 V2',
    description:
      'Lightweight, agile 155cc street motorcycle perfect for campus and city rides.',
    pricePerDay: 900,
    quantity: 4,
    condition: 'good',
    status: 'available',
    location: 'Koramangala Hub, Bengaluru',
    images: ['https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=900&q=80'],
    specs: ['155cc Liquid-Cooled VVA', 'Assist & Slipper Clutch', 'USD Front Forks', 'Digital LCD Cluster'],
    operatorName: 'RidgeLine Moto Hub',
  },
  {
    _id: 'eq-bike-3',
    name: 'Ather 450X Electric Scooter',
    category: 'Bikes',
    brand: 'Ather',
    model: '450X Gen 3',
    description:
      'Smart electric scooter with Google Maps dashboard and fast charging for silent local errands.',
    pricePerDay: 650,
    quantity: 2,
    condition: 'new',
    status: 'maintenance',
    location: 'HSR Layout Sector 2',
    images: ['https://images.unsplash.com/photo-1571008887538-b36bb32f4571?auto=format&fit=crop&w=900&q=80'],
    specs: ['110 km Real Range', '7-inch Touchscreen', 'Portable Charger Included', 'Reverse Assist'],
    operatorName: 'CityVolt Rentals',
  },
];

export const SAMPLE_BOOKINGS = [
  {
    _id: 'bk-1001',
    equipmentId: SAMPLE_EQUIPMENT[0],
    customerName: 'Aarav Sharma',
    customerEmail: 'aarav.sharma@example.com',
    startDate: '2026-12-22',
    endDate: '2026-12-24',
    quantity: 1,
    totalAmount: 3600,
    status: 'approved',
  },
  {
    _id: 'bk-1002',
    equipmentId: SAMPLE_EQUIPMENT[3],
    customerName: 'Diya Kulkarni',
    customerEmail: 'diya.k@example.com',
    startDate: '2026-12-26',
    endDate: '2026-12-28',
    quantity: 1,
    totalAmount: 5200,
    status: 'pending',
  },
  {
    _id: 'bk-1003',
    equipmentId: SAMPLE_EQUIPMENT[6],
    customerName: 'Aarav Sharma',
    customerEmail: 'aarav.sharma@example.com',
    startDate: '2026-12-05',
    endDate: '2026-12-07',
    quantity: 1,
    totalAmount: 2900,
    status: 'completed',
  },
  {
    _id: 'bk-1004',
    equipmentId: SAMPLE_EQUIPMENT[7],
    customerName: 'Kabir Verma',
    customerEmail: 'kabir.v@example.com',
    startDate: '2026-12-19',
    endDate: '2026-12-21',
    quantity: 1,
    totalAmount: 1800,
    status: 'active',
  },
];

export const SAMPLE_USERS = [
  {
    _id: 'usr-1',
    name: 'Aarav Sharma',
    email: 'aarav.sharma@example.com',
    phone: '9876543210',
    role: 'customer',
    accountStatus: 'active',
    createdAt: '2026-10-12',
  },
  {
    _id: 'usr-2',
    name: 'Apex Studio Rentals',
    email: 'ops@apexstudio.example.com',
    phone: '9876501122',
    role: 'operator',
    accountStatus: 'active',
    createdAt: '2026-10-18',
  },
  {
    _id: 'usr-3',
    name: 'MetroDrive Local Fleet',
    email: 'fleet@metrodrive.example.com',
    phone: '9876503344',
    role: 'operator',
    accountStatus: 'pending',
    createdAt: '2026-12-14',
  },
  {
    _id: 'usr-4',
    name: 'Diya Kulkarni',
    email: 'diya.k@example.com',
    phone: '9811223344',
    role: 'customer',
    accountStatus: 'active',
    createdAt: '2026-11-02',
  },
];

export const SAMPLE_ADMIN_ACTIVITY = [
  {
    id: 'act-1',
    action: 'OPERATOR_REGISTERED',
    actor: 'fleet@metrodrive.example.com',
    detail: 'Submitted operator verification profile for Cars category.',
    time: '12 mins ago',
  },
  {
    id: 'act-2',
    action: 'BOOKING_APPROVED',
    actor: 'ops@apexstudio.example.com',
    detail: 'Approved Canon EOS R6 Mark II Kit booking (bk-1001).',
    time: '1 hour ago',
  },
  {
    id: 'act-3',
    action: 'EQUIPMENT_ADDED',
    actor: 'RidgeLine Moto Hub',
    detail: 'Added Royal Enfield Himalayan 450 (3 units available).',
    time: 'Yesterday',
  },
];
