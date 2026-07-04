import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function check() {
  const { data, error } = await supabase.from('print_jobs').select('id, created_at, order_number, payload_base64').order('created_at', { ascending: false }).limit(3);
  if (error) { console.error(error); return; }
  
  data.forEach(job => {
    console.log(`Job: ${job.id} - ${job.created_at} - Order: ${job.order_number}`);
    try {
      const decoded = Buffer.from(job.payload_base64, 'base64').toString('utf-8');
      console.log(decoded.substring(0, 100).replace(/\n/g, '\\n').replace(/\r/g, '\\r'));
    } catch(e) { console.log('Decode error'); }
  });
}
check();
