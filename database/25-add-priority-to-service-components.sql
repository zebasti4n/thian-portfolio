-- Migration: Add priority to service_components if missing
-- Date: 2026-01-28

ALTER TABLE public.service_components 
ADD COLUMN IF NOT EXISTS priority integer DEFAULT 0;
