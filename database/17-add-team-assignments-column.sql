-- Migration: Add dynamic team assignments storage
-- This allows storing multiple roles independently without collision.

ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS team_assignments JSONB DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.clients.team_assignments IS 'Stores dynamic role-to-user mappings { "roleId": "userId" }';
