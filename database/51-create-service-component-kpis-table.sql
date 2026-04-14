-- Migration: Create service_component_kpis table
-- Normalized storage for KPI indicators linked to service components.
-- Column names are in English as per requirements.

CREATE TABLE IF NOT EXISTS public.service_component_kpis (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    component_id UUID NOT NULL REFERENCES public.service_components(id) ON DELETE CASCADE,
    metric TEXT NOT NULL,
    kpi_class TEXT NOT NULL, -- 'GROWTH', 'BRAND'
    data_type TEXT,
    impact TEXT,
    source TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_kpis_component_id ON public.service_component_kpis(component_id);
