-- ============================================================
-- KPI Daily Snapshots
-- Migration: 53-kpi-daily-snapshots.sql
-- Description: Stores daily cumulative values per metric,
--              enabling per-metric charts with day-by-day progress.
-- Dependencies: client_kpi_monthly_metrics (migration 52)
-- ============================================================

CREATE TABLE IF NOT EXISTS kpi_metric_daily_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_id UUID NOT NULL REFERENCES client_kpi_monthly_metrics(id) ON DELETE CASCADE,
  snapshot_date DATE NOT NULL,
  value NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(metric_id, snapshot_date)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_kpi_daily_metric ON kpi_metric_daily_snapshots(metric_id);
CREATE INDEX IF NOT EXISTS idx_kpi_daily_date ON kpi_metric_daily_snapshots(snapshot_date);
CREATE INDEX IF NOT EXISTS idx_kpi_daily_metric_date ON kpi_metric_daily_snapshots(metric_id, snapshot_date);
