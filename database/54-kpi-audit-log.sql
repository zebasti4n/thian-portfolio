-- ============================================================
-- KPI Audit Log
-- Migration: 54-kpi-audit-log.sql
-- Description: Tracks every KPI configuration action for
--              transparency and accountability.
-- Dependencies: client_kpi_quarters (migration 52)
-- ============================================================

CREATE TABLE IF NOT EXISTS kpi_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quarter_id UUID NOT NULL REFERENCES client_kpi_quarters(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN (
    'quarter_created',
    'quarter_proposed',
    'agency_approved',
    'client_approved',
    'quarter_rejected',
    'targets_modified',
    'actuals_updated',
    'auto_fill_run'
  )),
  user_id UUID,
  user_email TEXT,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_audit_quarter ON kpi_audit_log(quarter_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON kpi_audit_log(created_at DESC);
