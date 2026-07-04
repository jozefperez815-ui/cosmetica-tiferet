-- Agrega la columna is_deleted a la tabla order_items
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT false;
