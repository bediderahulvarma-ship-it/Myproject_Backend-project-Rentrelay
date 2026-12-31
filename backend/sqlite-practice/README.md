# Module 2: SQLite Relational Database Practical Exercise

This folder demonstrates **Module 2 (SQLite, Schemas, Primary/Foreign Keys, Parameterized SQL, Joins, and CRUD)** independently of RentRelay's production MongoDB Atlas database.

## Files

- `db.js` — Opens the SQLite database with `PRAGMA foreign_keys = ON`, provides Promise-wrapped query helpers, and defines three relational tables (`operators`, `equipment_catalog`, `rental_quotes`) with primary keys, foreign key constraints, `UNIQUE`, `NOT NULL`, and `CHECK` constraints.
- `queries.js` — Implements parameterized SQL (`?` placeholders) to prevent SQL injection across Create, Read, Update, Delete (CRUD) operations and `INNER JOIN` queries across all three tables.
- `index.js` — Runnable demonstration script that executes the full relational CRUD lifecycle.

## Run Locally

```bash
cd backend
npm run sqlite:demo
```
