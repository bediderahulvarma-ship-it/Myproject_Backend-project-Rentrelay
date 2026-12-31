# RentRelay – Local Equipment Rental Coordination System

**Final Academic Project Report**

---

## 1. Title Page

- **Project Title:** RentRelay – Local Equipment Rental Coordination System
- **Course:** B.Tech CSE – Backend Development Fundamentals
- **Technology Stack:** MongoDB Atlas, Express.js, React.js (Vite), Node.js
- **Submission Folder:** `docs/final-submission/`

---

## 2. Abstract

RentRelay is a full-stack web application built to coordinate local equipment rentals across three primary categories: **Cameras**, **Cars**, and **Bikes**. Unlike informal rental tracking via phone calls or spreadsheets, RentRelay provides a structured, database-backed workflow connecting **Customers**, **Rental Operators**, and **Administrators**. Customers can browse, search, filter, check date-range availability, submit booking requests, and cancel eligible reservations. Operators register under an administrator approval workflow, manage their own inventory with validated image uploads, approve or reject bookings, record pickup/return condition handovers, and submit damage reports. Administrators oversee user accounts, approve operators, monitor system audit logs, and export booking reports via Node.js streams. All core business rules—password hashing (`bcrypt`), short-lived JWTs in `HttpOnly` cookies, double-submit CSRF protection, role-based access control, ownership verification, server-side rental price calculation, and overlap prevention—are enforced on the Node.js + Express backend connected to MongoDB Atlas. Per project scope, no online payment gateway is included.

---

## 3. Introduction

Local equipment owners (photography studios, independent car fleets, and bike rental hubs) often coordinate short-term rentals manually. Without centralized inventory tracking and date-conflict checks, operators risk double-booking equipment, miscalculating multi-day rates, or losing track of equipment condition during pickup and return. RentRelay addresses these operational gaps with a backend-first REST architecture backed by MongoDB Atlas and a clean React user interface.

---

## 4. Problem Statement

Manual local rental coordination suffers from five core problems:
1. **Double Bookings:** Overlapping date requests are difficult to detect manually across multiple customers.
2. **Inconsistent Pricing:** Manual rate calculations can cause disputes when daily equipment prices change over time.
3. **Weak Access Control:** Unstructured tools lack separation between customer browsing, operator inventory management, and administrative oversight.
4. **Missing Condition Records:** Without pickup and return inspection logs, equipment damage responsibility is hard to verify.
5. **Lack of Auditability:** Changes to bookings, user statuses, and inventory often go unrecorded.

---

## 5. Objectives

- Design normalized Mongoose schemas across 6 MongoDB Atlas collections (`users`, `equipment`, `bookings`, `handoverrecords`, `damagereports`, `auditlogs`).
- Implement secure authentication using `bcrypt`, `jsonwebtoken`, `HttpOnly` cookies, CSRF tokens, and `tokenVersion` session invalidation.
- Enforce Role-Based Access Control (RBAC) for Customer, Operator, and Admin roles plus resource ownership checks.
- Build reliable date-overlap detection, server-side rental price calculation, and concurrency protection.
- Support safe image uploads using Multer and Node.js `fs/promises` magic-byte verification, plus streamed CSV exports using Node.js `Readable`, `Transform`, and `Writable` streams.
- Build a responsive React + Vite frontend integrated with the Express backend.
- Verify the complete system through automated unit, integration, and security tests.

---

## 6. Scope of the Project

**In Scope:**
- User registration (Customer and Operator), login, logout, session hydration (`/api/auth/me`), and password changes.
- Admin-only operator approvals, user activation/suspension, audit log inspection, and CSV report export.
- Public equipment discovery with search, category/brand/price filters, sorting, and pagination.
- Operator/Admin equipment CRUD with image upload validation.
- Customer booking creation, availability checks, booking history, and cancellation.
- Operator booking approval/rejection/completion, pickup/return handovers, and damage reporting.
- Separate SQLite Module 2 practical exercise (`backend/sqlite-practice/`).

**Out of Scope (By Design):**
- Online payment gateways (Razorpay, Stripe, UPI, card transactions) or simulated refunds.
- AI features, SMS/email OTP delivery, or multi-server distributed caching.

---

## 7. Existing System vs. Proposed System

| Aspect | Existing Manual / Informal Process | Proposed RentRelay System |
|---|---|---|
| Inventory Discovery | Phone calls, WhatsApp messages, static flyers | Searchable, filterable React catalog backed by MongoDB Atlas |
| Availability Check | Manual calendar lookup prone to double booking | Automated date-overlap queries + per-equipment locking / transactions |
| Price Calculation | Manual estimation; vulnerable to client edits | Server-side calculation with `pricePerDaySnapshot` saved per booking |
| Access Control | Shared spreadsheets or no role boundaries | JWT `HttpOnly` cookies, CSRF checks, RBAC, and `checkOwnership` |
| Handovers & Damage | Verbal agreements at pickup/return | Dedicated `HandoverRecord` & `DamageReport` models with image uploads |
| Reporting & Audit | No change history | Immutable `AuditLog` entries and streamed CSV booking export |

---

## 8. Technology Stack

- **Frontend:** React 19, Vite 6, React Router 7, JavaScript (ES Modules), CSS, Lucide React icons, Fetch API.
- **Backend:** Node.js (`v24.16.0`), Express.js, JavaScript (CommonJS), Mongoose, Multer, Node.js `fs/promises` & `stream`.
- **Database:** MongoDB Atlas (primary `rentrelay` database); SQLite3 (standalone Module 2 syllabus exercise).
- **Security & Middleware:** `bcrypt`, `jsonwebtoken`, `cookie-parser`, `cors`, `helmet`, `express-rate-limit`.
- **Testing & API Tooling:** `node:test`, `supertest`, `mongodb-memory-server`, Postman collection.

---

## 9. System Requirements

**Software Requirements:**
- Node.js v18+ (verified on v24.16.0) and npm
- MongoDB Atlas cluster (M0 or higher)
- Modern web browser (Chrome, Edge, or Firefox)
- Optional: Postman for API collection testing

**Hardware Requirements:**
- Processor: Dual-core 2.0 GHz or higher
- RAM: 4 GB minimum (8 GB recommended for dev servers + tests)
- Storage: 500 MB free space for dependencies and local image uploads

---

## 10. System Architecture

```text
+-------------------------------------------------------------------+
|                   React + Vite Frontend (:5173)                   |
|  Pages: Public | Customer | Operator | Admin                      |
|  AuthContext + ProtectedRoute + Centralized api.js (Fetch + CSRF) |
+---------------------------------+---------------------------------+
                                  | HTTP/JSON + Cookies (CORS)
                                  v
+-------------------------------------------------------------------+
|                   Express.js REST API (:5000)                     |
|  Helmet -> CORS -> JSON/Cookie Parsers -> Rate Limiter            |
|  Routes -> authenticateUser -> authorizeRoles -> checkOwnership   |
|  -> validateRequest -> Controllers -> Services -> errorHandler    |
+---------------------------------+---------------------------------+
                                  | Mongoose ODM
                                  v
+-------------------------------------------------------------------+
|                  MongoDB Atlas (Database: rentrelay)              |
|  users | equipment | bookings | handoverrecords | damagereports   |
|  auditlogs                                                        |
+-------------------------------------------------------------------+
```

---

## 11. Project Methodology

RentRelay was developed incrementally across 10 controlled phases:
1. **Phase 1:** Project inspection, Express setup, MongoDB Atlas connection (`dbName: 'rentrelay'`), `/api/health`.
2. **Phase 2:** Mongoose schemas, enums, validation, and `ObjectId` references.
3. **Phase 3:** Registration, login, `bcrypt` hashing, JWT `HttpOnly` cookies, `/api/auth/me`, logout, RBAC.
4. **Phase 4:** Equipment CRUD APIs, query filters, ownership checks, deletion protection.
5. **Phase 5:** Booking creation, server-side pricing, overlap checks, cancellations, admin list.
6. **Phase 6:** Security & middleware audit (NoSQL query injection guards, constant-time CSRF, malformed JSON handling, per-equipment concurrency lock).
7. **Phase 7:** Responsive React UI, components, and role workspace layouts.
8. **Phase 8:** Full frontend–backend integration (`api.js`, `AuthContext`, `ProtectedRoute`, live dashboards).
9. **Phase 9:** Full-stack testing, live Atlas E2E workflow verification, and bug fixing.
10. **Phase 10:** Final academic report, demonstration guide, and viva preparation.

---

## 12. System Flowchart

```text
[Start]
   |
   v
[User Opens RentRelay] --> [Browse / Search Equipment (Public)]
   |
   +--> [Register / Login] --> (POST /api/auth/login -> Issue HttpOnly JWT + CSRF)
           |
           +--> Role = Customer --> [Select Equipment & Dates]
           |                           |
           |                           v
           |                    [Check Availability & Overlap]
           |                      |-- Conflict / Unavailable --> [409 Error]
           |                      |-- Available --> [Calculate Price on Server -> Save Pending Booking]
           |
           +--> Role = Operator (Approved) --> [Manage Equipment / Approve / Reject / Handover / Return / Complete]
           |
           +--> Role = Admin --> [Approve Operators / Manage Users / View Audit Logs / Export CSV Stream]
```

---

## 13. Use Case Diagram

```text
                        +-------------------------+
                        |     RentRelay System    |
                        |                         |
[Public / Customer] --->|  - Browse & Filter Gear |
                        |  - Check Availability   |
                        |  - Register / Login     |
[Customer] ------------>|  - Create Booking       |
                        |  - View / Cancel Booking|
                        |  - Change Password      |
                        |                         |
[Operator] ------------>|  - Add/Edit/Delete Gear |
                        |  - Approve/Reject Book. |
                        |  - Pickup & Return Log  |
                        |  - Submit Damage Report |
                        |                         |
[Admin] --------------->|  - Approve Operators    |
                        |  - Suspend/Activate User|
                        |  - View Audit Logs      |
                        |  - Export Bookings CSV  |
                        +-------------------------+
```

---

## 14. Database Design and Models

All six collections are defined in `backend/models/`:

1. **`users` (`User.js`):** `name`, `email` (unique, lowercase), `password` (`select: false`, bcrypt hash), `phone`, `role` (`customer`, `operator`, `admin`), `accountStatus` (`pending`, `active`, `suspended`), `isDeleted`, `tokenVersion`, `timestamps`.
2. **`equipment` (`Equipment.js`):** `name`, `category` (enum supporting `Cameras`, `Cars`, `Bikes`, etc.), `brand`, `model`, `description`, `pricePerDay`, `quantity`, `condition`, `images`, `status`, `location`, `operatorId` (ref `User`), `timestamps`.
3. **`bookings` (`Booking.js`):** `customerId` (ref `User`), `equipmentId` (ref `Equipment`), `operatorId` (ref `User`), `startDate`, `endDate` (validated `> startDate`), `quantity`, `pricePerDaySnapshot`, `totalAmount`, `notes`, `rejectionReason`, `cancellationReason`, `status` (`pending`, `approved`, `rejected`, `active`, `returned`, `completed`, `cancelled`), `timestamps`.
4. **`handoverrecords` (`HandoverRecord.js`):** `bookingId` (unique ref `Booking`), `operatorId` (ref `User`), `pickupCondition`, `returnCondition`, `pickupNotes`, `returnNotes`, `pickupImages`, `returnImages`, `pickupDate`, `returnDate`.
5. **`damagereports` (`DamageReport.js`):** `bookingId`, `equipmentId`, `operatorId`, `description`, `severity` (`minor`, `moderate`, `severe`), `images`, `status` (`open`, `under_review`, `resolved`), `resolutionNotes`.
6. **`auditlogs` (`AuditLog.js`):** `userId`, `action`, `entityType`, `entityId`, `description`, `createdAt`.

---

## 15. Module Description

- **Authentication & Security Module:** Handles registration, login, `HttpOnly` JWT cookies, CSRF verification, password updates, logout via `tokenVersion`, and rate limiting.
- **Equipment Inventory Module:** Handles public search/filter/sorting/pagination, availability queries, operator/admin CRUD, and `fs/promises` + Multer image upload validation.
- **Booking & Availability Module:** Computes rental duration and total price on the backend, prevents overlapping reservations, enforces status transitions, and serializes concurrent requests.
- **Handover & Damage Module:** Records pickup/return inspections and damage reports with uploaded photo evidence.
- **Administration & Reporting Module:** Manages operator approvals, user suspension/activation, audit logs, and streamed CSV report generation.
- **SQLite Practical Module (`backend/sqlite-practice/`):** Demonstrates Module 2 relational schemas, foreign keys, parameterized CRUD, and 3-table `INNER JOIN` queries.

---

## 16. Frontend Design and Pages

Built with React, Vite, React Router, and a clean navy-blue and white CSS design system (`frontend/src/index.css`):
- **Public Pages:** `HomePage`, `EquipmentListPage`, `EquipmentDetailPage`, `LoginPage`, `RegisterPage`.
- **Customer Pages:** `CustomerDashboardPage`, `CustomerBookingsPage`, `ProfilePage`, `BookingDetailPage`.
- **Operator Pages:** `OperatorDashboardPage`, `OperatorInventoryPage`, `EquipmentFormPage`, `OperatorBookingsPage`, `OperatorHandoversPage`, `OperatorDamageReportsPage`.
- **Admin Pages:** `AdminDashboardPage`, `AdminUsersPage`, `AdminOperatorsPage`, `AdminEquipmentPage`, `AdminBookingsPage`, `AdminAuditLogsPage`, `AdminReportsPage`.

---

## 17. Backend Architecture

Requests follow a consistent Express pipeline:
`Request → Helmet & CORS → JSON/Cookie Parsers → Route → authenticateUser → authorizeRoles / requireApprovedOperator / checkOwnership → validateObjectId / validateRequest → Controller → Service / Mongoose Model → MongoDB Atlas → sendSuccess / errorHandler`

---

## 18. API Endpoint Summary

- **Health:** `GET /api/health`
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/change-password`
- **Equipment:** `GET /api/equipment`, `GET /api/equipment/operator/mine`, `GET /api/equipment/:id`, `GET /api/equipment/:id/availability`, `POST /api/equipment`, `PUT /api/equipment/:id`, `DELETE /api/equipment/:id`
- **Bookings:** `POST /api/bookings`, `GET /api/bookings/my-bookings`, `GET /api/bookings/my`, `GET /api/bookings`, `GET /api/bookings/:id`, `PATCH /api/bookings/:id/approve`, `PATCH /api/bookings/:id/reject`, `PATCH /api/bookings/:id/cancel`, `PATCH /api/bookings/:id/complete`
- **Handover:** `POST /api/handover`, `GET /api/handover/:bookingId`, `PATCH /api/handover/:bookingId/return`
- **Damage Reports:** `POST /api/damage-reports`, `GET /api/damage-reports`, `GET /api/damage-reports/:id`, `PATCH /api/damage-reports/:id`
- **Admin:** `GET /api/admin/dashboard`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/status`, `PATCH /api/admin/operators/:id/approve`, `GET /api/admin/audit-logs`, `GET /api/admin/reports/bookings.csv`

---

## 19. Authentication and Authorization

- Passwords are hashed using `bcrypt` (12 salt rounds).
- Login sets an `HttpOnly`, `SameSite=Lax` cookie (`rentrelay_token`, 1-hour expiry) and a CSRF cookie (`rentrelay_csrf`). Bearer headers are also supported for API testing, while query-string tokens are never read.
- `authenticateUser` verifies the JWT signature/expiry, queries the live user in MongoDB, rejects deleted/suspended users, checks `decoded.tokenVersion === user.tokenVersion`, and verifies `X-CSRF-Token` using `crypto.timingSafeEqual`.
- `authorizeRoles`, `requireApprovedOperator`, and `checkOwnership` enforce server-side access boundaries independently of the React UI.

---

## 20. Security Implementation

- **Headers & CORS:** `helmet` security headers and `cors` restricted to configured `CLIENT_URL` with `credentials: true`.
- **Rate Limiting:** `express-rate-limit` (`authRateLimiter`, max 30 requests per 15 min) on `/api/auth/register` and `/api/auth/login`.
- **Input & Injection Defense:** `validateRequest` rejects non-object/array bodies; query filters validate string types and `ObjectId` format to prevent `$ne` operator injection; search regex inputs are escaped.
- **Upload Defense:** Multer extension/MIME filtering + 5 MB limit + `fs/promises` Buffer magic-byte verification (JPEG/PNG/WEBP).
- **Mass Assignment & Error Safety:** Controllers explicitly pick allowed fields; `errorHandler` catches `SyntaxError` (malformed JSON), Mongoose validation/cast/duplicate errors, and hides internal stack traces from clients.

---

## 21. Booking Workflow and Availability Logic

- **Duration & Pricing:** `days = Math.max(1, Math.ceil((endDate - startDate) / 86400000))`, `totalAmount = days * quantity * equipment.pricePerDay`.
- **Overlap Rule:** Existing bookings in `['pending', 'approved', 'active']` overlap `[startDate, endDate)` iff `existing.startDate < endDate && existing.endDate > startDate`. `cancelled`, `rejected`, `returned`, and `completed` bookings do not block dates.
- **Concurrency:** `withEquipmentLock` serializes per-equipment booking creation in-process for standalone MongoDB, paired with `withOptionalTransaction` (ACID transactions on MongoDB Atlas replica sets) and atomic conditional `findOneAndUpdate` status transitions.

---

## 22. Testing Methodology

1. **Automated Backend Suites (`node --test` + `supertest` + `mongodb-memory-server`):** Model validation, authentication/RBAC, equipment CRUD & filtering, booking overlap & pricing, security hardening, and full handover/CSV stream integration.
2. **Automated Frontend Tests (`node --test`):** API client URL building, `credentials: 'include'`, CSRF header injection, and `401` handling.
3. **Production Build Verification:** `vite build` bundle compilation check.
4. **Live MongoDB Atlas & Express Verification:** `verifyModels.js` and `qaFullStackCheck.js` against live `rentrelay` Atlas database and running Express/Vite servers, with temporary test records cleaned up afterwards.
5. **Postman Suite:** 20-request test collection in `postman/RentRelay.postman_collection.json`.

---

## 23. Testing Results

| Test Suite / Check | Result | Details |
|---|---|---|
| Backend Automated Suite (`npm.cmd test`) | **Passed (27/27)** | 6 suites (`api.test.js`, `auth.test.js`, `bookings.test.js`, `equipment.test.js`, `models.test.js`, `security.test.js`), 0 failed, 0 skipped |
| SQLite Module 2 Demo (`npm.cmd run sqlite:demo`) | **Passed** | Tables, foreign keys, parameterized CRUD, 3-table `INNER JOIN` verified |
| Frontend API Client Tests (`frontend/tests/api.test.js`) | **Passed (4/4)** | 0 failed |
| Frontend Production Build (`npm.cmd run build`) | **Passed** | `vite v6.4.6` transformed 1651 modules in 2.77s |
| Live Express + MongoDB Atlas Full-Stack Check | **Passed** | Verified `/api/health`, Customer/Operator/Admin workflows, handovers, and CSV stream; temporary data cleaned up |
| Interactive Chrome DevTools Browser Testing | **Blocked** | Chrome remote debugging (`DevToolsActivePort`) not enabled on host |

---

## 24. Screenshots and UI Demonstration

Interactive Chrome DevTools browser automation was blocked during Phase 9 because Chrome remote debugging (`DevToolsActivePort`) was unavailable on the host machine. Accordingly, **no fabricated or placeholder screenshots are included**. Live Vite SPA route serving (`HTTP 200` on `/`, `/equipment`, `/login`, `/register`, `/customer/dashboard`) and the production Vite bundle were verified, and full live UI walkthrough instructions are documented in `RentRelay_Demo_Guide.md`.

---

## 25. Limitations

1. **No Payment Gateway:** Intentionally excluded per project scope; rental settlement is handled offline.
2. **Interactive Browser Visual Walkthrough Blocked:** Visual click-through in Chrome DevTools could not execute on the host without enabling remote debugging.
3. **Single-Process In-Memory Lock & Rate Limiter:** `withEquipmentLock` and `express-rate-limit` store state in Node process memory; multi-instance horizontal scaling without Atlas replica-set transactions would require external distributed state.
4. **Local File Uploads:** Images are stored locally in `backend/uploads/`, suitable for local/college deployment rather than multi-node cloud object storage.

---

## 26. Future Enhancements

- Integrate automated Playwright/Cypress headless browser tests into CI.
- Add cloud object storage (e.g., S3-compatible bucket) for uploaded equipment and damage images.
- Add automated email notifications for booking approvals, rejections, and upcoming return reminders.
- Add an optional offline security deposit tracking ledger for operators.

---

## 27. Conclusion

RentRelay successfully demonstrates end-to-end full-stack engineering with a primary focus on Node.js, Express.js, MongoDB Atlas, and application security. All 10 official Backend Development Fundamentals syllabus modules are implemented through working application features, automated tests, and the SQLite practical exercise.

---

## 28. References

1. Node.js Documentation — https://nodejs.org/docs
2. Express.js Guide — https://expressjs.com
3. Mongoose ODM Documentation — https://mongoosejs.com/docs
4. MongoDB Atlas Documentation — https://www.mongodb.com/docs/atlas
5. React & React Router Documentation — https://react.dev
6. OWASP Cheat Sheet Series (Authentication, CSRF, Injection Prevention) — https://cheatsheetseries.owasp.org
