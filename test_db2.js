import { createClient } from '@supabase/supabase-js';
const supabase = createClient('https://phprleswlgbjdokumnhk.supabase.co', 'sb_publishable_FZ5rHm4jkMasd92MxKjwBA_asKqT8I9');
async function test() {
  const { data, error } = await supabase.from('order_payments').select('*').limit(1);
  console.log("Error:", error);
}
test();
