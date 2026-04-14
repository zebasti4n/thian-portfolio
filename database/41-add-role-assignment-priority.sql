-- Add priority column to component_internal_assignments
ALTER TABLE component_internal_assignments
ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 0;
