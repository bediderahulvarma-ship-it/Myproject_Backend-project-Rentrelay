const { runQuery, getQuery, allQuery } = require('./db');

async function createOperator(db, { name, email, city }) {
  const result = await runQuery(
    db,
    'INSERT INTO operators (name, email, city) VALUES (?, ?, ?)',
    [name, email, city]
  );
  return getQuery(db, 'SELECT * FROM operators WHERE id = ?', [result.lastID]);
}

async function createEquipmentItem(db, { operatorId, title, category, dailyRate, stockCount }) {
  const result = await runQuery(
    db,
    `INSERT INTO equipment_catalog (operator_id, title, category, daily_rate, stock_count)
     VALUES (?, ?, ?, ?, ?)`,
    [operatorId, title, category, dailyRate, stockCount]
  );
  return getQuery(db, 'SELECT * FROM equipment_catalog WHERE id = ?', [result.lastID]);
}

async function createRentalQuote(db, { equipmentId, customerName, days }) {
  const item = await getQuery(db, 'SELECT daily_rate FROM equipment_catalog WHERE id = ?', [
    equipmentId,
  ]);
  if (!item) {
    throw new Error(`Equipment with id=${equipmentId} not found.`);
  }
  const estimatedTotal = Number((item.daily_rate * days).toFixed(2));
  const result = await runQuery(
    db,
    `INSERT INTO rental_quotes (equipment_id, customer_name, days, estimated_total)
     VALUES (?, ?, ?, ?)`,
    [equipmentId, customerName, days, estimatedTotal]
  );
  return getQuery(db, 'SELECT * FROM rental_quotes WHERE id = ?', [result.lastID]);
}

async function listQuotesWithJoins(db) {
  return allQuery(
    db,
    `SELECT
       rq.id AS quote_id,
       rq.customer_name,
       rq.days,
       rq.estimated_total,
       ec.title AS equipment_title,
       ec.category,
       ec.daily_rate,
       op.name AS operator_name,
       op.city AS operator_city
     FROM rental_quotes rq
     INNER JOIN equipment_catalog ec ON rq.equipment_id = ec.id
     INNER JOIN operators op ON ec.operator_id = op.id
     ORDER BY rq.id ASC`
  );
}

async function updateEquipmentDailyRate(db, { equipmentId, newDailyRate }) {
  const result = await runQuery(
    db,
    'UPDATE equipment_catalog SET daily_rate = ? WHERE id = ?',
    [newDailyRate, equipmentId]
  );
  if (result.changes === 0) {
    throw new Error(`No equipment found with id=${equipmentId}`);
  }
  return getQuery(db, 'SELECT * FROM equipment_catalog WHERE id = ?', [equipmentId]);
}

async function deleteRentalQuote(db, quoteId) {
  return runQuery(db, 'DELETE FROM rental_quotes WHERE id = ?', [quoteId]);
}

module.exports = {
  createOperator,
  createEquipmentItem,
  createRentalQuote,
  listQuotesWithJoins,
  updateEquipmentDailyRate,
  deleteRentalQuote,
};
