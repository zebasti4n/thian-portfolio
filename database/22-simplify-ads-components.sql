-- Migration: Simplify ADS category and cleanup old components
-- Date: 2026-01-28

-- 1. Remove old detailed ADS components
DELETE FROM public.service_components 
WHERE function_area = 'ANALÍTICA' AND category = 'ADS';

-- 2. Insert new simplified ADS components
INSERT INTO public.service_components (name, subcategory, category, function_area, is_single_select, priority) VALUES
('GOOGLE ADS', 'ADS', 'ADS', 'ANALÍTICA', false, 10),
('META ADS', 'ADS', 'ADS', 'ANALÍTICA', false, 20),
('TIKTOK ADS', 'ADS', 'ADS', 'ANALÍTICA', false, 30),
('LINKED ADS', 'ADS', 'ADS', 'ANALÍTICA', false, 40),
('X ADS', 'ADS', 'ADS', 'ANALÍTICA', false, 50);

-- Note: The API and frontend have been updated to handle these without forcing uppercase.
