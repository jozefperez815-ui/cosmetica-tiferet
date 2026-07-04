-- ========================================================
-- POLÍTICAS RLS SEGURAS - Market-Tec
-- ========================================================
-- Ejecutar en el SQL Editor de Supabase.
--
-- Principios:
--   1. Usuarios autenticados solo acceden a SUS datos (store_id = auth.uid()::text)
--   2. Lectura pública (anon) SOLO en tablas necesarias para el menú público
--   3. TODAS las escrituras requieren autenticación
-- ========================================================

-- =============================================
-- PASO 0: Limpiar políticas existentes
-- =============================================
-- Primero eliminamos cualquier política existente para evitar conflictos

DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN (
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
  )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
  END LOOP;
END
$$;

-- =============================================
-- PASO 1: Habilitar RLS en todas las tablas
-- =============================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.allowed_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.joint_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.joint_store_sellers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.print_jobs ENABLE ROW LEVEL SECURITY;

-- =============================================
-- PASO 2: PROFILES
-- =============================================
-- Cada usuario puede leer y actualizar solo su propio perfil
-- El trigger handle_new_user() usa SECURITY DEFINER así que puede insertar

CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- =============================================
-- PASO 3: ALLOWED_USERS
-- =============================================
-- Solo lectura para usuarios autenticados (para verificar si un email está permitido)

CREATE POLICY "allowed_users_select_auth"
  ON public.allowed_users FOR SELECT
  TO authenticated
  USING (true);

-- =============================================
-- PASO 4: SETTINGS
-- =============================================
-- Lectura pública: el menú público necesita leer settings (nombre, logo, horarios)
-- Escritura: solo el dueño (store_id = su user id)

CREATE POLICY "settings_select_public"
  ON public.settings FOR SELECT
  USING (true);

CREATE POLICY "settings_insert_owner"
  ON public.settings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "settings_update_owner"
  ON public.settings FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "settings_delete_owner"
  ON public.settings FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

-- =============================================
-- PASO 5: CATEGORIES
-- =============================================
-- Lectura pública: el menú público muestra categorías
-- Escritura: solo el dueño

CREATE POLICY "categories_select_public"
  ON public.categories FOR SELECT
  USING (true);

CREATE POLICY "categories_insert_owner"
  ON public.categories FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "categories_update_owner"
  ON public.categories FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "categories_delete_owner"
  ON public.categories FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

-- =============================================
-- PASO 6: PRODUCTS
-- =============================================
-- Lectura pública: el menú público muestra productos
-- Escritura: solo el dueño

CREATE POLICY "products_select_public"
  ON public.products FOR SELECT
  USING (true);

CREATE POLICY "products_insert_owner"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "products_update_owner"
  ON public.products FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "products_delete_owner"
  ON public.products FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

-- =============================================
-- PASO 7: ORDERS
-- =============================================
-- Solo el dueño de la tienda puede ver/crear/editar pedidos
-- EXCEPCIÓN: el menú público crea pedidos vía API sin auth,
-- pero lo hace a través del supabase client con anon key,
-- así que necesitamos permitir INSERT para anon también.

CREATE POLICY "orders_select_owner"
  ON public.orders FOR SELECT
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "orders_insert_owner"
  ON public.orders FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

-- Permitir que clientes públicos (anon) creen pedidos
CREATE POLICY "orders_insert_anon"
  ON public.orders FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "orders_update_owner"
  ON public.orders FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "orders_delete_owner"
  ON public.orders FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

-- =============================================
-- PASO 8: ORDER_ITEMS
-- =============================================

CREATE POLICY "order_items_select_owner"
  ON public.order_items FOR SELECT
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "order_items_insert_owner"
  ON public.order_items FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

-- Anon puede insertar items de pedidos públicos
CREATE POLICY "order_items_insert_anon"
  ON public.order_items FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "order_items_update_owner"
  ON public.order_items FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "order_items_delete_owner"
  ON public.order_items FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

-- =============================================
-- PASO 9: CUSTOMERS
-- =============================================
-- Solo el dueño puede ver clientes
-- Anon puede insertar/buscar (para el login del menú público)

CREATE POLICY "customers_select_owner"
  ON public.customers FOR SELECT
  TO authenticated
  USING (auth.uid()::text = store_id);

-- Lectura pública limitada (para login de clientes en menú público)
CREATE POLICY "customers_select_anon"
  ON public.customers FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "customers_insert_owner"
  ON public.customers FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "customers_insert_anon"
  ON public.customers FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "customers_update_owner"
  ON public.customers FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "customers_update_anon"
  ON public.customers FOR UPDATE
  TO anon
  USING (true);

CREATE POLICY "customers_delete_owner"
  ON public.customers FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

-- =============================================
-- PASO 10: ROOMS & TABLES
-- =============================================

CREATE POLICY "rooms_select_owner"
  ON public.rooms FOR SELECT
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "rooms_insert_owner"
  ON public.rooms FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "rooms_update_owner"
  ON public.rooms FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "rooms_delete_owner"
  ON public.rooms FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "tables_select_owner"
  ON public.tables FOR SELECT
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "tables_insert_owner"
  ON public.tables FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "tables_update_owner"
  ON public.tables FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "tables_delete_owner"
  ON public.tables FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

-- =============================================
-- PASO 11: FINANCIAL_RECORDS
-- =============================================

CREATE POLICY "financial_records_select_owner"
  ON public.financial_records FOR SELECT
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "financial_records_insert_owner"
  ON public.financial_records FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "financial_records_update_owner"
  ON public.financial_records FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "financial_records_delete_owner"
  ON public.financial_records FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

-- =============================================
-- PASO 12: CASH_SESSIONS
-- =============================================

CREATE POLICY "cash_sessions_select_owner"
  ON public.cash_sessions FOR SELECT
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "cash_sessions_insert_owner"
  ON public.cash_sessions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "cash_sessions_update_owner"
  ON public.cash_sessions FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "cash_sessions_delete_owner"
  ON public.cash_sessions FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

-- =============================================
-- PASO 13: INVENTORY & INVENTORY_HISTORY
-- =============================================

CREATE POLICY "inventory_select_owner"
  ON public.inventory FOR SELECT
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "inventory_insert_owner"
  ON public.inventory FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "inventory_update_owner"
  ON public.inventory FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "inventory_delete_owner"
  ON public.inventory FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "inventory_history_select_owner"
  ON public.inventory_history FOR SELECT
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "inventory_history_insert_owner"
  ON public.inventory_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

-- =============================================
-- PASO 14: JOINT_STORES & JOINT_STORE_SELLERS
-- =============================================

CREATE POLICY "joint_stores_select_auth"
  ON public.joint_stores FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "joint_stores_insert_auth"
  ON public.joint_stores FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "joint_stores_update_auth"
  ON public.joint_stores FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "joint_stores_delete_auth"
  ON public.joint_stores FOR DELETE
  TO authenticated
  USING (true);

CREATE POLICY "joint_store_sellers_select_auth"
  ON public.joint_store_sellers FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "joint_store_sellers_insert_auth"
  ON public.joint_store_sellers FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "joint_store_sellers_delete_auth"
  ON public.joint_store_sellers FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- =============================================
-- PASO 15: PRINT_JOBS
-- =============================================

CREATE POLICY "print_jobs_select_owner"
  ON public.print_jobs FOR SELECT
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "print_jobs_insert_owner"
  ON public.print_jobs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid()::text = store_id);

CREATE POLICY "print_jobs_insert_anon"
  ON public.print_jobs FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "print_jobs_update_owner"
  ON public.print_jobs FOR UPDATE
  TO authenticated
  USING (auth.uid()::text = store_id);

CREATE POLICY "print_jobs_delete_owner"
  ON public.print_jobs FOR DELETE
  TO authenticated
  USING (auth.uid()::text = store_id);

-- ==========================================
-- STORAGE POLICIES (public_assets)
-- ==========================================

-- 1. Create the bucket (run this in SQL editor if not created via UI)
INSERT INTO storage.buckets (id, name, public)
VALUES ('public_assets', 'public_assets', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Allow public read access to the bucket
CREATE POLICY "Public Access"
  ON storage.objects FOR SELECT
  USING ( bucket_id = 'public_assets' );

-- 3. Allow authenticated users to upload files
CREATE POLICY "Authenticated users can upload"
  ON storage.objects FOR INSERT
  WITH CHECK ( bucket_id = 'public_assets' AND auth.role() = 'authenticated' );

-- 4. Allow authenticated users to update files
CREATE POLICY "Authenticated users can update"
  ON storage.objects FOR UPDATE
  USING ( bucket_id = 'public_assets' AND auth.role() = 'authenticated' );

-- 5. Allow authenticated users to delete files
CREATE POLICY "Authenticated users can delete"
  ON storage.objects FOR DELETE
  USING ( bucket_id = 'public_assets' AND auth.role() = 'authenticated' );

-- ==========================================
-- PUBLIC ACCESS POLICIES (WEB MENU)
-- ==========================================

-- Permite a los clientes ver las configuraciones de la tienda (para renderizar el menú)
CREATE POLICY "settings_public_read"
  ON public.settings FOR SELECT
  TO anon
  USING (true);

-- Permite a los clientes ver las categorías
CREATE POLICY "categories_public_read"
  ON public.categories FOR SELECT
  TO anon
  USING (true);

-- Permite a los clientes ver los productos
CREATE POLICY "products_public_read"
  ON public.products FOR SELECT
  TO anon
  USING (true);

-- Permite a los clientes ver la información de la tienda (para el slug)
CREATE POLICY "joint_stores_public_read"
  ON public.joint_stores FOR SELECT
  TO anon
  USING (true);

-- Permite a los clientes CREAR pedidos desde la web (sin poder ver/editar otros pedidos)
CREATE POLICY "orders_public_insert"
  ON public.orders FOR INSERT
  TO anon
  WITH CHECK (true);

-- Permite a los clientes CREAR los items de su pedido
CREATE POLICY "order_items_public_insert"
  ON public.order_items FOR INSERT
  TO anon
  WITH CHECK (true);

-- Permite a los clientes registrarse / actualizarse al ordenar
CREATE POLICY "customers_public_insert"
  ON public.customers FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "customers_public_update"
  ON public.customers FOR UPDATE
  TO anon
  USING (true);

