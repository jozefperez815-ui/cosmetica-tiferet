import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function testLogin() {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: 'sushimathichampoton@gmail.com',
    password: 'Valladares1'
  });

  if (error) {
    console.error("Detalle exacto del error:", error.message, error.status, error.name);
  } else {
    console.log("Login exitoso. Token:", data.session?.access_token ? "Recibido" : "No recibido");
  }
}

testLogin();
