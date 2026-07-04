import { createClient } from '@supabase/supabase-js';
const supabaseUrl = 'https://phprleswlgbjdokumnhk.supabase.co';
const supabaseKey = 'sb_publishable_FZ5rHm4jkMasd92MxKjwBA_asKqT8I9';
const supabase = createClient(supabaseUrl, supabaseKey);
async function run() {
  const { data } = await supabase.from('print_jobs').select('*').order('created_at', { ascending: false }).limit(5);
  console.log('Jobs:', data);
}
run();
