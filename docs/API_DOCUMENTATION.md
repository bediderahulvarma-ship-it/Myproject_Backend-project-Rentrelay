# RentRelay REST API Documentation

Base URL: `http://localhost:5000/api`

All responses follow a consistent JSON envelope:

```json
{
  "success": true,
  "message": "Descriptive message",
  "data": {}
}
```

Error responses return:

```json
{
  "success": false,
  "message": "Error summary",
  "errors": [{ "field": "email", "message": "Valid email is required." }]
}
```

---

## 1. Health Check

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Returns API and MongoDB connection state |

---

## 2. Authentication (`/api/auth`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public (Rate-limited) | Register `customer` (active) or `operator` (pending). Rejects `admin`. |
| `POST` | `/api/auth/login` | Public (Rate-limited) | Authenticate with email + password; sets `HttpOnly` JWT cookie + CSRF token |
| `POST` | `/api/auth/logout` | Authenticated | Increments `tokenVersion` in MongoDB and clears cookies |
| `GET` | `/api/auth/me` | Authenticated | Returns current user profile and CSRF token |
| `PATCH` | `/api/auth/change-password` | Authenticated | Verifies `currentPassword`, hashes `newPassword`, rotates `tokenVersion` |

---

## 3. Equipment (`/api/equipment`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/equipment` | Public | Search (`search`), filter (`category`, `minPrice`, `maxPrice`, `status`), sort (`newest`, `price_asc`, `price_desc`, `name_asc`), paginate (`page`, `limit`) |
| `GET` | `/api/equipment/operator/mine` | Operator (Own) / Admin | List equipment owned by current operator |
| `GET` | `/api/equipment/:id` | Public | Fetch single equipment details; optionally checks `startDate` & `endDate` availability |
| `GET` | `/api/equipment/:id/availability` | Public | Check remaining units for `startDate` and `endDate` |
| `POST` | `/api/equipment` | Approved Operator / Admin | Create equipment with optional `images` (`multipart/form-data`, up to 5 files) |
| `PUT` | `/api/equipment/:id` | Owner Operator / Admin | Update equipment fields and/or add photos |
| `DELETE` | `/api/equipment/:id` | Owner Operator / Admin | Delete equipment (blocked with `409` if active/pending bookings exist) |

---

## 4. Bookings (`/api/bookings`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/bookings` | Customer | Create booking request (`pending`) after checking date overlap & inventory quantity |
| `GET` | `/api/bookings/my` | Customer | List current customer's bookings with status filter & pagination |
| `GET` | `/api/bookings` | Operator (Own) / Admin (All) | List bookings for operator's equipment or all platform bookings |
| `GET` | `/api/bookings/:id` | Booking Customer / Operator / Admin | Fetch booking details, handover record, and damage reports |
| `PATCH` | `/api/bookings/:id/approve` | Owner Operator / Admin | Atomically transition `pending -> approved` after availability re-check |
| `PATCH` | `/api/bookings/:id/reject` | Owner Operator / Admin | Atomically transition `pending -> rejected` |
| `PATCH` | `/api/bookings/:id/cancel` | Owner Customer / Admin | Cancel `pending` or pre-start `approved` booking (`-> cancelled`) |
| `PATCH` | `/api/bookings/:id/complete` | Owner Operator / Admin | Atomically transition `returned -> completed` |

---

## 5. Handover & Return Inspections (`/api/handover`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/handover` | Owner Operator / Admin | Record pickup condition, notes, `pickupImages`; transitions booking `approved -> active` |
| `GET` | `/api/handover/:bookingId` | Booking Customer / Operator / Admin | Fetch handover and return inspection details |
| `PATCH` | `/api/handover/:bookingId/return` | Owner Operator / Admin | Record return condition, notes, `returnImages`; transitions booking `active -> returned` |

---

## 6. Damage Reports (`/api/damage-reports`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/damage-reports` | Owner Operator / Admin | File damage report (`minor`, `moderate`, `severe`) with evidence images |
| `GET` | `/api/damage-reports` | Operator (Own) / Admin (All) | List damage reports |
| `GET` | `/api/damage-reports/:id` | Owner Operator / Admin | Fetch specific damage report |
| `PATCH` | `/api/damage-reports/:id` | Owner Operator / Admin | Update status (`open`, `under_review`, `resolved`) and `resolutionNotes` |

---

## 7. Admin Management & Streams (`/api/admin`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/admin/dashboard` | Admin | System counts, recent bookings, and recent audit logs |
| `GET` | `/api/admin/users` | Admin | Filterable, paginated user directory |
| `PATCH` | `/api/admin/users/:id/status` | Admin | Activate or suspend user (suspending increments `tokenVersion`) |
| `PATCH` | `/api/admin/operators/:id/approve` | Admin | Approve pending operator (`pending -> active`) |
| `GET` | `/api/admin/audit-logs` | Admin | Paginated system audit log trail |
| `GET` | `/api/admin/reports/bookings.csv` | Admin | Streamed CSV export using MongoDB cursor + Node.js Transform & pipeline |
