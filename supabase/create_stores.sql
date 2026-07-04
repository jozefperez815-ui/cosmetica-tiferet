-- ========================================================
-- CREAR TIENDAS: Sushi Mathi Champotón + Engolocionadas
-- ========================================================
-- Ejecutar en el SQL Editor de Supabase DESPUÉS del security_patch.sql
-- ========================================================

-- =============================================
-- TIENDA 1: Sushi Mathi Champotón
-- Email: Sushimathichampoton@gmail.com
-- Contraseña: Valladares1
-- =============================================

-- 1a. Crear usuario en auth
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, confirmation_token
) VALUES (
  '00000000-0000-0000-0000-000000000000',
  uuid_generate_v4(),
  'authenticated',
  'authenticated',
  'sushimathichampoton@gmail.com',
  crypt('Valladares1', gen_salt('bf')),
  NOW(), NOW(), NOW(),
  '{"provider":"email","providers":["email"]}',
  '{}',
  ''
);

-- 1b. Crear identidad (requerido para login email/password)
INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
SELECT uuid_generate_v4(), id,
  jsonb_build_object('sub', id::text, 'email', email),
  'email', id::text, NOW(), NOW(), NOW()
FROM auth.users WHERE email = 'sushimathichampoton@gmail.com';

-- 1c. Agregar a allowed_users
INSERT INTO public.allowed_users (email, roles)
VALUES ('sushimathichampoton@gmail.com', '["admin","vendedor"]'::jsonb)
ON CONFLICT (email) DO NOTHING;

-- 1d. Crear perfil (si el trigger no lo hizo)
INSERT INTO public.profiles (id, email, name, roles)
SELECT id, email, 'Sushi Mathi Champotón', '["admin","vendedor"]'::jsonb
FROM auth.users WHERE email = 'sushimathichampoton@gmail.com'
ON CONFLICT (id) DO NOTHING;

-- =============================================
-- TIENDA 2: Engolocionadas
-- Email: engolocionadas@gmail.com
-- Contraseña: Dilan140
-- =============================================

-- 2a. Crear usuario en auth
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data, confirmation_token
) VALUES (
  '00000000-0000-0000-0000-000000000000',
  uuid_generate_v4(),
  'authenticated',
  'authenticated',
  'engolocionadas@gmail.com',
  crypt('Dilan140', gen_salt('bf')),
  NOW(), NOW(), NOW(),
  '{"provider":"email","providers":["email"]}',
  '{}',
  ''
);

-- 2b. Crear identidad
INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
SELECT uuid_generate_v4(), id,
  jsonb_build_object('sub', id::text, 'email', email),
  'email', id::text, NOW(), NOW(), NOW()
FROM auth.users WHERE email = 'engolocionadas@gmail.com';

-- 2c. Agregar a allowed_users
INSERT INTO public.allowed_users (email, roles)
VALUES ('engolocionadas@gmail.com', '["admin","vendedor"]'::jsonb)
ON CONFLICT (email) DO NOTHING;

-- 2d. Crear perfil
INSERT INTO public.profiles (id, email, name, roles)
SELECT id, email, 'Engolocionadas', '["admin","vendedor"]'::jsonb
FROM auth.users WHERE email = 'engolocionadas@gmail.com'
ON CONFLICT (id) DO NOTHING;

-- ========================================================
-- VERIFICACIÓN: Confirmar que ambos usuarios se crearon
-- ========================================================
-- SELECT id, email, created_at FROM auth.users
-- WHERE email IN ('sushimathichampoton@gmail.com', 'engolocionadas@gmail.com');
