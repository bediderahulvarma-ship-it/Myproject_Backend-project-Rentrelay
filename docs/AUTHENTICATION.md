# RentRelay Authentication & Authorization Architecture

## 1. Password Security (`bcrypt`)
- Passwords are validated for minimum length (8–128 chars) and alphanumeric complexity (`backend/validators/authValidator.js`).
- Plaintext passwords are never stored or returned; `User.password` uses `select: false` and `toJSON` strips sensitive fields.
- Passwords are hashed with `bcrypt` (12 salt rounds) during registration, admin seeding, and password updates.
- Login errors always return a generic `401 Invalid email or password.` message.

## 2. JWT & HttpOnly Cookie Session Flow
1. User submits credentials to `POST /api/auth/login` (protected by `express-rate-limit`).
2. Backend loads user from MongoDB, verifies `bcrypt.compare`, and checks `accountStatus !== 'suspended'` and `!isDeleted`.
3. Backend signs a short-lived JWT (`JWT_EXPIRES_IN=1h` by default) containing `{ userId, role, tokenVersion }` using `process.env.JWT_SECRET`.
4. Backend sets two cookies:
   - `rentrelay_token`: `HttpOnly`, `SameSite=Lax`, `Secure` in production (never exposed to browser JavaScript or `localStorage`).
   - `rentrelay_csrf`: readable CSRF token paired with the `X-CSRF-Token` header on state-changing cookie requests (`POST`, `PUT`, `PATCH`, `DELETE`).
5. On every protected route, `authenticateUser` (`backend/middleware/auth.js`):
   - Extracts JWT from `rentrelay_token` cookie (or `Authorization: Bearer <token>` for API/Postman testing). Never reads tokens from query parameters.
   - Verifies JWT signature and expiration.
   - Loads the live user from MongoDB (never trusting client-supplied role/ID).
   - Rejects deleted (`401`) or suspended (`403`) users.
   - Compares `decoded.tokenVersion === user.tokenVersion` to enforce immediate server-side logout, password-change rotation, and suspension revocation.

## 3. Authorization & Ownership Middleware
- `authorizeRoles(...roles)`: Enforces RBAC (`customer`, `operator`, `admin`).
- `requireApprovedOperator`: Blocks `pending` operators from creating/updating equipment or handling bookings until approved by an admin (`PATCH /api/admin/operators/:id/approve`).
- `checkOwnership(resolver)`: Verifies that the authenticated user owns the target equipment or booking (unless `admin`).
- Public registration (`/api/auth/register`) explicitly forbids `role: 'admin'`; admins are provisioned solely via `backend/scripts/seedAdmin.js`.
