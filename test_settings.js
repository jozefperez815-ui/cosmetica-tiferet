import { createClient } from '@supabase/supabase-js';
const supabaseUrl = 'https://phprleswlgbjdokumnhk.supabase.co';
const supabaseKey = 'sb_publishable_FZ5rHm4jkMasd92MxKjwBA_asKqT8I9';
const supabase = createClient(supabaseUrl, supabaseKey);
async function run() {
  const { data } = await supabase.from('settings').select('*').like('key', 'autoprint%');
  console.log('Settings:', data);
}
run();
