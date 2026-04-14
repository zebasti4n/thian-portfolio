-- Migration: Advanced KPI System with Auxiliary Tables
-- This script evolves the basic metrics into a robust KPI management system.

-- 1. KPI Categories Table
CREATE TABLE IF NOT EXISTS public.kpi_categories (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    description text,
    color text DEFAULT '#3b82f6', -- Default blue
    icon text, -- Lucide icon name
    priority integer DEFAULT 0,
    created_at timestamp without time zone DEFAULT now(),
    CONSTRAINT kpi_categories_pkey PRIMARY KEY (id)
);

-- 2. KPI Units Table
CREATE TABLE IF NOT EXISTS public.kpi_units (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE, -- e.g., 'Porcentaje', 'Número', 'Moneda', 'Si/No'
    symbol text, -- e.g., '%', '#', '$', 'S/N'
    suffix text,
    precision integer DEFAULT 2,
    created_at timestamp without time zone DEFAULT now(),
    CONSTRAINT kpi_units_pkey PRIMARY KEY (id)
);

-- 3. KPI Definitions (Advanced)
CREATE TABLE IF NOT EXISTS public.kpi_definitions (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    category_id uuid REFERENCES public.kpi_categories(id) ON DELETE SET NULL,
    unit_id uuid REFERENCES public.kpi_units(id) ON DELETE SET NULL,
    name text NOT NULL,
    description text,
    calculation_logic text, -- Formula or description of how it is calculated
    data_source text, -- e.g., 'Google Search Console', 'Manual'
    is_automated boolean DEFAULT false,
    active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    CONSTRAINT kpi_definitions_pkey PRIMARY KEY (id),
    CONSTRAINT kpi_definitions_name_unique UNIQUE (name)
);

-- 4. Client KPI Configuration (Targets/Goals)
CREATE TABLE IF NOT EXISTS public.client_kpi_configs (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    kpi_id uuid NOT NULL REFERENCES public.kpi_definitions(id) ON DELETE CASCADE,
    target_value numeric, -- Target goal for this specific client
    frequency text DEFAULT 'monthly', -- 'daily', 'weekly', 'monthly', 'quarterly'
    is_required boolean DEFAULT true,
    notes text,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    CONSTRAINT client_kpi_configs_pkey PRIMARY KEY (id),
    CONSTRAINT client_kpi_configs_client_kpi_unique UNIQUE (client_id, kpi_id)
);

-- 5. Client KPI Records (Actual Values)
CREATE TABLE IF NOT EXISTS public.client_kpi_records (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    kpi_id uuid NOT NULL REFERENCES public.kpi_definitions(id) ON DELETE CASCADE,
    recorded_value numeric NOT NULL,
    value_text text, -- Optional text for non-numeric results
    period_date date NOT NULL, -- Date representing the period (e.g. 1st of the month)
    recorded_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
    notes text,
    created_at timestamp without time zone DEFAULT now(),
    CONSTRAINT client_kpi_records_pkey PRIMARY KEY (id)
);

-- Seed Initial Auxiliary Data
INSERT INTO public.kpi_units (name, symbol, precision) VALUES
('PORCENTAJE', '%', 2),
('NUMÉRICO', '#', 0),
('MONEDA', '$', 2),
('BINARIO (S/N)', 'S/N', 0),
('TIEMPO (MIN)', 'min', 0)
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.kpi_categories (name, color, icon) VALUES
('CONSULTORÍA', '#ef4444', 'Users'),
('CONTENIDO', '#f59e0b', 'FileText'),
('RRSS', '#ec4899', 'Instagram'),
('SEO', '#8b5cf6', 'Search'),
('ADS', '#3b82f6', 'TrendingUp'),
('MARKETING AUTOMATION', '#10b981', 'Cpu'),
('MULTI CHANNEL', '#6366f1', 'MessageSquare'),
('IA AUTOMATION', '#06b6d4', 'Zap'),
('REPORTES', '#64748b', 'BarChart'),
('DOCUMENTACIÓN', '#94a3b8', 'FileJson'),
('SERVICIOS WEB', '#14b8a6', 'Globe')
ON CONFLICT (name) DO NOTHING;

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_update_kpi_definitions ON public.kpi_definitions;
CREATE TRIGGER tr_update_kpi_definitions BEFORE UPDATE ON public.kpi_definitions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS tr_update_client_kpi_configs ON public.client_kpi_configs;
CREATE TRIGGER tr_update_client_kpi_configs BEFORE UPDATE ON public.client_kpi_configs FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
