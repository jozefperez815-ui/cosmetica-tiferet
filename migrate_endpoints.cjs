const fs = require('fs');

let content = fs.readFileSync('server/index.js', 'utf8');

// Settings GET
content = content.replace(
  "const rows = db.prepare('SELECT * FROM settings').all();",
  "const rows = db.prepare('SELECT * FROM settings WHERE store_id = ?').all(req.store_id);"
);

// Settings PUT
content = content.replace(
  "INSERT INTO settings (key, value) VALUES (?, ?)",
  "INSERT INTO settings (store_id, key, value) VALUES (?, ?, ?)"
);
content = content.replace(
  "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  "ON CONFLICT(store_id, key) DO UPDATE SET value = excluded.value"
);
content = content.replace(
  "upsert.run(key, value);",
  "upsert.run(req.store_id, key, value);"
);

// Categories GET
content = content.replace(
  "const categories = db.prepare('SELECT * FROM categories ORDER BY position ASC').all();",
  "const categories = db.prepare('SELECT * FROM categories WHERE store_id = ? ORDER BY position ASC').all(req.store_id);"
);
content = content.replace(
  "const products = db.prepare('SELECT * FROM products ORDER BY position ASC').all();",
  "const products = db.prepare('SELECT * FROM products WHERE store_id = ? ORDER BY position ASC').all(req.store_id);"
);

// Categories POST
content = content.replace(
  "INSERT INTO categories (id, name, position, is_highlighted, max_products, visible)",
  "INSERT INTO categories (id, store_id, name, position, is_highlighted, max_products, visible)"
);
content = content.replace(
  "VALUES (?, ?, ?, ?, ?, ?)",
  "VALUES (?, ?, ?, ?, ?, ?, ?)"
);
content = content.replace(
  "').run(id, name",
  "').run(id, req.store_id, name"
);

// Products POST
content = content.replace(
  "INSERT INTO products (id, category_id, name, price, image, variants, visible, position,\n        description, cost, sku, discount_percent, available, user_id, joint_store_id)",
  "INSERT INTO products (id, store_id, category_id, name, price, image, variants, visible, position,\n        description, cost, sku, discount_percent, available, user_id, joint_store_id)"
);
content = content.replace(
  "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
);
content = content.replace(
  "').run(id, category_id",
  "').run(id, req.store_id, category_id"
);

// Orders GET
content = content.replace(
  "let query = 'SELECT * FROM orders WHERE 1=1';",
  "let query = 'SELECT * FROM orders WHERE store_id = ?';\n    const params = [req.store_id];"
);
content = content.replace(
  "const params = [];",
  "// const params = []; // Ya inicializado con store_id"
);

// Orders POST
content = content.replace(
  "INSERT INTO orders (id, order_number, type, status, source, reference, total, currency,",
  "INSERT INTO orders (id, store_id, order_number, type, status, source, reference, total, currency,"
);
content = content.replace(
  "VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  "VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
);
content = content.replace(
  "').run(id, orderNumber",
  "').run(id, req.store_id, orderNumber"
);

// Order Items POST
content = content.replace(
  "INSERT INTO order_items (id, order_id, product_name, quantity, price, notes)",
  "INSERT INTO order_items (id, store_id, order_id, product_name, quantity, price, notes)"
);
content = content.replace(
  "VALUES (?, ?, ?, ?, ?, ?)",
  "VALUES (?, ?, ?, ?, ?, ?, ?)"
);
content = content.replace(
  "insertItem.run(genId(), id, item.product_name",
  "insertItem.run(genId(), req.store_id, id, item.product_name"
);

// Customers GET
content = content.replace(
  "const customers = db.prepare('SELECT * FROM customers ORDER BY created_at DESC').all();",
  "const customers = db.prepare('SELECT * FROM customers WHERE store_id = ? ORDER BY created_at DESC').all(req.store_id);"
);

// Customers UPSERT inside Order POST
content = content.replace(
  "INSERT INTO customers (id, name, phone, address, channel, orders_count, points, last_order_at)",
  "INSERT INTO customers (id, store_id, name, phone, address, channel, orders_count, points, last_order_at)"
);
content = content.replace(
  "VALUES (?, ?, ?, ?, ?, 1, ?, datetime('now'))",
  "VALUES (?, ?, ?, ?, ?, ?, 1, ?, datetime('now'))"
);
content = content.replace(
  "').run(genId(), customer_name.trim()",
  "').run(genId(), req.store_id, customer_name.trim()"
);

// Fix the UPDATE customers WHERE phone = ? -> phone = ? AND store_id = ?
content = content.replace(
  "UPDATE customers \n            SET name = ?, ",
  "UPDATE customers \n            SET name = ?, "
);
content = content.replace(
  "WHERE phone = ?\n          `).run(updatedName, updatedAddress, loyaltyPointsToAdd, customer_phone.trim());",
  "WHERE phone = ? AND store_id = ?\n          `).run(updatedName, updatedAddress, loyaltyPointsToAdd, customer_phone.trim(), req.store_id);"
);

// Find existing customer query in Order POST
content = content.replace(
  "SELECT * FROM customers WHERE phone = ?').get(customer_phone.trim());",
  "SELECT * FROM customers WHERE phone = ? AND store_id = ?').get(customer_phone.trim(), req.store_id);"
);

// Update customer address inside Order PUT
content = content.replace(
  "UPDATE customers SET address = ?, updated_at = datetime('now') WHERE phone = ?`)",
  "UPDATE customers SET address = ?, updated_at = datetime('now') WHERE phone = ? AND store_id = ?`)"
);
content = content.replace(
  ".run(updatedAddress, customer_phone.trim());",
  ".run(updatedAddress, customer_phone.trim(), req.store_id);"
);

fs.writeFileSync('server/index.js', content, 'utf8');
console.log('Endpoints modificados');
