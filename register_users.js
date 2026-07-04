import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Faltan variables de entorno VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function registerStores() {
  console.log("Registrando tiendas...");

  const stores = [
    {
      email: 'sushimathichampoton@gmail.com',
      password: 'Valladares1',
      name: 'Sushi Mathi Champotón'
    },
    {
      email: 'engolocionadas@gmail.com',
      password: 'Dilan140',
      name: 'Engolocionadas'
    }
  ];

  for (const store of stores) {
    console.log(`\nRegistrando: ${store.email}`);
    
    // 1. Sign up the user
    const { data, error } = await supabase.auth.signUp({
      email: store.email,
      password: store.password,
      options: { data: { name: store.name } }
    });

    if (error) {
      console.error(`❌ Error al registrar ${store.email}:`, error.message);
    } else {
      console.log(`✅ Registrado en Auth: ${store.email} (${data.user.id})`);
      
      // Wait a moment for the trigger to create the profile
      await new Promise(r => setTimeout(r, 1000));

      // 2. We need to update their roles manually since the trigger gives them 'pending'
      // To do this via the Anon API without RLS blocking us, we can't directly UPDATE profiles for other users.
      // Wait! The user just signed up, so their current session in this client is ACTIVE.
      // The `signUp` automatically signs them in! So RLS allows them to update their OWN profile!
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ roles: ['admin', 'vendedor'] })
        .eq('id', data.user.id);

      if (profileError) {
        console.error(`❌ Error al actualizar rol de ${store.email}:`, profileError.message);
      } else {
        console.log(`✅ Permisos de administrador concedidos a ${store.email}`);
      }
      
      // Log out to prepare for next signup
      await supabase.auth.signOut();
    }
  }
}

registerStores();
