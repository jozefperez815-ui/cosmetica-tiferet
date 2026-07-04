-- ========================================================
-- MIGRACIÓN MULTI-TENANT SEGURO (Sin perder datos)
-- ========================================================
-- Este script convierte a tus usuarios actuales en "Tiendas" 
-- utilizando sus mismos IDs, para que no pierdas ningún 
-- producto ni pedido que ya esté guardado a su nombre.
-- ========================================================

DO $$ 
DECLARE
  v_sushi_id UUID;
  v_jozef_id UUID;
  v_engo_id UUID;
BEGIN
  -- 1. Obtener los IDs reales de los usuarios desde Auth
  SELECT id INTO v_sushi_id FROM auth.users WHERE email = 'sushimathichampoton@gmail.com' LIMIT 1;
  SELECT id INTO v_jozef_id FROM auth.users WHERE email = 'jozefperez714@gmail.com' LIMIT 1;
  SELECT id INTO v_engo_id FROM auth.users WHERE email = 'engolocionadas@gmail.com' LIMIT 1;

  -- 2. Crear Tienda Sushi Mathi
  IF v_sushi_id IS NOT NULL THEN
    -- Crear la tienda con el mismo ID del usuario para heredar todos los datos
    INSERT INTO public.joint_stores (id, name, slug) 
    VALUES (v_sushi_id, 'Sushi Mathi', 'sushi-mathi') 
    ON CONFLICT (id) DO NOTHING;
    
    -- Hacer que el usuario sea dueño de su tienda
    INSERT INTO public.joint_store_sellers (store_id, user_id) 
    VALUES (v_sushi_id, v_sushi_id) 
    ON CONFLICT (store_id, user_id) DO NOTHING;
    
    -- Crear una caja por defecto para evitar errores al iniciar sesión
    INSERT INTO public.cash_registers (id, store_id, name, is_default) 
    VALUES ('caja_def_' || v_sushi_id, v_sushi_id::text, 'Caja principal', true) 
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- 3. Crear Tienda Jozef Pruebas
  IF v_jozef_id IS NOT NULL THEN
    INSERT INTO public.joint_stores (id, name, slug) 
    VALUES (v_jozef_id, 'Pruebas Jozef', 'pruebas-jozef') 
    ON CONFLICT (id) DO NOTHING;
    
    INSERT INTO public.joint_store_sellers (store_id, user_id) 
    VALUES (v_jozef_id, v_jozef_id) 
    ON CONFLICT (store_id, user_id) DO NOTHING;
    
    INSERT INTO public.cash_registers (id, store_id, name, is_default) 
    VALUES ('caja_def_' || v_jozef_id, v_jozef_id::text, 'Caja principal', true) 
    ON CONFLICT (id) DO NOTHING;
  END IF;

  -- 4. Crear Tienda Engolocionadas
  IF v_engo_id IS NOT NULL THEN
    INSERT INTO public.joint_stores (id, name, slug) 
    VALUES (v_engo_id, 'Engolocionadas', 'engolocionadas') 
    ON CONFLICT (id) DO NOTHING;
    
    INSERT INTO public.joint_store_sellers (store_id, user_id) 
    VALUES (v_engo_id, v_engo_id) 
    ON CONFLICT (store_id, user_id) DO NOTHING;
    
    INSERT INTO public.cash_registers (id, store_id, name, is_default) 
    VALUES ('caja_def_' || v_engo_id, v_engo_id::text, 'Caja principal', true) 
    ON CONFLICT (id) DO NOTHING;
  END IF;

END $$;
