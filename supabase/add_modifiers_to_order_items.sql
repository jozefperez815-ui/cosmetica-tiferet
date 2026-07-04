-- Añadir columna de modificadores a order_items si no existe
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS modifiers JSONB DEFAULT '[]'::jsonb;
