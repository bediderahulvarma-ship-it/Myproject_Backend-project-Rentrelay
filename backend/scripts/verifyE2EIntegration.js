const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');
const AuditLog = require('../models/AuditLog');

const BASE_URL = 'http://localhost:5000/api';
const ORIGIN = 'http://localhost:5173';

class CookieClient {
  constructor() {
    this.cookies = new Map();
    this.csrfToken = null;
  }

  storeSetCookies(headers) {
    const setCookies = headers.getSetCookie ? headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(';');
      const eqIdx = pair.indexOf('=');
      if (eqIdx > 0) {
        const name = pair.slice(0, eqIdx).trim();
        const value = pair.slice(eqIdx + 1).trim();
        if (value) this.cookies.set(name, value);
        else this.cookies.delete(name);
      }
    }
    if (this.cookies.has('rentrelay_csrf')) {
      this.csrfToken = decodeURIComponent(this.cookies.get('rentrelay_csrf'));
    }
  }

  async request(method, path, body = null) {
    const headers = { Origin: ORIGIN };
    if (this.cookies.size > 0) {
      headers.Cookie = Array.from(this.cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join('; ');
    }
    if (body !== null) {
      headers['Content-Type'] = 'application/json';
    }
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && this.csrfToken) {
      headers['X-CSRF-Token'] = this.csrfToken;
    }

    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
    });

    this.storeSetCookies(res.headers);
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();
    return { status: res.status, data, headers: res.headers };
  }
}

async function runLiveE2E() {
  const tag = Date.now();
  const createdUserIds = [];
  const createdEquipmentIds = [];
  const createdBookingIds = [];

  await connectDB();

  try {
    const custEmail = `e2e.cust.${tag}@rentrelay.test`;
    const opEmail = `e2e.op.${tag}@rentrelay.test`;
    const adminEmail = `e2e.admin.${tag}@rentrelay.test`;

    const adminHash = await bcrypt.hash('AdminE2EPass123', 10);
    const adminDoc = await User.create({
      name: 'E2E Temp Admin',
      email: adminEmail,
      password: adminHash,
      role: 'admin',
      accountStatus: 'active',
    });
    createdUserIds.push(adminDoc._id);

    const customer = new CookieClient();
    const operator = new CookieClient();
    const admin = new CookieClient();

    // 1. Register customer
    const regCust = await customer.request('POST', '/auth/register', {
      name: 'E2E Customer',
      email: custEmail,
      password: 'CustomerPass123',
    });
    assert.equal(regCust.status, 201);
    createdUserIds.push(regCust.data.data.user._id);

    // 2. Login customer
    const loginCust = await customer.request('POST', '/auth/login', {
      email: custEmail,
      password: 'CustomerPass123',
    });
    assert.equal(loginCust.status, 200);

    // 3. Refresh session (/api/auth/me)
    const meCust = await customer.request('GET', '/auth/me');
    assert.equal(meCust.status, 200);
    assert.equal(meCust.data.data.user.email, custEmail);

    // 9. Register operator -> Admin login & approve -> Operator login
    const regOp = await operator.request('POST', '/auth/register', {
      name: 'E2E Operator',
      email: opEmail,
      password: 'OperatorPass123',
      role: 'operator',
    });
    assert.equal(regOp.status, 201);
    const opId = regOp.data.data.user._id;
    createdUserIds.push(opId);

    const loginAdmin = await admin.request('POST', '/auth/login', {
      email: adminEmail,
      password: 'AdminE2EPass123',
    });
    assert.equal(loginAdmin.status, 200);

    const approveOp = await admin.request('PATCH', `/admin/operators/${opId}/approve`, {});
    assert.equal(approveOp.status, 200);

    const loginOp = await operator.request('POST', '/auth/login', {
      email: opEmail,
      password: 'OperatorPass123',
    });
    assert.equal(loginOp.status, 200);

    // 10. Operator creates equipment
    const createEq = await operator.request('POST', '/equipment', {
      name: `E2E Sony Camera ${tag}`,
      category: 'Cameras',
      brand: 'Sony',
      model: 'A7 IV',
      description: 'Live Atlas E2E integration verification camera.',
      pricePerDay: 1500,
      quantity: 2,
    });
    assert.equal(createEq.status, 201);
    const eqId = createEq.data.data.equipment._id;
    createdEquipmentIds.push(eqId);

    // 4 & 5. Browse equipment & fetch details
    const listEq = await customer.request('GET', `/equipment?category=Cameras&brand=Sony`);
    assert.equal(listEq.status, 200);
    assert.ok(listEq.data.data.equipment.some((e) => e._id === eqId));

    const detailEq = await customer.request('GET', `/equipment/${eqId}`);
    assert.equal(detailEq.status, 200);
    assert.equal(detailEq.data.data.equipment.model, 'A7 IV');

    // 6. Customer creates booking
    const createBooking = await customer.request('POST', '/bookings', {
      equipmentId: eqId,
      startDate: '2027-06-10',
      endDate: '2027-06-12',
      quantity: 1,
    });
    assert.equal(createBooking.status, 201);
    assert.equal(createBooking.data.data.booking.totalAmount, 3000);
    const bookingId = createBooking.data.data.booking._id;
    createdBookingIds.push(bookingId);

    // 7. Customer views own bookings (/api/bookings/my-bookings)
    const myBookings = await customer.request('GET', '/bookings/my-bookings');
    assert.equal(myBookings.status, 200);
    assert.ok(myBookings.data.data.bookings.some((b) => b._id === bookingId));

    // 11. Operator views and approves booking
    const opBookings = await operator.request('GET', '/bookings');
    assert.equal(opBookings.status, 200);
    assert.ok(opBookings.data.data.bookings.some((b) => b._id === bookingId));

    const approveBk = await operator.request('PATCH', `/bookings/${bookingId}/approve`, {});
    assert.equal(approveBk.status, 200);

    // 8. Customer cancels eligible booking
    const cancelBk = await customer.request('PATCH', `/bookings/${bookingId}/cancel`, {
      reason: 'E2E verification',
    });
    assert.equal(cancelBk.status, 200);
    assert.equal(cancelBk.data.data.booking.status, 'cancelled');

    // 12 & 13. Admin dashboard, users, CSV stream
    const adminDash = await admin.request('GET', '/admin/dashboard');
    assert.equal(adminDash.status, 200);
    const adminCsv = await admin.request('GET', '/admin/reports/bookings.csv');
    assert.equal(adminCsv.status, 200);

    // 14. Logout and verify session rejected
    const logoutCust = await customer.request('POST', '/auth/logout', {});
    assert.equal(logoutCust.status, 200);
    const afterLogout = await customer.request('GET', '/auth/me');
    assert.equal(afterLogout.status, 401);

    console.log('[E2E] All 14 live integration flows passed against Express + MongoDB Atlas.');
  } finally {
    if (createdBookingIds.length > 0) {
      await Booking.deleteMany({ _id: { $in: createdBookingIds } });
    }
    if (createdEquipmentIds.length > 0) {
      await Equipment.deleteMany({ _id: { $in: createdEquipmentIds } });
    }
    if (createdUserIds.length > 0) {
      await AuditLog.deleteMany({ userId: { $in: createdUserIds } });
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    console.log('[E2E] Cleaned up temporary Atlas test documents.');
    await disconnectDB();
  }
}

runLiveE2E().catch((err) => {
  console.error('[E2E] Failed:', err.message);
  process.exit(1);
});
