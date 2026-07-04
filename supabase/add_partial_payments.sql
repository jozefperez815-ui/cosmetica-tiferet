-- ========================================================
-- ADD PARTIAL PAYMENTS TO ORDERS
-- ========================================================
-- Añade una columna JSONB para almacenar los pagos parciales
-- de un pedido. Cada pago tendrá la forma:
-- { id, method, amount, received, change, date, status }

ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS partial_payments JSONB DEFAULT '[]'::jsonb;
