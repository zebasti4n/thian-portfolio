-- Migration: AI Benchmarks Cache Table
-- Description: Stores industry benchmark conversion rates (lead effective rate, close rate)
--              for automatic estimation when clients don't provide manual funnel data.
--              Cache is shared across clients of the same sector/country.
-- Created: 2026-02-17

-- Tabla de cache para benchmarks de industria (IA)
CREATE TABLE IF NOT EXISTS ai_benchmarks_cache (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sector TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'Global',
    lead_effective_rate NUMERIC(5,4) NOT NULL,  -- ej: 0.3500 = 35%
    close_rate NUMERIC(5,4) NOT NULL,           -- ej: 0.1200 = 12%
    source_summary TEXT,                         -- resumen de fuentes usadas por la IA
    generated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Un solo registro por sector+país
    CONSTRAINT uq_sector_country UNIQUE (sector, country)
);

-- Índice para búsquedas rápidas
CREATE INDEX IF NOT EXISTS idx_benchmarks_sector_country 
    ON ai_benchmarks_cache (sector, country);

-- Comentarios de documentación
COMMENT ON TABLE ai_benchmarks_cache IS 'Cache de benchmarks de industria (tasas de conversión) obtenidos via IA';
COMMENT ON COLUMN ai_benchmarks_cache.sector IS 'Nombre del sector/industria (ej: "Tecnología", "Retail")';
COMMENT ON COLUMN ai_benchmarks_cache.country IS 'País o "Global" para benchmarks globales';
COMMENT ON COLUMN ai_benchmarks_cache.lead_effective_rate IS 'Tasa de leads que responden (contact rate) - valor entre 0 y 1';
COMMENT ON COLUMN ai_benchmarks_cache.close_rate IS 'Tasa de cierre sobre leads efectivos - valor entre 0 y 1';
COMMENT ON COLUMN ai_benchmarks_cache.source_summary IS 'Resumen de fuentes y estudios utilizados por la IA';

-- Habilitar RLS (Row Level Security)
ALTER TABLE ai_benchmarks_cache ENABLE ROW LEVEL SECURITY;

-- Policy para service role (lectura/escritura desde el backend)
CREATE POLICY "Service role full access" ON ai_benchmarks_cache
    FOR ALL USING (true) WITH CHECK (true);
