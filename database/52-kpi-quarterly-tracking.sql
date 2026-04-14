-- ============================================================
-- KPI Quarterly Tracking System
-- Migration: 52-kpi-quarterly-tracking.sql
-- Description: Creates tables for quarterly KPI management,
--              monthly metrics tracking, and approval notifications.
-- Dependencies: clients, service_component_kpis (migration 51)
-- ============================================================

-- 1. Trimestres KPI con estado de aprobación
CREATE TABLE IF NOT EXISTS client_kpi_quarters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  quarter INTEGER NOT NULL,              -- 1=Q1, 2=Q2, 3=Q3, 4=Q4
  status TEXT DEFAULT 'draft',           -- draft, proposed, approved, rejected
  proposed_by UUID,                       -- admin user id que propuso
  approved_by_client BOOLEAN DEFAULT FALSE,
  approved_by_agency BOOLEAN DEFAULT FALSE,
  approved_client_at TIMESTAMPTZ,
  approved_agency_at TIMESTAMPTZ,
  rejection_comment TEXT,                -- comentario si el cliente rechaza
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(client_id, year, quarter)
);

-- 2. Métricas mensuales de KPI (config + valor real)
CREATE TABLE IF NOT EXISTS client_kpi_monthly_metrics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quarter_id UUID NOT NULL REFERENCES client_kpi_quarters(id) ON DELETE CASCADE,
  component_kpi_id UUID NOT NULL REFERENCES service_component_kpis(id) ON DELETE CASCADE,
  month INTEGER NOT NULL,                -- 1-12
  coeficient NUMERIC DEFAULT 0,          -- Peso/coeficiente (0.20 = 20%)
  target_value NUMERIC,                  -- Meta
  actual_value NUMERIC,                  -- Real (null = sin registrar aún)
  is_automated BOOLEAN DEFAULT FALSE,
  automation_source TEXT,                -- 'ga4','gsc','google_ads','meta_ads','meta_social'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(quarter_id, component_kpi_id, month)
);

-- 3. Notificaciones KPI (propuestas, aprobaciones, rechazos)
CREATE TABLE IF NOT EXISTS kpi_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quarter_id UUID REFERENCES client_kpi_quarters(id) ON DELETE CASCADE,
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  type TEXT NOT NULL,                    -- 'proposal','approval','rejection','change_request'
  sent_to TEXT NOT NULL,                 -- email destino
  sent_by UUID,                          -- user id que envió
  message TEXT,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_kpi_quarters_client ON client_kpi_quarters(client_id);
CREATE INDEX IF NOT EXISTS idx_kpi_quarters_year ON client_kpi_quarters(year, quarter);
CREATE INDEX IF NOT EXISTS idx_kpi_monthly_quarter ON client_kpi_monthly_metrics(quarter_id);
CREATE INDEX IF NOT EXISTS idx_kpi_monthly_month ON client_kpi_monthly_metrics(month);
CREATE INDEX IF NOT EXISTS idx_kpi_notifications_quarter ON kpi_notifications(quarter_id);
CREATE INDEX IF NOT EXISTS idx_kpi_notifications_client ON kpi_notifications(client_id);

-- Trigger for updated_at on client_kpi_quarters
CREATE OR REPLACE FUNCTION update_kpi_quarters_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_kpi_quarters_updated_at ON client_kpi_quarters;
CREATE TRIGGER trg_kpi_quarters_updated_at
  BEFORE UPDATE ON client_kpi_quarters
  FOR EACH ROW EXECUTE FUNCTION update_kpi_quarters_updated_at();

-- Trigger for updated_at on client_kpi_monthly_metrics
CREATE OR REPLACE FUNCTION update_kpi_monthly_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_kpi_monthly_updated_at ON client_kpi_monthly_metrics;
CREATE TRIGGER trg_kpi_monthly_updated_at
  BEFORE UPDATE ON client_kpi_monthly_metrics
  FOR EACH ROW EXECUTE FUNCTION update_kpi_monthly_updated_at();
