import fs from 'fs';
import { createClient } from '@supabase/supabase-js';

const configPath = '/home/jozef/.config/market-tec-autoprinter/config.json';
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const supabase = createClient('https://phprleswlgbjdokumnhk.supabase.co', 'sb_publishable_FZ5rHm4jkMasd92MxKjwBA_asKqT8I9');

async function test() {
  const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
    email: config.SUPABASE_EMAIL,
    password: config.SUPABASE_PASSWORD
  });
  
  if (authErr) { console.error("Login failed:", authErr); return; }
  console.log("Logged in! UID:", authData.session.user.id);

  const { data, error } = await supabase
    .from('print_jobs')
    .select('id, store_id, status, created_at, order_number')
    .order('created_at', { ascending: false })
    .limit(5);
    
  console.log("Error:", error);
  console.log("Data:", data);
}
test();
