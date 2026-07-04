import { createClient } from '@supabase/supabase-js';
const supabase = createClient('https://phprleswlgbjdokumnhk.supabase.co', 'sb_publishable_FZ5rHm4jkMasd92MxKjwBA_asKqT8I9');
async function run() {
  const { data, error } = await supabase.from('orders').select('*').limit(1);
  if (data && data.length > 0) {
    console.log(Object.keys(data[0]));
  } else if (data) {
    console.log("No orders but success", data);
  } else {
    console.log("Error", error);
  }
}
run();
