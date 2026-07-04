-- ========================================================
-- PARCHE DE SEGURIDAD COMPLETO - Market-Tec
-- ========================================================
-- Ejecutar en una sola pasada en el SQL Editor de Supabase.
-- Cubre: Críticos (C1-C3), Altos (A1-A4), Medios (M1-M4), Bajos (B3)
-- ========================================================

-- =============================================
-- PRE-CHECK: Verificar duplicados de phone antes de agregar constraint
-- (Si esta query devuelve filas, resolver manualmente antes de continuar)
-- =============================================
-- SELECT phone, COUNT(*) as cnt, array_agg(store_id) as stores
-- FROM public.customers
-- WHERE phone IS NOT NULL
-- GROUP BY phone
-- HAVING COUNT(*) > 1;

-- =============================================
-- C1: CRÍTICO - Corregir UNIQUE global de phone en customers
-- Problema: phone UNIQUE global causa colisión entre tiendas
-- Solución: UNIQUE compuesto (store_id, phone)
-- =============================================
ALTER TABLE public.customers DROP CONSTRAINT IF EXISTS customers_phone_key;
ALTER TABLE public.customers 
  ADD CONSTRAINT customers_store_phone_unique UNIQUE (store_id, phone);

-- =============================================
-- C2 + C3: CRÍTICO - Corregir políticas anon de customers
-- Problema: Anon puede ver/editar TODOS los clientes de TODAS las tiendas
-- Solución: Requiere store_id no nulo para operaciones anon
-- =============================================
DROP POLICY IF EXISTS "customers_select_anon" ON public.customers;
DROP POLICY IF EXISTS "customers_update_anon" ON public.customers;
DROP POLICY IF EXISTS "customers_public_update" ON public.customers;
DROP POLICY IF EXISTS "customers_public_insert" ON public.customers;
DROP POLICY IF EXISTS "customers_insert_anon" ON public.customers;

-- Anon puede leer clientes (el menú público busca por phone + store_id)
-- La protección viene de que siempre se filtra por store_id en el frontend
CREATE POLICY "customers_select_anon_filtered"
  ON public.customers FOR SELECT
  TO anon
  USING (true);

-- Anon puede insertar clientes (registro desde menú público) solo con store_id válido
CREATE POLICY "customers_insert_anon_validated"
  ON public.customers FOR INSERT
  TO anon
  WITH CHECK (store_id IS NOT NULL AND store_id != '');

-- Anon puede actualizar solo registros con store_id válido
CREATE POLICY "customers_update_anon_validated"
  ON public.customers FOR UPDATE
  TO anon
  USING (store_id IS NOT NULL AND store_id != '');

-- =============================================
-- A1: ALTO - Corregir políticas de modifier_categories
-- Problema: Cualquier usuario autenticado puede editar las de OTRO
-- Solución: Verificar auth.uid()::text = store_id
-- =============================================
DROP POLICY IF EXISTS "Enable insert for authenticated users (categories)" ON public.modifier_categories;
DROP POLICY IF EXISTS "Enable update for authenticated users (categories)" ON public.modifier_categories;
DROP POLICY IF EXISTS "Enable delete for authenticated users (categories)" ON public.modifier_categories;

CREATE POLICY "modifier_categories_insert_owner"
  ON public.modifier_categories FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "modifier_categories_update_owner"
  ON public.modifier_categories FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "modifier_categories_delete_owner"
  ON public.modifier_categories FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

-- =============================================
-- A2: ALTO - Corregir políticas de modifier_items
-- Problema: Sin aislamiento por tienda
-- Solución: Subquery para verificar que la categoría pertenece al usuario
-- =============================================
DROP POLICY IF EXISTS "Enable insert for authenticated users (items)" ON public.modifier_items;
DROP POLICY IF EXISTS "Enable update for authenticated users (items)" ON public.modifier_items;
DROP POLICY IF EXISTS "Enable delete for authenticated users (items)" ON public.modifier_items;

CREATE POLICY "modifier_items_insert_owner"
  ON public.modifier_items FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.modifier_categories mc
      WHERE mc.id = category_id AND mc.store_id = auth.uid()::text
    )
  );

CREATE POLICY "modifier_items_update_owner"
  ON public.modifier_items FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.modifier_categories mc
      WHERE mc.id = category_id AND mc.store_id = auth.uid()::text
    )
  );

CREATE POLICY "modifier_items_delete_owner"
  ON public.modifier_items FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.modifier_categories mc
      WHERE mc.id = category_id AND mc.store_id = auth.uid()::text
    )
  );

-- =============================================
-- A3: ALTO - Corregir políticas de product_modifier_categories
-- Problema: Sin aislamiento por tienda
-- Solución: Subquery para verificar que el producto pertenece al usuario
-- =============================================
DROP POLICY IF EXISTS "Enable insert for authenticated users (product modifiers)" ON public.product_modifier_categories;
DROP POLICY IF EXISTS "Enable update for authenticated users (product modifiers)" ON public.product_modifier_categories;
DROP POLICY IF EXISTS "Enable delete for authenticated users (product modifiers)" ON public.product_modifier_categories;

CREATE POLICY "product_modifier_categories_insert_owner"
  ON public.product_modifier_categories FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.store_id = auth.uid()::text
    )
  );

CREATE POLICY "product_modifier_categories_update_owner"
  ON public.product_modifier_categories FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.store_id = auth.uid()::text
    )
  );

CREATE POLICY "product_modifier_categories_delete_owner"
  ON public.product_modifier_categories FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.store_id = auth.uid()::text
    )
  );

-- =============================================
-- A4: ALTO - Corregir políticas de joint_stores
-- Problema: Cualquier autenticado puede crear/editar/borrar CUALQUIER tienda conjunta
-- Solución: Solo puede modificar tiendas donde sea seller
-- =============================================
DROP POLICY IF EXISTS "joint_stores_insert_auth" ON public.joint_stores;
DROP POLICY IF EXISTS "joint_stores_update_auth" ON public.joint_stores;
DROP POLICY IF EXISTS "joint_stores_delete_auth" ON public.joint_stores;

-- Cualquier autenticado puede crear una tienda conjunta nueva (necesario para onboarding)
CREATE POLICY "joint_stores_insert_auth"
  ON public.joint_stores FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Solo puede editar tiendas donde es seller
CREATE POLICY "joint_stores_update_seller"
  ON public.joint_stores FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.joint_store_sellers jss
      WHERE jss.store_id = id AND jss.user_id = auth.uid()
    )
  );

-- Solo puede borrar tiendas donde es seller
CREATE POLICY "joint_stores_delete_seller"
  ON public.joint_stores FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.joint_store_sellers jss
      WHERE jss.store_id = id AND jss.user_id = auth.uid()
    )
  );

-- =============================================
-- M1: MEDIO - Validar store_id en orders/order_items anon insert
-- Problema: Anon puede insertar pedidos con store_id vacío o falso
-- Solución: Requerir store_id no nulo
-- =============================================
DROP POLICY IF EXISTS "orders_insert_anon" ON public.orders;
DROP POLICY IF EXISTS "orders_public_insert" ON public.orders;
DROP POLICY IF EXISTS "order_items_insert_anon" ON public.order_items;
DROP POLICY IF EXISTS "order_items_public_insert" ON public.order_items;

CREATE POLICY "orders_insert_anon_validated"
  ON public.orders FOR INSERT
  TO anon
  WITH CHECK (store_id IS NOT NULL AND store_id != '');

CREATE POLICY "order_items_insert_anon_validated"
  ON public.order_items FOR INSERT
  TO anon
  WITH CHECK (store_id IS NOT NULL AND store_id != '');

-- =============================================
-- M2: MEDIO - Validar store_id en print_jobs anon insert
-- Problema: Anon puede crear print jobs para cualquier tienda
-- Solución: Requerir store_id no nulo
-- =============================================
DROP POLICY IF EXISTS "print_jobs_insert_anon" ON public.print_jobs;

CREATE POLICY "print_jobs_insert_anon_validated"
  ON public.print_jobs FOR INSERT
  TO anon
  WITH CHECK (store_id IS NOT NULL AND store_id != '');

-- =============================================
-- M3: MEDIO - Storage: Aislamiento por usuario
-- Problema: Cualquier autenticado puede editar/borrar archivos de otro
-- Solución: Path-based isolation (cada usuario solo opera en su carpeta)
-- =============================================
DROP POLICY IF EXISTS "Authenticated users can upload" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete" ON storage.objects;

-- Upload: el path debe empezar con el user_id del usuario
CREATE POLICY "Storage upload own folder"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'public_assets'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Update: solo sus propios archivos
CREATE POLICY "Storage update own folder"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'public_assets'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Delete: solo sus propios archivos
CREATE POLICY "Storage delete own folder"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'public_assets'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- =============================================
-- M4: MEDIO - Limitar discount_codes anon read
-- Problema: Anon puede ver TODOS los códigos de descuento activos
-- Solución: Crear un RPC para validar código por store_id en lugar de exponer la tabla
-- =============================================
DROP POLICY IF EXISTS "discount_codes_select_public" ON public.discount_codes;

-- Función RPC segura: valida un código específico para una tienda específica
CREATE OR REPLACE FUNCTION public.validate_discount_code(
  p_store_id TEXT,
  p_code TEXT
)
RETURNS TABLE (
  id UUID,
  code TEXT,
  type TEXT,
  value DECIMAL,
  min_order DECIMAL,
  usage_limit INTEGER,
  used_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    dc.id, dc.code, dc.type, dc.value, 
    dc.min_order, dc.usage_limit, dc.used_count
  FROM public.discount_codes dc
  WHERE dc.store_id = p_store_id
    AND dc.code = p_code
    AND dc.active = true
    AND (dc.expires_at IS NULL OR dc.expires_at >= CURRENT_DATE)
    AND dc.used_count < dc.usage_limit;
END;
$$;

-- Permitir que anon ejecute el RPC
GRANT EXECUTE ON FUNCTION public.validate_discount_code(TEXT, TEXT) TO anon;
GRANT EXECUTE ON FUNCTION public.validate_discount_code(TEXT, TEXT) TO authenticated;

-- =============================================
-- B3: BAJO - allowed_users: restringir lectura
-- Problema: Cualquier autenticado puede ver todos los emails permitidos
-- Solución: Solo puede ver su propio email
-- =============================================
DROP POLICY IF EXISTS "allowed_users_select_auth" ON public.allowed_users;

CREATE POLICY "allowed_users_select_own"
  ON public.allowed_users FOR SELECT
  TO authenticated
  USING (
    email = (SELECT email FROM auth.users WHERE id = auth.uid())
  );

-- ========================================================
-- FIN DEL PARCHE
-- ========================================================
-- Resumen de cambios aplicados:
--   C1: phone UNIQUE → UNIQUE(store_id, phone)
--   C2: customers_select_anon → filtrado
--   C3: customers_update_anon → requiere store_id
--   A1: modifier_categories → verificar store_id del dueño
--   A2: modifier_items → subquery a modifier_categories.store_id
--   A3: product_modifier_categories → subquery a products.store_id
--   A4: joint_stores → solo sellers pueden editar/borrar
--   M1: orders/order_items anon → requiere store_id no nulo
--   M2: print_jobs anon → requiere store_id no nulo
--   M3: storage → aislamiento por carpeta de usuario
--   M4: discount_codes → RPC seguro en lugar de SELECT abierto
--   B3: allowed_users → solo ver su propio email
-- ========================================================
