# RentRelay — Project Demonstration Guide

**Project:** RentRelay – Local Equipment Rental Coordination System  
**Audience:** B.Tech CSE Faculty Review & Live Project Demonstration

---

## Pre-Demo Checklist
- Ensure `backend/.env` contains valid `MONGODB_URI`, `JWT_SECRET` (32+ chars), `PORT=5000`, and `CLIENT_URL=http://localhost:5173`.
- Ensure `frontend/.env` contains `VITE_API_BASE_URL=http://localhost:5000/api`.
- Seed the initial Administrator account once using `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_PHONE` in `backend/.env`:
  ```powershell
  cd backend
  npm.cmd run seed:admin
  ```

---

## Step 1: Start MongoDB Atlas Connection and Backend Server
- **Action:** Run:
  ```powershell
  cd backend
  npm.cmd run dev
  ```
  Then open `http://localhost:5000/api/health` in a browser or Postman.
- **Expected Result:** Terminal logs `[MongoDB] Connected to host ..., database 'rentrelay'` and `[Server] RentRelay backend running on http://localhost:5000`. Health endpoint returns `200 OK` with `"database": "connected"`.
- **Module / API:** `backend/server.js`, `backend/config/db.js`, `GET /api/health`.
- **What to Explain to Faculty:** The backend validates required environment variables first and only starts the Express HTTP server after Mongoose establishes a live connection to MongoDB Atlas (`rentrelay` database). Credentials are read from `.env` and never printed.

---

## Step 2: Start the React Frontend
- **Action:** Open a second terminal and run:
  ```powershell
  cd frontend
  npm.cmd run dev
  ```
  Open `http://localhost:5173` in the browser.
- **Expected Result:** RentRelay homepage loads with the navy-and-blue marketplace hero, search bar, category cards (`Cameras`, `Cars`, `Bikes`), and live available equipment fetched from MongoDB.
- **Module / API:** `frontend/src/App.jsx`, `frontend/src/pages/HomePage.jsx`, `GET /api/equipment?status=available&limit=6`.
- **What to Explain to Faculty:** React + Vite serves the SPA on port `5173` and communicates with Express on port `5000` using `fetch` with `credentials: 'include'` and CORS configured for `http://localhost:5173`.

---

## Step 3: Admin Login and Dashboard
- **Action:** Click **Login**, enter the seeded Admin email and password, and click **Login**.
- **Expected Result:** Redirects to `/admin/dashboard` displaying live counts (`Total Users`, `Pending Operators`, `Total Equipment`, `Total Bookings`, `Active Rentals`, `Open Damage Reports`) and recent `AuditLog` entries.
- **Module / API:** `POST /api/auth/login`, `GET /api/auth/me`, `GET /api/admin/dashboard`.
- **What to Explain to Faculty:** Public registration never allows creating Admin accounts. Login verifies the bcrypt password hash, issues an `HttpOnly` JWT cookie (`rentrelay_token`) plus CSRF cookie (`rentrelay_csrf`), and `authorizeRoles('admin')` enforces admin-only access on the server.

---

## Step 4: Operator Registration and Admin Approval
- **Action:** Log out, go to **Register**, select **Rental Operator**, fill name, email, phone, and password, and submit. Log back in as Admin, open **Operator Approvals** (`/admin/operators`), and click **Approve Operator**.
- **Expected Result:** Operator initially sees a yellow "pending administrator approval" warning on `/operator/dashboard` and cannot add equipment (`403`). Once Admin approves, `accountStatus` changes from `pending` to `active`.
- **Module / API:** `POST /api/auth/register`, `requireApprovedOperator`, `PATCH /api/admin/operators/:id/approve`.
- **What to Explain to Faculty:** Operators require administrator verification before listing inventory. Both `accountStatus` and `role` are checked directly against MongoDB on every protected request.

---

## Step 5: Operator Adding Equipment
- **Action:** Log in as the approved Operator, open **Add Equipment** (`/operator/equipment/add`), enter Name, Category (`Cameras`/`Cars`/`Bikes`), Brand, Model, Daily Price, Quantity, Description, and optionally upload a PNG/JPG photo, then submit.
- **Expected Result:** Equipment is saved in MongoDB (`equipment` collection) and appears in **My Equipment** (`/operator/equipment`).
- **Module / API:** `POST /api/equipment`, `uploadService.js` (Multer + `fs/promises` Buffer magic-byte verification), `GET /api/equipment/operator/mine`.
- **What to Explain to Faculty:** `operatorId` is taken from `req.user._id` on the backend—never from the client request body—and uploaded images are checked by file header bytes before being accepted.

---

## Step 6: Customer Registration and Login
- **Action:** Log out, click **Register**, keep **Customer** selected, enter details, and submit. Refresh the browser page (`F5`).
- **Expected Result:** Redirects to `/customer/dashboard`. Refreshing the page preserves the authenticated session automatically.
- **Module / API:** `POST /api/auth/register`, `AuthContext.jsx`, `GET /api/auth/me`.
- **What to Explain to Faculty:** No JWT is stored in `localStorage`. On page reload, `AuthContext` calls `/api/auth/me` with the browser's `HttpOnly` cookie to hydrate the current user safely.

---

## Step 7: Customer Browsing Equipment
- **Action:** Click **Explore Equipment** (`/equipment`), type a keyword in Search, filter by Category (`Cameras`, `Cars`, or `Bikes`), Brand, or Max Price, and click **View Details** on an item.
- **Expected Result:** Real MongoDB records filter dynamically and `/equipment/:id` shows full equipment specifications, operator name, daily rate, and date picker.
- **Module / API:** `GET /api/equipment` with query filters, `GET /api/equipment/:id`.
- **What to Explain to Faculty:** All search and filtering happens via MongoDB queries (regex search with escaping to prevent ReDoS, plus category, brand, price range, and pagination).

---

## Step 8: Customer Creating a Booking
- **Action:** On `/equipment/:id`, select a future Start Date and End Date, click **Check Availability**, then click **Submit Booking Request**.
- **Expected Result:** Availability check returns remaining units; booking submission creates a `pending` booking in MongoDB and redirects to `/bookings/:id` showing the server-calculated total amount.
- **Module / API:** `GET /api/equipment/:id/availability`, `POST /api/bookings`, `bookingService.js`.
- **What to Explain to Faculty:** The frontend preview estimate is never trusted. The backend re-fetches `equipment.pricePerDay` from MongoDB, calculates rental days (`endDate - startDate`), checks overlapping `pending`/`approved`/`active` bookings, and stores `pricePerDaySnapshot` and `totalAmount`.

---

## Step 9: Operator Managing the Booking
- **Action:** Log in as the Operator, open **Rental Requests** (`/operator/bookings`), click **Approve** on the pending booking, then open **Details** (`/bookings/:id`) or **Pickup & Return** (`/operator/handovers`) to record pickup condition, return inspection, and **Mark Booking Completed**.
- **Expected Result:** Booking transitions cleanly through `pending` → `approved` → `active` → `returned` → `completed`.
- **Module / API:** `PATCH /api/bookings/:id/approve`, `POST /api/handover`, `PATCH /api/handover/:bookingId/return`, `PATCH /api/bookings/:id/complete`.
- **What to Explain to Faculty:** Every state change validates allowed transitions (`VALID_TRANSITIONS`), enforces resource ownership via `checkOwnership`, uses atomic conditional `findOneAndUpdate`, and writes an entry to `auditlogs`.

---

## Step 10: Customer Viewing and Cancelling a Booking
- **Action:** Log in as the Customer, create another booking for future dates, open **My Bookings** (`/customer/bookings`), click **Cancel**, and confirm in the modal.
- **Expected Result:** Booking status updates to `cancelled` in MongoDB and those dates become available again for other customers.
- **Module / API:** `GET /api/bookings/my-bookings`, `PATCH /api/bookings/:id/cancel`.
- **What to Explain to Faculty:** Only the booking owner (or Admin) can cancel `pending` or pre-start `approved` bookings. Cancelled, rejected, and returned bookings do not reserve inventory.

---

## Step 11: Admin Managing Users, Audit Logs, and CSV Export
- **Action:** Log in as Admin, open **Users** (`/admin/users`), **Audit Logs** (`/admin/audit-logs`), and click **Export Bookings CSV** on `/admin/dashboard` or `/admin/reports`.
- **Expected Result:** Admin can suspend/activate users, inspect audit logs, and download `rentrelay-bookings-report.csv`.
- **Module / API:** `GET /api/admin/users`, `PATCH /api/admin/users/:id/status`, `GET /api/admin/audit-logs`, `GET /api/admin/reports/bookings.csv`.
- **What to Explain to Faculty:** Suspending a user increments `tokenVersion` in MongoDB so active sessions stop working immediately. The CSV export streams records directly from a MongoDB cursor through a Node.js `Transform` stream into the HTTP response using `stream.pipeline`.

---

## Step 12: Demonstrating Validation, Authorization, and Security
- **Action:**
  - Try submitting an overlapping booking for the same dates and full quantity (`409 Conflict`).
  - Try visiting `/admin/dashboard` while logged in as Customer (redirected on frontend; `403 Forbidden` if called directly on API).
  - Click **Logout**, then call `GET /api/auth/me` or visit `/customer/dashboard`.
  - Run automated tests to show full verification:
    ```powershell
    cd backend
    npm.cmd test
    ```
- **Expected Result:** Conflicts return `409`, unauthorized roles return `403`, logged-out tokens return `401` (due to `tokenVersion` rotation and cleared cookies), and all 27 backend + 4 frontend tests pass.
- **What to Explain to Faculty:** Security is never enforced on the frontend alone—Express middleware (`authenticateUser`, `authorizeRoles`, `checkOwnership`, CSRF verification, `helmet`, `express-rate-limit`, and `validateRequest`) protects every endpoint independently.
