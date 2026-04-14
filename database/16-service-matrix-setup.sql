-- Migration: Advanced Service Architecture & KPI System
-- Based on the provided spreadsheet and schema

-- 1. PROFILES & ROLES
CREATE TABLE IF NOT EXISTS internal_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS external_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permission_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE, -- 'READ', 'WRITE', 'ADMIN', 'NONE'
    name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. SERVICE COMPONENTS (Hierarchy: Function > Category > Subcategory)
CREATE TABLE IF NOT EXISTS service_components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    function_area TEXT, -- 'AGENDA', 'CONTENIDO', 'ANALÍTICA', etc.
    category TEXT,
    subcategory TEXT,
    is_single_select BOOLEAN DEFAULT false,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. ASSIGNMENTS (The Matrix)
CREATE TABLE IF NOT EXISTS component_internal_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    component_id UUID NOT NULL REFERENCES service_components(id) ON DELETE CASCADE,
    internal_profile_id UUID NOT NULL REFERENCES internal_profiles(id) ON DELETE CASCADE,
    permission_type_id UUID NOT NULL REFERENCES permission_types(id),
    UNIQUE(component_id, internal_profile_id)
);

CREATE TABLE IF NOT EXISTS component_external_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    component_id UUID NOT NULL REFERENCES service_components(id) ON DELETE CASCADE,
    external_profile_id UUID NOT NULL REFERENCES external_profiles(id) ON DELETE CASCADE,
    permission_type_id UUID NOT NULL REFERENCES permission_types(id),
    UNIQUE(component_id, external_profile_id)
);

-- 4. KPI SYSTEM
CREATE TABLE IF NOT EXISTS kpi_units (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    symbol TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kpi_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    color TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kpi_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    category_id UUID REFERENCES kpi_categories(id),
    unit_id UUID REFERENCES kpi_units(id),
    description TEXT,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. SEEDING BASE DATA (Master Lists from Images)

-- Permission Types
INSERT INTO permission_types (code, name) VALUES
('READ', 'Lectura'),
('WRITE', 'Escritura'),
('ADMIN', 'Administración'),
('NONE', 'Sin Acceso')
ON CONFLICT (code) DO NOTHING;

-- Internal Profiles
INSERT INTO internal_profiles (name) VALUES
('Director de Cuenta'),
('Trafficker'),
('Diseñador'),
('Webmaster'),
('Growth Marketing'),
('Content Creator'),
('Audiovisual'),
('Estratega'),
('Agente Support')
ON CONFLICT (name) DO NOTHING;

-- External Profiles
INSERT INTO external_profiles (name) VALUES
('Gerente'),
('Director de Mercadeo'),
('Coordinador de Mercadeo'),
('Analista'),
('Ventas'),
('Soporte Cliente')
ON CONFLICT (name) DO NOTHING;

-- KPI Units
INSERT INTO kpi_units (name, symbol) VALUES
('Número', '#'),
('Porcentaje', '%'),
('Moneda (COP)', '$'),
('Fecha', 'DD/MM')
ON CONFLICT (name) DO NOTHING;

-- KPI Categories
INSERT INTO kpi_categories (name, color) VALUES
('Estrategia', '#3B82F6'),
('Operación', '#10B981'),
('Comercial', '#F59E0B')
ON CONFLICT (name) DO NOTHING;
