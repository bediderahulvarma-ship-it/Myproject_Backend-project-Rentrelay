const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DB_PATH = path.join(__dirname, 'practice.db');

function openDatabase(dbPath = DB_PATH) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath, (err) => {
      if (err) return reject(err);
      db.run('PRAGMA foreign_keys = ON', (pragmaErr) => {
        if (pragmaErr) return reject(pragmaErr);
        resolve(db);
      });
    });
  });
}

function runQuery(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function getQuery(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function allQuery(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

function closeDatabase(db) {
  return new Promise((resolve, reject) => {
    db.close((err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

async function initializeSchema(db) {
  await runQuery(
    db,
    `CREATE TABLE IF NOT EXISTS operators (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      city TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`
  );

  await runQuery(
    db,
    `CREATE TABLE IF NOT EXISTS equipment_catalog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      operator_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      daily_rate REAL NOT NULL CHECK (daily_rate > 0),
      stock_count INTEGER NOT NULL CHECK (stock_count >= 0),
      FOREIGN KEY (operator_id) REFERENCES operators(id) ON DELETE CASCADE
    )`
  );

  await runQuery(
    db,
    `CREATE TABLE IF NOT EXISTS rental_quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipment_id INTEGER NOT NULL,
      customer_name TEXT NOT NULL,
      days INTEGER NOT NULL CHECK (days > 0),
      estimated_total REAL NOT NULL CHECK (estimated_total >= 0),
      FOREIGN KEY (equipment_id) REFERENCES equipment_catalog(id) ON DELETE CASCADE
    )`
  );
}

module.exports = {
  DB_PATH,
  openDatabase,
  runQuery,
  getQuery,
  allQuery,
  closeDatabase,
  initializeSchema,
};
