-- ============================================================
-- Migration: 53-kpi-notifications-read-at.sql
-- Description: Add read_at support for N8N polling/ack in kpi_notifications
-- ============================================================

ALTER TABLE IF EXISTS kpi_notifications
  ADD COLUMN IF NOT EXISTS read BOOLEAN DEFAULT FALSE;

ALTER TABLE IF EXISTS kpi_notifications
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_kpi_notifications_read_at
  ON kpi_notifications(read_at);

CREATE INDEX IF NOT EXISTS idx_kpi_notifications_type_created
  ON kpi_notifications(type, created_at DESC);
