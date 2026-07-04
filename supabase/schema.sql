-- ========================================================
-- SUPABASE SCHEMA - Market-Tec
-- ========================================================
-- Este script crea todas las tablas necesarias para Supabase.
-- Puedes copiar y pegar esto en el SQL Editor de Supabase.

-- Habilitar extensión para generar UUIDs
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- USUARIOS PERMITIDOS (allowed_users)
-- =============================================
CREATE TABLE IF NOT EXISTS public.allowed_users (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  roles JSONB NOT NULL DEFAULT '["vendedor"]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Nota: La tabla public.users no es estrictamente necesaria porque usaremos auth.users de Supabase
-- Sin embargo, es buena práctica tener un perfil de usuario asociado a auth.users.id
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  phone TEXT,
  roles JSONB NOT NULL DEFAULT '["vendedor"]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================
-- TIENDAS CONJUNTAS (Marketplace)
-- =============================================
CREATE TABLE IF NOT EXISTS public.joint_stores (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.joint_store_sellers (
  store_id UUID NOT NULL REFERENCES public.joint_stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  checkout_fields JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (store_id, user_id)
);

-- =============================================
-- CONFIGURACIÓN (settings)
-- =============================================
CREATE TABLE IF NOT EXISTS public.settings (
  store_id TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT,
  PRIMARY KEY (store_id, key)
);

-- =============================================
-- CATEGORÍAS
-- =============================================
CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  is_highlighted BOOLEAN NOT NULL DEFAULT FALSE,
  max_products INTEGER,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================
-- PRODUCTOS
-- =============================================
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  category_id TEXT NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  joint_store_id UUID REFERENCES public.joint_stores(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0,
  cost DECIMAL(10, 2),
  sku TEXT,
  discount_percent DECIMAL(5, 2) DEFAULT 0,
  image TEXT,
  variants JSONB,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================
-- CLIENTES
-- =============================================
CREATE TABLE IF NOT EXISTS public.customers (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  name TEXT NOT NULL,
  phone TEXT UNIQUE,
  address TEXT,
  orders_count INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0,
  segment TEXT NOT NULL DEFAULT 'Sin pedidos',
  status TEXT NOT NULL DEFAULT 'Activo',
  last_order_at TIMESTAMPTZ,
  channel TEXT NOT NULL DEFAULT 'Menú Digital',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================
-- PEDIDOS (orders)
-- =============================================
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  order_number INTEGER NOT NULL,
  type TEXT NOT NULL DEFAULT 'mostrador',
  status TEXT NOT NULL DEFAULT 'pending',
  source TEXT NOT NULL DEFAULT 'pdv',
  reference TEXT,
  total DECIMAL(10, 2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'MXN',
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  payment_method TEXT,
  payment_amount DECIMAL(10, 2) DEFAULT 0,
  table_id TEXT REFERENCES public.tables(id) ON DELETE SET NULL,
  customer_id TEXT REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT,
  customer_phone TEXT,
  customer_address TEXT,
  customer_address_street TEXT,
  customer_address_ext_num TEXT,
  customer_address_int_num TEXT,
  customer_address_colonia TEXT,
  customer_address_city TEXT,
  customer_address_state TEXT,
  customer_address_zip TEXT,
  customer_address_notes TEXT,
  customer_address_landmarks TEXT,
  customer_address_lat DECIMAL(10, 8),
  customer_address_lng DECIMAL(11, 8),
  delivery_person TEXT,
  delivery_fee DECIMAL(10, 2) DEFAULT 0,
  discount DECIMAL(10, 2) DEFAULT 0,
  notes TEXT,
  timer_minutes INTEGER DEFAULT 30,
  scheduled_at TIMESTAMPTZ,
  seller_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================
-- ITEMS DEL PEDIDO (order_items)
-- =============================================
CREATE TABLE IF NOT EXISTS public.order_items (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================
-- SALAS Y MESAS
-- =============================================
CREATE TABLE IF NOT EXISTS public.rooms (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tables (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  room_id TEXT NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'available',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================
-- FINANZAS
-- =============================================
CREATE TABLE IF NOT EXISTS public.financial_records (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  type TEXT NOT NULL DEFAULT 'income',
  concept TEXT NOT NULL,
  amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
  category TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cash_registers (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  name TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  assigned_rooms JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cash_sessions (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  register_id TEXT REFERENCES public.cash_registers(id) ON DELETE SET NULL,
  responsible TEXT NOT NULL DEFAULT 'Admin',
  opening_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
  closing_amount DECIMAL(10, 2),
  status TEXT NOT NULL DEFAULT 'open',
  notes TEXT,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================
-- INVENTARIO
-- =============================================
CREATE TABLE IF NOT EXISTS public.inventory (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  current_stock DECIMAL(10, 2) NOT NULL DEFAULT 0,
  min_stock DECIMAL(10, 2) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'unidades',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.inventory_history (
  id TEXT PRIMARY KEY,
  store_id TEXT,
  inventory_id TEXT NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
  adjustment DECIMAL(10, 2) NOT NULL DEFAULT 0,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================
-- POLÍTICAS RLS BÁSICAS (Comentadas por defecto)
-- =============================================
/*
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;

-- Permitir todo el acceso para pruebas. Ajustar según requerimientos de seguridad
CREATE POLICY "Permitir todo a todos" ON public.categories FOR ALL USING (true);
CREATE POLICY "Permitir todo a todos" ON public.products FOR ALL USING (true);
CREATE POLICY "Permitir todo a todos" ON public.orders FOR ALL USING (true);
CREATE POLICY "Permitir todo a todos" ON public.customers FOR ALL USING (true);
*/

-- =============================================
-- TRABAJOS DE IMPRESIÓN (print_jobs)
-- =============================================
CREATE TABLE IF NOT EXISTS public.print_jobs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  store_id TEXT NOT NULL,
  printer_name TEXT,
  order_number TEXT,
  payload_base64 TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  printed_at TIMESTAMPTZ
);

-- Habilitar Realtime para print_jobs (de forma idempotente)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'print_jobs'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.print_jobs';
  END IF;
END $$;

-- =============================================
-- DISPARADOR: AUTO-CREAR PERFIL EN REGISTRO
-- =============================================
-- Crea automáticamente el registro en public.profiles al registrarse
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
  is_first boolean;
  assigned_roles jsonb;
BEGIN
  -- Verificar si es el primer usuario en la base de datos
  SELECT NOT EXISTS (SELECT 1 FROM public.profiles) INTO is_first;

  IF is_first THEN
    -- El primero obtiene todos los poderes para evitar bloqueos
    assigned_roles := '["admin", "licencia_completa"]'::jsonb;
  ELSE
    -- El resto entra en estado pendiente
    assigned_roles := '["pending"]'::jsonb;
  END IF;

  INSERT INTO public.profiles (id, email, name, roles)
  VALUES (
    new.id,
    new.email,
    new.raw_user_meta_data->>'name',
    assigned_roles
  );
  
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
