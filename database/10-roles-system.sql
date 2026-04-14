-- Migration: Roles System (Updated)
-- This migration adds the support for multiple roles per user.

-- 1. Create Roles Table
CREATE TABLE IF NOT EXISTS public.roles (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    description text,
    created_at timestamp without time zone DEFAULT now(),
    CONSTRAINT roles_pkey PRIMARY KEY (id)
);

-- 2. Create User Roles Junction Table
CREATE TABLE IF NOT EXISTS public.user_roles (
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    role_id uuid NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
    created_at timestamp without time zone DEFAULT now(),
    PRIMARY KEY (user_id, role_id)
);

-- 3. Populate Initial Roles from Excel and Catalog
INSERT INTO public.roles (name) VALUES
('CEO'),
('PLANNER'),
('TRAFFICKER'),
('PLATFORM SPECIALIST'),
('COPYWRITER'),
('ESTRATEGA'),
('DIRECTOR DE CUENTA'),
('DISEÑADOR'),
('WEB MASTER'),
('ESPECIALISTA AUDIOVISUAL'),
('CONSULTOR'),
('SOCIAL MEDIA MANAGER'),
('SEO SPECIALIST'),
('ADS SPECIALIST'),
('ESPECIALISTA EN IA')
ON CONFLICT (name) DO NOTHING;

-- 4. Assign default roles to existing admin users as a starting point
-- (This ensures the current user has some roles assigned for testing)
INSERT INTO public.user_roles (user_id, role_id)
SELECT u.id, r.id
FROM public.users u, public.roles r
WHERE u.user_type IN ('admin', 'administrador')
AND r.name IN ('CEO', 'ESTRATEGA')
ON CONFLICT DO NOTHING;
