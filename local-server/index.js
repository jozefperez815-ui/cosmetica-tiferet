import express from 'express';
import cors from 'cors';
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new Database(dbPath);

// Create base tables if they don't exist
const tables = [
  'categories', 'products', 'orders', 'order_items', 'customers',
  'modifier_categories', 'modifier_items', 'product_modifier_categories',
  'cash_sessions', 'financial_records', 'inventory', 'inventory_history',
  'joint_stores', 'joint_store_sellers', 'profiles', 'settings', 'tables'
];

tables.forEach(table => {
  db.exec(`CREATE TABLE IF NOT EXISTS ${table} (id TEXT PRIMARY KEY, store_id TEXT)`);
});

// Dynamic query execution with auto-schema evolution
app.post('/api/sql', (req, res) => {
  const { query, params = [] } = req.body;
  
  try {
    executeOrAlter(query, params, res);
  } catch (error) {
    console.error("SQL Error (fatal):", error);
    res.status(500).json({ data: null, error: { message: error.message } });
  }
});

function executeOrAlter(query, params, res) {
  try {
    const stmt = db.prepare(query);
    if (query.trim().toUpperCase().startsWith('SELECT')) {
      const data = stmt.all(...params);
      res.json({ data, error: null });
    } else {
      const info = stmt.run(...params);
      res.json({ data: info, error: null });
    }
  } catch (error) {
    // Check for both INSERT "table X has no column Y" and SELECT "no such column: Y"
    let tableName = null;
    let columnName = null;

    const matchInsert = error.message.match(/table (.+) has no column named (.+)/);
    const matchSelect = error.message.match(/no such column: (.+)/);
    const matchTable = error.message.match(/no such table: (.+)/);

    if (matchTable) {
      tableName = matchTable[1];
      console.log(`Auto-creating table ${tableName}`);
      try {
        db.exec(`CREATE TABLE IF NOT EXISTS ${tableName} (id TEXT PRIMARY KEY, store_id TEXT)`);
        // Retry
        executeOrAlter(query, params, res);
      } catch (createError) {
        console.error("Failed to create table:", createError);
        res.status(500).json({ data: null, error: { message: createError.message } });
      }
      return;
    } else if (matchInsert) {
      tableName = matchInsert[1];
      columnName = matchInsert[2];
    } else if (matchSelect) {
      columnName = matchSelect[1];
      // Try to extract table name from query
      const tableMatch = query.match(/FROM\s+([a-zA-Z0-9_]+)/i) || query.match(/UPDATE\s+([a-zA-Z0-9_]+)/i) || query.match(/INTO\s+([a-zA-Z0-9_]+)/i);
      if (tableMatch) {
        tableName = tableMatch[1];
      }
    }

    if (tableName && columnName) {
      // Clean up column name if it has table prefix like 't.user_id'
      if (columnName.includes('.')) {
        columnName = columnName.split('.')[1];
      }
      console.log(`Auto-adding column ${columnName} to ${tableName}`);
      try {
        db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} TEXT`);
        // Retry
        executeOrAlter(query, params, res);
      } catch (alterError) {
        console.error("Failed to alter table:", alterError);
        res.status(500).json({ data: null, error: { message: alterError.message } });
      }
    } else {
      console.error("SQL Error:", error);
      res.status(500).json({ data: null, error: { message: error.message } });
    }
  }
}

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Local SQLite server running on http://localhost:${PORT}`);
});
