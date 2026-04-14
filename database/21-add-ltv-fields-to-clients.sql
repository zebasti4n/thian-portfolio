-- Migration: Add extra business fields to clients and priority to service_components
-- Date: 2026-01-28

-- 1. Add fields to clients table
ALTER TABLE clients 
ADD COLUMN IF NOT EXISTS average_ticket NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS purchase_recurrence NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS customer_lifetime_years NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS ltv NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS billing_phone TEXT,
ADD COLUMN IF NOT EXISTS reason_social TEXT,
ADD COLUMN IF NOT EXISTS monthly_ads_budget NUMERIC DEFAULT 0;

COMMENT ON COLUMN clients.average_ticket IS 'Ticket promedio de compra del cliente';
COMMENT ON COLUMN clients.purchase_recurrence IS 'Recurrencia de compra en un año';
COMMENT ON COLUMN clients.customer_lifetime_years IS 'Duración promedio en años como cliente';
COMMENT ON COLUMN clients.ltv IS 'Lifetime Value (average_ticket * purchase_recurrence * customer_lifetime_years)';
COMMENT ON COLUMN clients.monthly_ads_budget IS 'Presupuesto mensual destinado a pauta digital (ADS)';

-- 2. Add Priority field to service_components for custom sorting
ALTER TABLE public.service_components 
ADD COLUMN IF NOT EXISTS priority integer DEFAULT 0;

COMMENT ON COLUMN public.service_components.priority IS 'Orden de prioridad para visualización (0 es menor prioridad, números bajos aparecen primero)';
