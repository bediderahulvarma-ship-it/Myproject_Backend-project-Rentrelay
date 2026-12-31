# RentRelay — Local Equipment Rental Coordination System

**RentRelay** is a full-stack web application built for **B.Tech CSE – Backend Development Fundamentals**. It enables customers to browse local rental equipment, check real-time date availability, submit booking requests, and track rentals, while empowering approved operators to manage inventory, approve/reject requests, record pickup/return handovers, and file damage reports under administrator oversight.

> **Note on Payments:** Per project scope, RentRelay intentionally contains **no** payment gateway, card processing, UPI, or simulated payment transactions.

---

## Project Structure

```text
├── backend/
│   ├── config/          # Environment validation & MongoDB Atlas connection (db.js)
│   ├── models/          # 6 Mongoose models (User, Equipment, Booking, HandoverRecord, DamageReport, AuditLog)
│   ├── controllers/     # Auth, Equipment, Booking, Handover, DamageReport, Admin + CSV stream export
│   ├── routes/          # Express REST API routers
│   ├── middleware/      # JWT auth, CSRF, RBAC, ownership, validation, rate limiter, error handler
│   ├── services/        # Booking availability/transactions, Multer + fs Buffer uploads, Audit logging
│   ├── validators/      # Input validation rules
│   ├── uploads/         # Controlled upload storage (equipment, handovers, damage-reports)
│   ├── sqlite-practice/ # Module 2 SQLite relational CRUD & joins exercise
│   ├── scripts/         # Controlled admin seeder (seedAdmin.js) & optional demo catalog seeder
│   ├── tests/           # Node test + Supertest + MongoMemoryServer integration tests
│   ├── app.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/  # Navbar, Sidebar, Footer, Cards, StatusBadge, Modals, ProtectedRoute
│   │   ├── context/     # AuthContext (session via HttpOnly cookies)
│   │   ├── layouts/     # PublicLayout & DashboardLayout
│   │   ├── pages/       # Public, Customer, Operator, and Admin pages
│   │   └── services/    # Centralized Fetch API client (api.js)
├── docs/
│   ├── API_DOCUMENTATION.md
│   ├── DATABASE_DESIGN.md
│   ├── AUTHENTICATION.md
│   └── SYLLABUS_MAPPING.md
└── postman/
    └── RentRelay.postman_collection.json
```

---

## MongoDB Atlas Configuration Guide

1. **Create a Cluster:** Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a free M0 cluster.
2. **Create a Database User:** Go to **Database Access → Add New Database User**, choose Password authentication, and create a user with read/write access to the `rentrelay` database.
3. **Configure Network Access:** Go to **Network Access → Add IP Address**, and add your current IP address (or `0.0.0.0/0` temporarily during local college development).
4. **Obtain Connection String:** Click **Connect → Drivers → Node.js**, copy the `mongodb+srv://...` connection string, and replace `<username>` and `<password>` with your database user credentials.
5. **Configure `backend/.env`:** Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI`, a strong `JWT_SECRET` (32+ characters), and `ADMIN_*` seed credentials. Never commit `.env` files to Git.

---

## Local Setup & Running

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env with your MongoDB Atlas MONGODB_URI and strong JWT_SECRET
npm run seed:admin
npm run dev
```

Optional demo catalog seeding (requires `DEMO_DEFAULT_PASSWORD` in `backend/.env`):

```bash
npm run seed:demo
```

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Testing & Verification

### Automated Backend Integration Tests

Runs against an in-memory MongoDB server using `node --test` and `supertest`:

```bash
cd backend
npm test
```

### SQLite Module 2 Exercise

```bash
cd backend
npm run sqlite:demo
```

### Frontend Production Build

```bash
cd frontend
npm run build
```

### Postman Collection

Import `postman/RentRelay.postman_collection.json` into Postman, ensure the backend server is running with `seed:admin` executed, and run the 20 collection tests in sequence.

---

## Documentation

- [API Documentation](docs/API_DOCUMENTATION.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [Authentication & Security](docs/AUTHENTICATION.md)
- [Syllabus Mapping (Modules 1–10)](docs/SYLLABUS_MAPPING.md)
