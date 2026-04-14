-- Allow NULL for service_component_id to support urgent/ad-hoc meetings
ALTER TABLE meetings ALTER COLUMN service_component_id DROP NOT NULL;
