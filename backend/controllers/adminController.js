const { Readable, Transform, pipeline } = require('stream');
const User = require('../models/User');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');
const DamageReport = require('../models/DamageReport');
const AuditLog = require('../models/AuditLog');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { recordAudit } = require('../services/auditService');
const { expireOverdueUnpickedBookings } = require('../services/bookingService');

/**
 * Helper: Safely format a single CSV cell (quotes commas/newlines and stops Excel formula injection).
 */
function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * GET /api/admin/dashboard
 * Return real counts, category/status breakdowns, recent bookings, and recent audit logs.
 */
const getDashboardStats = asyncHandler(async (_req, res) => {
  await expireOverdueUnpickedBookings();
  const totalUsers = await User.countDocuments({ isDeleted: false });
  const totalCustomers = await User.countDocuments({ role: 'customer', isDeleted: false });
  const totalOperators = await User.countDocuments({ role: 'operator', isDeleted: false });
  const pendingOperators = await User.countDocuments({
    role: 'operator',
    accountStatus: 'pending',
    isDeleted: false,
  });

  const totalEquipment = await Equipment.countDocuments();
  const availableEquipment = await Equipment.countDocuments({ status: 'available' });

  const totalBookings = await Booking.countDocuments();
  const activeBookings = await Booking.countDocuments({
    status: { $in: ['rented', 'active'] },
  });
  const pendingBookings = await Booking.countDocuments({ status: 'pending' });
  const completedBookings = await Booking.countDocuments({ status: 'completed' });
  const openDamageReports = await DamageReport.countDocuments({
    status: { $in: ['open', 'under_review'] },
  });

  const categoryRows = await Equipment.aggregate([
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const equipmentByCategory = { Cameras: 0, Cars: 0, Bikes: 0 };
  for (const row of categoryRows) {
    if (row._id && equipmentByCategory[row._id] !== undefined) {
      equipmentByCategory[row._id] = row.count;
    }
  }

  const statusRows = await Booking.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const bookingStatusCounts = {
    pending: 0,
    approved: 0,
    rented: 0,
    active: 0,
    returned: 0,
    inspected: 0,
    completed: 0,
    rejected: 0,
    cancelled: 0,
    expired: 0,
  };
  for (const row of statusRows) {
    if (row._id && bookingStatusCounts[row._id] !== undefined) {
      bookingStatusCounts[row._id] = row.count;
    }
  }

  const recentBookings = await Booking.find()
    .populate('customerId', 'name email')
    .populate('equipmentId', 'name category')
    .sort({ createdAt: -1 })
    .limit(5)
    .lean();

  const recentAuditLogs = await AuditLog.find()
    .populate('userId', 'name email role')
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  return sendSuccess(res, 200, 'Admin dashboard statistics fetched successfully.', {
    stats: {
      totalUsers,
      totalCustomers,
      totalOperators,
      pendingOperators,
      totalEquipment,
      availableEquipment,
      totalBookings,
      activeBookings,
      pendingBookings,
      completedBookings,
      openDamageReports,
    },
    equipmentByCategory,
    bookingStatusCounts,
    recentBookings,
    recentAuditLogs,
  });
});

/**
 * GET /api/admin/users
 * List users with optional role, accountStatus, and search filtering.
 */
const listUsers = asyncHandler(async (req, res) => {
  const { role, accountStatus, search = '', page = 1, limit = 25 } = req.query;
  const filter = { isDeleted: false };

  if (role && ['customer', 'operator', 'admin'].includes(role)) {
    filter.role = role;
  }
  if (accountStatus && ['pending', 'active', 'suspended'].includes(accountStatus)) {
    filter.accountStatus = accountStatus;
  }
  if (search && typeof search === 'string' && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));
  const skip = (pageNum - 1) * limitNum;

  const users = await User.find(filter)
    .select('-password')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .lean();

  const totalItems = await User.countDocuments(filter);

  return sendSuccess(res, 200, 'Users fetched successfully.', {
    users,
    pagination: {
      page: pageNum,
      limit: limitNum,
      totalItems,
      totalPages: Math.ceil(totalItems / limitNum) || 1,
    },
  });
});

/**
 * PATCH /api/admin/users/:id/status
 * Update a user's accountStatus (active / suspended / pending).
 * Suspending increments tokenVersion so old JWT cookies stop working right away.
 */
const updateUserStatus = asyncHandler(async (req, res) => {
  const { accountStatus } = req.body;
  const targetUser = await User.findById(req.params.id);

  if (!targetUser || targetUser.isDeleted) {
    throw new ApiError(404, 'User not found.');
  }
  if (targetUser._id.toString() === req.user._id.toString()) {
    throw new ApiError(400, 'Administrators cannot change their own account status.');
  }

  targetUser.accountStatus = accountStatus;
  if (accountStatus === 'suspended') {
    targetUser.tokenVersion += 1;
  }
  await targetUser.save();

  await recordAudit({
    userId: req.user._id,
    action: 'USER_STATUS_UPDATED',
    entityType: 'User',
    entityId: targetUser._id,
    description: `Admin set status of ${targetUser.email} to '${accountStatus}'.`,
  });

  return sendSuccess(res, 200, `User account status updated to '${accountStatus}'.`, {
    user: targetUser,
  });
});

/**
 * PATCH /api/admin/operators/:id/approve
 * Approve a pending operator account.
 */
const approveOperator = asyncHandler(async (req, res) => {
  const operator = await User.findById(req.params.id);
  if (!operator || operator.isDeleted) {
    throw new ApiError(404, 'Operator user not found.');
  }
  if (operator.role !== 'operator') {
    throw new ApiError(400, 'Target user is not a rental operator.');
  }
  if (operator.accountStatus === 'active') {
    return sendSuccess(res, 200, 'Operator account is already approved.', { user: operator });
  }

  operator.accountStatus = 'active';
  await operator.save();

  await recordAudit({
    userId: req.user._id,
    action: 'OPERATOR_APPROVED',
    entityType: 'User',
    entityId: operator._id,
    description: `Admin approved operator account ${operator.email}.`,
  });

  return sendSuccess(res, 200, 'Operator account approved successfully.', {
    user: operator,
  });
});

/**
 * GET /api/admin/audit-logs
 * Return paginated system audit logs.
 */
const listAuditLogs = asyncHandler(async (req, res) => {
  const { action, entityType, page = 1, limit = 30 } = req.query;
  const filter = {};

  if (typeof action === 'string' && action.trim()) filter.action = action.trim();
  if (typeof entityType === 'string' && entityType.trim()) filter.entityType = entityType.trim();

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
  const skip = (pageNum - 1) * limitNum;

  const auditLogs = await AuditLog.find(filter)
    .populate('userId', 'name email role')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .lean();

  const totalItems = await AuditLog.countDocuments(filter);

  return sendSuccess(res, 200, 'Audit logs fetched successfully.', {
    auditLogs,
    pagination: {
      page: pageNum,
      limit: limitNum,
      totalItems,
      totalPages: Math.ceil(totalItems / limitNum) || 1,
    },
  });
});

/**
 * GET /api/admin/reports/bookings.csv
 * Module 7: Stream bookings from MongoDB -> Transform stream (CSV rows) -> HTTP response.
 */
const exportBookingsCsv = (req, res, next) => {
  const headerLine =
    [
      'Booking ID',
      'Status',
      'Customer Name',
      'Customer Email',
      'Equipment Name',
      'Category',
      'Operator Name',
      'Start Date',
      'End Date',
      'Quantity',
      'Price Per Day',
      'Total Amount',
      'Created At',
    ].join(',') + '\n';

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="rentrelay-bookings-report.csv"');

  // 1. Readable stream from MongoDB cursor
  const cursor = Booking.find()
    .populate('customerId', 'name email')
    .populate('equipmentId', 'name category')
    .populate('operatorId', 'name email')
    .sort({ createdAt: -1 })
    .lean()
    .cursor();

  const readableStream = Readable.from(cursor, { objectMode: true });

  // 2. Transform stream converts each booking document into one CSV line
  let headerWritten = false;
  const csvTransform = new Transform({
    writableObjectMode: true,
    transform(booking, _encoding, callback) {
      try {
        let output = '';
        if (!headerWritten) {
          output += headerLine;
          headerWritten = true;
        }

        const row = [
          booking._id ? booking._id.toString() : '',
          booking.status,
          booking.customerId?.name || 'N/A',
          booking.customerId?.email || 'N/A',
          booking.equipmentId?.name || 'N/A',
          booking.equipmentId?.category || 'N/A',
          booking.operatorId?.name || 'N/A',
          booking.startDate ? new Date(booking.startDate).toISOString().slice(0, 10) : '',
          booking.endDate ? new Date(booking.endDate).toISOString().slice(0, 10) : '',
          booking.quantity,
          booking.pricePerDaySnapshot,
          booking.totalAmount,
          booking.createdAt ? new Date(booking.createdAt).toISOString() : '',
        ];

        callback(null, output + row.map(escapeCsvCell).join(',') + '\n');
      } catch (err) {
        callback(err);
      }
    },
    flush(callback) {
      if (!headerWritten) {
        this.push(headerLine);
      }
      callback();
    },
  });

  recordAudit({
    userId: req.user._id,
    action: 'REPORT_EXPORTED',
    entityType: 'Booking',
    description: 'Admin exported bookings CSV report using Node.js streams.',
  });

  // 3. Pipe Readable -> Transform -> Writable HTTP response
  pipeline(readableStream, csvTransform, res, (err) => {
    if (err) {
      console.error('[CSV Stream Pipeline Error]', err.message);
      if (!res.headersSent) {
        next(new ApiError(500, 'Failed to stream bookings CSV report.'));
      } else {
        res.destroy(err);
      }
    }
  });
};

module.exports = {
  getDashboardStats,
  listUsers,
  updateUserStatus,
  approveOperator,
  listAuditLogs,
  exportBookingsCsv,
};
