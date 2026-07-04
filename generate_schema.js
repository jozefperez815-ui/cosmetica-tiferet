import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const supabase = createClient('https://phprleswlgbjdokumnhk.supabase.co', 'sb_publishable_FZ5rHm4jkMasd92MxKjwBA_asKqT8I9');

const tables = [
  'categories', 'products', 'orders', 'order_items', 'customers',
  'modifier_categories', 'modifier_items', 'product_modifier_categories',
  'cash_sessions', 'financial_records', 'inventory', 'inventory_history',
  'joint_stores', 'joint_store_sellers', 'profiles', 'settings', 'tables'
];

async function run() {
  let schema = '';
  for (const table of tables) {
    const { data, error } = await supabase.from(table).select('*').limit(1);
    if (error) {
      console.error(`Error fetching ${table}:`, error.message);
      continue;
    }
    
    schema += `CREATE TABLE IF NOT EXISTS ${table} (\n`;
    if (data && data.length > 0) {
      const keys = Object.keys(data[0]);
      const columns = keys.map(k => `  ${k} TEXT`).join(',\n');
      schema += columns + '\n);\n\n';
    } else {
      // Fallback
      schema += `  id TEXT PRIMARY KEY,\n  store_id TEXT\n);\n\n`;
    }
  }
  fs.writeFileSync('local-server/schema.sql', schema);
  console.log('Schema generated!');
}

run();
