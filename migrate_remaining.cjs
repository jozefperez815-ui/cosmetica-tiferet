const fs = require('fs');
let content = fs.readFileSync('server/index.js', 'utf8');

const tables = [
  { get: 'SELECT * FROM rooms', name: 'rooms' },
  { get: 'SELECT * FROM tables', name: 'tables' },
  { get: 'SELECT * FROM financial_records', name: 'financial_records' },
  { get: 'SELECT * FROM cash_sessions', name: 'cash_sessions' },
  { get: 'SELECT * FROM inventory', name: 'inventory' },
  { get: 'SELECT * FROM inventory_history', name: 'inventory_history' }
];

tables.forEach(t => {
  content = content.replace(
    new RegExp(`SELECT \\* FROM ${t.name}(?! WHERE)`, 'g'),
    `SELECT * FROM ${t.name} WHERE store_id = ?`
  );
  
  // Also fix the corresponding .all() to pass req.store_id if needed.
  // This is a bit tricky with simple string replace.
});

fs.writeFileSync('server/index.js', content, 'utf8');
