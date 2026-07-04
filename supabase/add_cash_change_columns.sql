-- Añadir columnas para el manejo de efectivo en caja
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS amount_tendered NUMERIC(10, 2),
ADD COLUMN IF NOT EXISTS change NUMERIC(10, 2);
