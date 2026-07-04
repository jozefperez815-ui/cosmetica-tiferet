import { createClient } from '@supabase/supabase-js';
const supabaseUrl = 'https://phprleswlgbjdokumnhk.supabase.co';
const supabaseKey = 'sb_publishable_FZ5rHm4jkMasd92MxKjwBA_asKqT8I9';
const supabase = createClient(supabaseUrl, supabaseKey);
async function run() {
  const { data, error } = await supabase.from('settings').upsert(
    { store_id: 'ecf9ec19-d831-4548-8e53-7f001bf91176', key: 'autoprint_test', value: '123' },
    { onConflict: 'store_id,key' }
  );
  console.log('Error:', error);
}
run();
