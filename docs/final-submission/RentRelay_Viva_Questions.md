# RentRelay — Viva Questions & Answers (35 Questions)

### Project Purpose & Architecture

**1. What is RentRelay and what problem does it solve?**  
RentRelay is a Local Equipment Rental Coordination System that connects local equipment owners (operators) and customers for renting Cameras, Cars, and Bikes. It replaces informal manual bookings via phone/spreadsheets with structured availability tracking, booking approvals, pickup/return condition logging, and role-based oversight.

**2. Why does RentRelay not include an online payment gateway?**  
Per the project scope, RentRelay focuses on rental coordination, backend API design, MongoDB integration, and security rather than payment processing. Prices and rental totals are calculated on the backend, while actual financial settlement happens offline.

**3. What are the three user roles in RentRelay?**  
Customer (browses equipment, checks availability, creates/cancels own bookings), Operator (pending approval by default; once approved, manages own equipment, approves/rejects bookings, records handovers and damage reports), and Admin (approves operators, manages user statuses, views all bookings/equipment/audit logs, exports CSV reports).

**4. Why is the Admin account created via a seed script instead of public registration?**  
Allowing users to select `role: "admin"` during public signup would let anyone take control of the system. Therefore, `POST /api/auth/register` rejects `role: "admin"`, and administrators are provisioned exclusively via `backend/scripts/seedAdmin.js`.

---

### React & Frontend Structure

**5. Why did you use Vite with React?**  
Vite provides fast dev-server startup and quick ES-module bundling for production (`vite build`) without heavy configuration overhead.

**6. How does React Router organize public and protected pages in `App.jsx`?**  
Public pages (`/`, `/equipment`, `/equipment/:id`, `/login`, `/register`) render inside `PublicLayout`. Customer, Operator, and Admin pages are wrapped in `<ProtectedRoute allowedRoles={[...]} />` and `DashboardLayout` with role-specific sidebar links.

**7. Why is frontend `ProtectedRoute` not enough for security?**  
Anyone can bypass frontend JavaScript checks using curl or Postman. `ProtectedRoute` improves user experience by redirecting unauthorized UI navigation, while actual security is enforced on the Express backend on every request.

**8. How are API calls organized in the frontend?**  
All HTTP requests go through `frontend/src/services/api.js`, which configures the base URL from `VITE_API_BASE_URL`, passes `credentials: 'include'`, attaches the `X-CSRF-Token` header on mutations, handles `401` session expiration, and exports domain helpers (`authApi`, `equipmentApi`, `bookingApi`, `adminApi`).

**9. How does `AuthContext` maintain login state on page refresh without storing JWTs in `localStorage`?**  
When the app mounts or refreshes, `AuthContext` calls `GET /api/auth/me`. The browser automatically sends the `HttpOnly` cookie (`rentrelay_token`), and the backend returns the authenticated user's safe profile from MongoDB.

---

### Node.js, Express & REST APIs

**10. What is the difference between `app.js` and `server.js` in the backend?**  
`app.js` configures Express middleware, static upload serving, API routes, and error handlers, and exports `app` (which also makes Supertest testing easy without binding a port). `server.js` validates environment variables, connects to MongoDB Atlas, and starts listening on `PORT`.

**11. Why do we wait for `connectDB()` before calling `app.listen()`?**  
If the Express server starts before MongoDB connects, incoming API requests will fail or hang. Starting the server only after `await connectDB()` guarantees database readiness.

**12. How do you keep async Express controllers clean without repeating `try/catch` everywhere?**  
Route handlers are wrapped with `asyncHandler(fn)` (`backend/utils/asyncHandler.js`), which catches rejected Promises and forwards errors to Express's centralized `errorHandler` middleware via `next(err)`.

**13. What consistent JSON response format do all RentRelay APIs use?**  
Success responses use `{ success: true, message, data }` (via `sendSuccess`), and error responses use `{ success: false, message, errors? }` (via `sendError`).

**14. What HTTP status codes are used and why?**  
`200` OK, `201` Created (new user/equipment/booking), `400` Bad Request (malformed JSON/ObjectId/upload), `401` Unauthorized (missing/invalid/expired JWT), `403` Forbidden (wrong role/ownership/CSRF/suspended), `404` Not Found, `409` Conflict (duplicate email, booking overlap, invalid status transition), `422` Unprocessable Entity (validation errors), `429` Too Many Requests (rate limit), `500` Internal Server Error.

---

### MongoDB & Mongoose

**15. Why did you choose MongoDB Atlas with Mongoose?**  
MongoDB Atlas provides a cloud-hosted NoSQL database (`rentrelay`), while Mongoose adds structured schemas, field validation, enums, unique constraints, indexes, and `.populate()` joins via `ObjectId` references.

**16. What collections exist in RentRelay and how are they related?**  
There are 6 collections: `users`, `equipment`, `bookings`, `handoverrecords`, `damagereports`, and `auditlogs`. `equipment.operatorId` references `User`; `bookings.customerId` and `bookings.operatorId` reference `User`, and `bookings.equipmentId` references `Equipment`; `handoverrecords` and `damagereports` reference `Booking`.

**17. Why does `Booking` store `pricePerDaySnapshot` and `totalAmount`?**  
If an operator later updates an equipment item's `pricePerDay`, historical bookings must still reflect the agreed price at the time the booking was created.

**18. Why is `equipment` deletion blocked when active or pending bookings exist?**  
In `equipmentController.deleteEquipment`, `Booking.countDocuments` checks for bookings in `pending`, `approved`, `active`, or `returned` status and returns `409 Conflict` so active rental workflows are never orphaned.

**19. Why is SQLite also included in `backend/sqlite-practice/`?**  
Module 2 of the Backend Development Fundamentals syllabus covers SQLite relational tables, primary/foreign keys, parameterized SQL, and joins. Keeping it as a dedicated practice exercise satisfies Module 2 without duplicating RentRelay's production MongoDB data.

---

### Authentication, Authorization & Security

**20. What is the difference between Authentication and Authorization?**  
Authentication verifies *who* the user is (`authenticateUser` verifies the JWT and loads the user from MongoDB). Authorization verifies *what* that user is allowed to do (`authorizeRoles`, `requireApprovedOperator`, and `checkOwnership`).

**21. How are passwords stored securely using `bcrypt`?**  
During registration and password changes, passwords are hashed with `bcrypt.hash(password, 12)`. On login, `bcrypt.compare(submittedPassword, user.password)` verifies the password. `password` has `select: false` in `User.js` and is stripped in `toJSON`, so hashes are never returned to clients.

**22. Why are JWTs stored in `HttpOnly` cookies instead of `localStorage`?**  
JavaScript running in the browser cannot read `HttpOnly` cookies (`document.cookie` cannot access `rentrelay_token`), protecting the JWT from theft via Cross-Site Scripting (XSS).

**23. If `HttpOnly` cookies are sent automatically by browsers, how does RentRelay protect against CSRF?**  
RentRelay uses the double-submit cookie pattern: login sets a readable `rentrelay_csrf` cookie and returns `csrfToken`. For cookie-authenticated `POST`, `PUT`, `PATCH`, and `DELETE` requests, the frontend sends `X-CSRF-Token`, and `authenticateUser` compares it against `req.cookies.rentrelay_csrf` using `crypto.timingSafeEqual`.

**24. How does logout actually invalidate a JWT before its 1-hour expiry?**  
`User` stores a `tokenVersion` integer, which is embedded inside every signed JWT. Calling `POST /api/auth/logout` (or changing password or admin suspension) increments `tokenVersion` in MongoDB and clears cookies. On every request, `authenticateUser` rejects tokens whose `tokenVersion` doesn't match the database.

**25. How do you prevent mass assignment attacks?**  
Controllers never pass `req.body` directly into `Model.create(req.body)` or `Object.assign`. Instead, they extract explicit allowed fields and derive trusted fields like `customerId`, `operatorId`, `role`, `pricePerDaySnapshot`, and `totalAmount` on the server.

**26. What does `helmet` do, and why is `express-rate-limit` used?**  
`helmet` sets defensive HTTP security headers (such as `X-Content-Type-Options` and `X-Frame-Options`). `express-rate-limit` limits repeated login and registration attempts (`authRateLimiter`, max 30 per 15 minutes) to slow down brute-force attacks.

**27. How does RentRelay prevent NoSQL query injection in query parameters?**  
Controllers validate that query filters (`operatorId`, `action`, `entityType`, `minPrice`, `maxPrice`, `sort`) are strings—never raw `qs` objects like `{ $ne: null }`—validate `ObjectId` format with `mongoose.Types.ObjectId.isValid`, and escape regex characters in keyword searches.

---

### Booking Logic, Uploads, Streams & Testing

**28. How does RentRelay detect overlapping rental dates?**  
Two date windows `[A_start, A_end)` and `[B_start, B_end)` overlap if and only if `A_start < B_end` AND `A_end > B_start`. Only bookings with status `pending`, `approved`, or `active` reserve stock; `cancelled`, `rejected`, `returned`, and `completed` do not block dates.

**29. Why do adjacent bookings (e.g., Jan 1–3 and Jan 3–5) not conflict?**  
Because the overlap query uses strict inequalities (`startDate: { $lt: endDate }` and `endDate: { $gt: startDate }`), an existing booking ending on Jan 3 does not overlap a new booking starting on Jan 3.

**30. How do you prevent two simultaneous booking requests from overbooking the last available unit?**  
`bookingService.js` combines two safeguards: `withOptionalTransaction` runs availability check + insert inside an ACID Mongoose transaction on MongoDB Atlas replica sets, and `withEquipmentLock` serializes concurrent booking operations per `equipmentId` inside the Node.js process when running on standalone MongoDB without replica-set transactions.

**31. What is the single-process booking lock limitation?**  
`withEquipmentLock` uses an in-memory JavaScript `Map` inside a single Node.js process. If multiple backend server instances ran behind a load balancer against a standalone MongoDB (without replica-set transactions), an external distributed lock would be needed; on MongoDB Atlas replica sets, database transactions handle multi-process concurrency.

**32. How are uploaded images validated securely in `uploadService.js`?**  
Multer restricts file extensions and MIME types to `.jpg`/`.jpeg`/`.png`/`.webp` and caps size at 5 MB, storing files under `backend/uploads/` with random UUID filenames. After Multer writes the file, `finalizeUploadedImages` reads the first 16 bytes with `fs/promises` into a `Buffer` and checks magic bytes (JPEG/PNG/WEBP headers), deleting invalid files immediately.

**33. How does `GET /api/admin/reports/bookings.csv` demonstrate Node.js Streams?**  
Instead of loading every booking into an array in memory, `adminController.exportBookingsCsv` opens a Mongoose `.cursor()` wrapped as a `Readable` stream, pipes it through a custom `Transform` stream that formats CSV rows (with formula-injection escaping), and writes directly to the Express `res` `Writable` stream via `stream.pipeline`.

**34. How is RentRelay tested?**  
RentRelay uses Node's built-in test runner (`node --test`), `supertest`, and `mongodb-memory-server` across 6 backend suites (27 tests covering models, auth, equipment, bookings, security, handovers, and CSV streams), plus 4 frontend API unit tests, live Atlas verification scripts, and a 20-item Postman collection.

**35. What are the main future enhancements for RentRelay?**  
Adding email/SMS booking reminders, scheduled overdue-return notifications, multi-image carousel galleries on equipment details, automated E2E browser testing in CI (Playwright/Cypress), and optional offline security deposit ledger tracking.
