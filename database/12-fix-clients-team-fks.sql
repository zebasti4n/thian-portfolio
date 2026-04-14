-- Migration: Change client team fields to reference users instead of catalog_options (FIXED VERSION)
-- This version cleans up old catalog IDs before applying the new constraints.

BEGIN;

-- 1. Drop old foreign keys (pointing to catalog_options)
ALTER TABLE public.clients DROP CONSTRAINT IF EXISTS clients_account_director_fkey;
ALTER TABLE public.clients DROP CONSTRAINT IF EXISTS clients_trafficker_fkey;
ALTER TABLE public.clients DROP CONSTRAINT IF EXISTS clients_designer_fkey;
ALTER TABLE public.clients DROP CONSTRAINT IF EXISTS clients_service_technology_fkey;
ALTER TABLE public.clients DROP CONSTRAINT IF EXISTS clients_audiovisual_fkey;

-- 2. Clean up existing data
-- Set to NULL any value that is NOT a valid user ID (likely old catalog IDs)
UPDATE public.clients SET account_director = NULL WHERE account_director IS NOT NULL AND account_director NOT IN (SELECT id FROM public.users);
UPDATE public.clients SET trafficker = NULL WHERE trafficker IS NOT NULL AND trafficker NOT IN (SELECT id FROM public.users);
UPDATE public.clients SET designer = NULL WHERE designer IS NOT NULL AND designer NOT IN (SELECT id FROM public.users);
UPDATE public.clients SET service_technology = NULL WHERE service_technology IS NOT NULL AND service_technology NOT IN (SELECT id FROM public.users);
UPDATE public.clients SET audiovisual = NULL WHERE audiovisual IS NOT NULL AND audiovisual NOT IN (SELECT id FROM public.users);

-- 3. Add new foreign keys pointing to public.users
ALTER TABLE public.clients
  ADD CONSTRAINT clients_account_director_fkey FOREIGN KEY (account_director) REFERENCES public.users(id) ON DELETE SET NULL,
  ADD CONSTRAINT clients_trafficker_fkey FOREIGN KEY (trafficker) REFERENCES public.users(id) ON DELETE SET NULL,
  ADD CONSTRAINT clients_designer_fkey FOREIGN KEY (designer) REFERENCES public.users(id) ON DELETE SET NULL,
  ADD CONSTRAINT clients_service_technology_fkey FOREIGN KEY (service_technology) REFERENCES public.users(id) ON DELETE SET NULL,
  ADD CONSTRAINT clients_audiovisual_fkey FOREIGN KEY (audiovisual) REFERENCES public.users(id) ON DELETE SET NULL;

COMMIT;
