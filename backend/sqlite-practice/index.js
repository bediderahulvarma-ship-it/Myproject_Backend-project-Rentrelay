const fs = require('fs/promises');
const {
  DB_PATH,
  openDatabase,
  closeDatabase,
  initializeSchema,
} = require('./db');
const {
  createOperator,
  createEquipmentItem,
  createRentalQuote,
  listQuotesWithJoins,
  updateEquipmentDailyRate,
  deleteRentalQuote,
} = require('./queries');

async function runSqliteDemo() {
  // Start with a clean practice database on each demo run
  await fs.unlink(DB_PATH).catch(() => {});

  const db = await openDatabase(DB_PATH);
  try {
    console.log('[SQLite Practice] Initializing relational tables with foreign keys...');
    await initializeSchema(db);

    const operator = await createOperator(db, {
      name: 'Metro Gear Rentals',
      email: 'metro@example.com',
      city: 'Bengaluru',
    });
    console.log('[Create Operator]', operator);

    const camera = await createEquipmentItem(db, {
      operatorId: operator.id,
      title: 'Sony A7 IV Camera',
      category: 'Photography',
      dailyRate: 1500,
      stockCount: 2,
    });
    console.log('[Create Equipment]', camera);

    const quote = await createRentalQuote(db, {
      equipmentId: camera.id,
      customerName: 'Riya Verma',
      days: 3,
    });
    console.log('[Create Quote]', quote);

    const updatedCamera = await updateEquipmentDailyRate(db, {
      equipmentId: camera.id,
      newDailyRate: 1650,
    });
    console.log('[Update Equipment Daily Rate]', updatedCamera);

    const joinedRows = await listQuotesWithJoins(db);
    console.log('[Read Joined Quotes -> Equipment -> Operator]', joinedRows);

    const deleteRes = await deleteRentalQuote(db, quote.id);
    console.log('[Delete Quote]', deleteRes);

    const afterDelete = await listQuotesWithJoins(db);
    console.log('[Remaining Joined Rows]', afterDelete);
  } finally {
    await closeDatabase(db);
  }
}

if (require.main === module) {
  runSqliteDemo().catch((err) => {
    console.error('[SQLite Practice Error]', err.message);
    process.exit(1);
  });
}

module.exports = {
  runSqliteDemo,
};
