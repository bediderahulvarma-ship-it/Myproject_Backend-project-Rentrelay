# Backend Development Fundamentals — Syllabus Mapping

This document maps all 10 official modules of **Backend Development Fundamentals** to actual working implementations inside **RentRelay**.

| Module | Topics | RentRelay Implementation |
|---|---|---|
| **Module 1** | Node.js, Express.js, NPM, HTTP methods, status codes, routing, requests & responses | `backend/package.json`, `backend/app.js`, `backend/server.js`, `backend/utils/response.js`, `backend/routes/*.js` |
| **Module 2** | SQLite, schemas, tables, primary/foreign keys, parameterized SQL, joins, CRUD | `backend/sqlite-practice/db.js`, `backend/sqlite-practice/queries.js`, `backend/sqlite-practice/index.js` (`npm run sqlite:demo`) |
| **Module 3** | REST principles, endpoints, parameters, JSON, validation, response formatting, testing | `backend/controllers/*.js`, `backend/validators/*.js`, `backend/middleware/validateRequest.js`, `postman/RentRelay.postman_collection.json` |
| **Module 4** | Authentication, registration, login, JWT generation & validation, password hashing | `backend/controllers/authController.js`, `backend/middleware/auth.js`, `bcrypt` + `jsonwebtoken` |
| **Module 5** | Middleware, custom middleware, authorization, RBAC, protected routes, error handling | `authenticateUser`, `authorizeRoles`, `requireApprovedOperator`, `checkOwnership`, `authRateLimiter`, `errorHandler`, `notFoundHandler` in `backend/middleware/` |
| **Module 6** | Node.js `fs` module, file operations, promises, `async/await`, `Buffer`, async error handling | `backend/services/uploadService.js` (`fs/promises` async directory creation, `fsp.open` + `Buffer` magic-byte image verification, async cleanup via `fsp.unlink`) |
| **Module 7** | Readable streams, writable streams, transform streams, piping, data processing | `exportBookingsCsv` in `backend/controllers/adminController.js` (`Readable.from(cursor)` -> `Transform` CSV serializer -> HTTP `res` Writable stream via `stream.pipeline`) |
| **Module 8** | MongoDB Atlas, NoSQL concepts, Mongoose schemas, models, collections, Node.js integration | `backend/config/db.js`, `backend/models/User.js`, `Equipment.js`, `Booking.js`, `HandoverRecord.js`, `DamageReport.js`, `AuditLog.js` |
| **Module 9** | MongoDB CRUD, query parameters, filtering, case-insensitive search, sorting, Postman & debugging | `backend/controllers/equipmentController.js` (`listEquipment` regex search, category/price filters, sorting, pagination), `backend/controllers/bookingController.js`, `postman/RentRelay.postman_collection.json` |
| **Module 10** | Secure MongoDB APIs, JWT, password hashing, authorization, protected APIs, integration & testing | End-to-end backend (`backend/tests/api.test.js`), React client integration (`frontend/src/services/api.js`), role dashboards (`frontend/src/pages/`), `docs/` |
