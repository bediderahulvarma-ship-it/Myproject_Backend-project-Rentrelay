# RentRelay Database Design

RentRelay uses **MongoDB Atlas** as its primary application database across **six collections** modeled with Mongoose (`backend/models/`).

## Collections & Relationships

```
users (1) ──────< (N) equipment        [equipment.operatorId -> users._id]
users (1) ──────< (N) bookings         [bookings.customerId, operatorId -> users._id]
equipment (1) ──< (N) bookings         [bookings.equipmentId -> equipment._id]
bookings (1) ─── (0..1) handoverrecords [handoverrecords.bookingId -> bookings._id]
bookings (1) ───< (N) damagereports    [damagereports.bookingId -> bookings._id]
users (1) ──────< (N) auditlogs        [auditlogs.userId -> users._id]
```

### 1. `users` (`backend/models/User.js`)
- Fields: `name`, `email` (unique, lowercase), `password` (`select: false`, bcrypt hash), `phone`, `role` (`customer | operator | admin`), `accountStatus` (`pending | active | suspended`), `isDeleted`, `tokenVersion`, `createdAt`, `updatedAt`.
- Indexes: unique `{ email: 1 }`, `{ role: 1, accountStatus: 1 }`.

### 2. `equipment` (`backend/models/Equipment.js`)
- Fields: `name`, `category`, `description`, `pricePerDay`, `quantity`, `condition` (`new | excellent | good | fair | maintenance`), `images` (`[String]`), `status` (`available | unavailable | maintenance`), `location`, `operatorId` (ref `User`), `createdAt`, `updatedAt`.
- Indexes: `{ operatorId: 1, status: 1 }`, `{ category: 1, status: 1, pricePerDay: 1 }`, text index on `{ name, description, category }`.

### 3. `bookings` (`backend/models/Booking.js`)
- Fields: `customerId`, `equipmentId`, `operatorId`, `startDate`, `endDate`, `quantity`, `pricePerDaySnapshot`, `totalAmount`, `notes`, `rejectionReason`, `cancellationReason`, `status` (`pending | approved | rejected | active | returned | completed | cancelled`), `createdAt`, `updatedAt`.
- Indexes: `{ equipmentId: 1, status: 1, startDate: 1, endDate: 1 }`, `{ customerId: 1, status: 1, createdAt: -1 }`, `{ operatorId: 1, status: 1, createdAt: -1 }`.
- Price Integrity: `pricePerDaySnapshot` preserves historical pricing even if the operator updates equipment pricing later.

### 4. `handoverrecords` (`backend/models/HandoverRecord.js`)
- Fields: `bookingId` (unique ref `Booking`), `operatorId` (ref `User`), `pickupCondition`, `returnCondition`, `pickupNotes`, `returnNotes`, `pickupImages`, `returnImages`, `pickupDate`, `returnDate`, `createdAt`, `updatedAt`.

### 5. `damagereports` (`backend/models/DamageReport.js`)
- Fields: `bookingId`, `equipmentId`, `operatorId`, `description`, `severity` (`minor | moderate | severe`), `images`, `status` (`open | under_review | resolved`), `resolutionNotes`, `createdAt`, `updatedAt`.

### 6. `auditlogs` (`backend/models/AuditLog.js`)
- Fields: `userId`, `action`, `entityType`, `entityId`, `description`, `createdAt`.
- Indexes: `{ createdAt: -1 }`, `{ userId: 1, createdAt: -1 }`, `{ entityType: 1, entityId: 1 }`.

## Availability & Concurrency Strategy

- Overlapping bookings are matched when `existing.startDate < requestedEndDate` **AND** `existing.endDate > requestedStartDate` for statuses in `['pending', 'approved', 'active', 'returned']`.
- Cancelled, rejected, and completed bookings never block future availability.
- Booking creation and approval run inside `withOptionalTransaction()` (`backend/services/bookingService.js`):
  - On MongoDB Atlas replica sets, operations execute inside ACID Mongoose transactions.
  - On standalone MongoDB instances where transactions are unsupported, RentRelay uses atomic conditional updates (`findOneAndUpdate` matching expected `status`) and a post-insert overlap verification rollback to prevent race conditions.
