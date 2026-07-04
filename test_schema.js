import { createClient } from '@supabase/supabase-js';
const supabase = createClient('https://phprleswlgbjdokumnhk.supabase.co', 'sb_publishable_FZ5rHm4jkMasd92MxKjwBA_asKqT8I9');
async function run() {
  const { data: cols } = await supabase.rpc('get_table_columns', { table_name: 'orders' });
  console.log("Cols:", cols);
  const { data: d } = await supabase.from('orders').select('*').limit(1);
  console.log("Data keys:", d && d[0] ? Object.keys(d[0]) : d);
}
run();
