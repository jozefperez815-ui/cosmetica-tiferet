-- Agrega columna max_qty a modifier_items
ALTER TABLE public.modifier_items 
ADD COLUMN IF NOT EXISTS max_qty INTEGER DEFAULT 1;
