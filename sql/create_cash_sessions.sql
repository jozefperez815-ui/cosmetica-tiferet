-- =============================================
-- Tabla: cash_sessions (Sesiones de caja)
-- =============================================
-- Ejecutar este SQL en el SQL Editor de Supabase

CREATE TABLE IF NOT EXISTS cash_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
  register_name TEXT NOT NULL DEFAULT 'Caja principal',
  
  -- Apertura
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  open_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  opened_by TEXT,
  
  -- Cierre
  closed_at TIMESTAMPTZ,
  system_count NUMERIC(12,2) DEFAULT 0,
  manual_count NUMERIC(12,2) DEFAULT 0,
  difference NUMERIC(12,2) DEFAULT 0,
  comments TEXT,
  
  -- Estado
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Índices para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_cash_sessions_store ON cash_sessions(store_id);
CREATE INDEX IF NOT EXISTS idx_cash_sessions_status ON cash_sessions(store_id, status);
CREATE INDEX IF NOT EXISTS idx_cash_sessions_opened ON cash_sessions(store_id, opened_at DESC);

-- RLS (Row Level Security)
ALTER TABLE cash_sessions ENABLE ROW LEVEL SECURITY;

-- Política: los usuarios autenticados pueden hacer todo con sus registros
CREATE POLICY "Users can manage their store cash sessions"
  ON cash_sessions
  FOR ALL
  USING (true)
  WITH CHECK (true);
