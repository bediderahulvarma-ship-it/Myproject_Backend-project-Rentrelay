# RentRelay — Executive Project Summary

- **Project Title:** RentRelay – Local Equipment Rental Coordination System
- **Academic Context:** B.Tech CSE — Backend Development Fundamentals
- **Architecture:** React + Vite SPA (`frontend/`) communicating via REST + `HttpOnly` JWT Cookies + CSRF headers with an Express.js + Mongoose + MongoDB Atlas backend (`backend/`, database `rentrelay`).
- **Supported Categories:** `Cameras`, `Cars`, `Bikes` (plus extensible category enum).
- **Roles Implemented:**
  1. **Customer:** Public discovery, search/filter, real-time availability check, booking submission, personal booking history, eligible booking cancellation, password management.
  2. **Operator:** Self-registration (starts `pending`), admin-gated activation, own equipment CRUD with magic-byte validated image uploads, booking approve/reject/complete, pickup/return handover records, damage reporting.
  3. **Admin:** Securely seeded via `scripts/seedAdmin.js`, system dashboard statistics, user suspension/activation (`tokenVersion` revocation), operator approval, platform-wide equipment/booking views, audit logs, and streamed CSV report export (`GET /api/admin/reports/bookings.csv`).
- **Verification Snapshot (Current Codebase):**
  - Backend Automated Tests (`npm.cmd test`): **27/27 passed** across 6 suites.
  - Frontend API Service Tests (`node --test tests/*.test.js`): **4/4 passed**.
  - Frontend Production Build (`npm.cmd run build`): **Passed** (`vite build`).
  - Live MongoDB Atlas Connectivity & E2E Flow: Verified against `rentrelay` database on Atlas (`verifyModels.js` & `qaFullStackCheck.js`, temporary test documents cleaned up).
  - SQLite Module 2 Exercise (`npm.cmd run sqlite:demo`): **Passed**.
  - Interactive Chrome DevTools Browser Walkthrough: **Blocked** on host (`DevToolsActivePort` missing).
- **Scope Boundary:** No online payment gateway or simulated payment processing is included by project specification.
