-- Migration: Add kpi_indicators column to service_components
-- Stores KPI indicator definitions linked to each service component as a JSONB array.
-- Each element: { metrica: string, clase: 'GROWTH'|'BRAND', tipo: string, impacto: string, fuente: string }

ALTER TABLE public.service_components
    ADD COLUMN IF NOT EXISTS kpi_indicators jsonb DEFAULT '[]'::jsonb;
