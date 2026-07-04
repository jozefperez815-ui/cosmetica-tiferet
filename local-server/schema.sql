CREATE TABLE IF NOT EXISTS categories (
  id TEXT,
  store_id TEXT,
  name TEXT,
  position TEXT,
  is_highlighted TEXT,
  max_products TEXT,
  visible TEXT,
  created_at TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT,
  store_id TEXT,
  category_id TEXT,
  user_id TEXT,
  joint_store_id TEXT,
  name TEXT,
  description TEXT,
  price TEXT,
  cost TEXT,
  sku TEXT,
  discount_percent TEXT,
  image TEXT,
  variants TEXT,
  available TEXT,
  visible TEXT,
  position TEXT,
  created_at TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  store_id TEXT
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  store_id TEXT
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT,
  store_id TEXT,
  name TEXT,
  phone TEXT,
  address TEXT,
  orders_count TEXT,
  points TEXT,
  segment TEXT,
  status TEXT,
  last_order_at TEXT,
  channel TEXT,
  created_at TEXT,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS modifier_categories (
  id TEXT,
  store_id TEXT,
  name TEXT,
  is_required TEXT,
  selection_type TEXT,
  created_at TEXT,
  updated_at TEXT,
  min_selection TEXT,
  max_selection TEXT
);

CREATE TABLE IF NOT EXISTS modifier_items (
  id TEXT,
  category_id TEXT,
  name TEXT,
  price TEXT,
  is_visible TEXT,
  position TEXT,
  created_at TEXT,
  updated_at TEXT,
  max_qty TEXT
);

CREATE TABLE IF NOT EXISTS product_modifier_categories (
  product_id TEXT,
  category_id TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS cash_sessions (
  id TEXT,
  store_id TEXT,
  responsible TEXT,
  opening_amount TEXT,
  closing_amount TEXT,
  status TEXT,
  notes TEXT,
  opened_at TEXT,
  closed_at TEXT,
  created_at TEXT,
  updated_at TEXT,
  register_name TEXT,
  open_amount TEXT,
  opened_by TEXT,
  system_count TEXT,
  manual_count TEXT,
  difference TEXT,
  comments TEXT
);

CREATE TABLE IF NOT EXISTS financial_records (
  id TEXT PRIMARY KEY,
  store_id TEXT
);

CREATE TABLE IF NOT EXISTS inventory (
  id TEXT PRIMARY KEY,
  store_id TEXT
);

CREATE TABLE IF NOT EXISTS inventory_history (
  id TEXT PRIMARY KEY,
  store_id TEXT
);

CREATE TABLE IF NOT EXISTS joint_stores (
  id TEXT,
  name TEXT,
  slug TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS joint_store_sellers (
  id TEXT PRIMARY KEY,
  store_id TEXT
);

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  store_id TEXT
);

CREATE TABLE IF NOT EXISTS settings (
  store_id TEXT,
  key TEXT,
  value TEXT
);

CREATE TABLE IF NOT EXISTS tables (
  id TEXT PRIMARY KEY,
  store_id TEXT
);

