-- =====================================================
-- Component Role Relationships Schema
-- =====================================================
-- This migration creates the necessary tables to manage
-- relationships between service components, user profiles,
-- and roles (both internal and external)
-- =====================================================

-- 1. Internal Profiles (Agent Roles)
-- Define the internal agent profiles that can work with components
CREATE TABLE IF NOT EXISTS public.internal_profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE, -- e.g., 'CEO', 'PLANNER', 'TRAFFICKER', 'PLATFORM SPECIALIST'
  description text,
  active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  CONSTRAINT internal_profiles_pkey PRIMARY KEY (id)
);

-- 2. External Profiles (Client Contact Types)
-- Define the external client contact profiles
CREATE TABLE IF NOT EXISTS public.external_profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE, -- e.g., 'STRATEGY CONTACT', 'OPERATIONAL CONTACT'
  description text,
  active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  CONSTRAINT external_profiles_pkey PRIMARY KEY (id)
);

-- 3. Permission Types
-- Define the types of permissions that can be assigned
CREATE TABLE IF NOT EXISTS public.permission_types (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE, -- e.g., 'VER', 'EDITAR', 'ELIMINAR', 'CREAR', 'NA'
  name text NOT NULL,
  description text,
  active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  CONSTRAINT permission_types_pkey PRIMARY KEY (id)
);

-- 4. Component Internal Assignments
-- Links service components with internal profiles and their permissions
CREATE TABLE IF NOT EXISTS public.component_internal_assignments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  component_id uuid NOT NULL,
  internal_profile_id uuid NOT NULL,
  permission_type_id uuid NOT NULL,
  active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  CONSTRAINT component_internal_assignments_pkey PRIMARY KEY (id),
  CONSTRAINT component_internal_assignments_component_fkey 
    FOREIGN KEY (component_id) REFERENCES public.service_components(id) ON DELETE CASCADE,
  CONSTRAINT component_internal_assignments_profile_fkey 
    FOREIGN KEY (internal_profile_id) REFERENCES public.internal_profiles(id) ON DELETE CASCADE,
  CONSTRAINT component_internal_assignments_permission_fkey 
    FOREIGN KEY (permission_type_id) REFERENCES public.permission_types(id),
  CONSTRAINT component_internal_assignments_unique 
    UNIQUE (component_id, internal_profile_id)
);

-- 5. Component External Assignments
-- Links service components with external client profiles and their permissions
CREATE TABLE IF NOT EXISTS public.component_external_assignments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  component_id uuid NOT NULL,
  external_profile_id uuid NOT NULL,
  permission_type_id uuid NOT NULL,
  active boolean DEFAULT true,
  created_at timestamp without time zone DEFAULT now(),
  updated_at timestamp without time zone DEFAULT now(),
  CONSTRAINT component_external_assignments_pkey PRIMARY KEY (id),
  CONSTRAINT component_external_assignments_component_fkey 
    FOREIGN KEY (component_id) REFERENCES public.service_components(id) ON DELETE CASCADE,
  CONSTRAINT component_external_assignments_profile_fkey 
    FOREIGN KEY (external_profile_id) REFERENCES public.external_profiles(id) ON DELETE CASCADE,
  CONSTRAINT component_external_assignments_permission_fkey 
    FOREIGN KEY (permission_type_id) REFERENCES public.permission_types(id),
  CONSTRAINT component_external_assignments_unique 
    UNIQUE (component_id, external_profile_id)
);

-- 6. User Internal Profile Assignments
-- Assigns internal profiles to internal users (agents)
CREATE TABLE IF NOT EXISTS public.user_internal_profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  internal_profile_id uuid NOT NULL,
  active boolean DEFAULT true,
  assigned_at timestamp without time zone DEFAULT now(),
  CONSTRAINT user_internal_profiles_pkey PRIMARY KEY (id),
  CONSTRAINT user_internal_profiles_user_fkey 
    FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE,
  CONSTRAINT user_internal_profiles_profile_fkey 
    FOREIGN KEY (internal_profile_id) REFERENCES public.internal_profiles(id) ON DELETE CASCADE,
  CONSTRAINT user_internal_profiles_unique 
    UNIQUE (user_id, internal_profile_id)
);

-- 7. Client Contact External Profile Assignments
-- Assigns external profiles to client contacts (external users)
CREATE TABLE IF NOT EXISTS public.user_external_profiles (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  client_id uuid NOT NULL,
  external_profile_id uuid NOT NULL,
  active boolean DEFAULT true,
  assigned_at timestamp without time zone DEFAULT now(),
  CONSTRAINT user_external_profiles_pkey PRIMARY KEY (id),
  CONSTRAINT user_external_profiles_user_fkey 
    FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE,
  CONSTRAINT user_external_profiles_client_fkey 
    FOREIGN KEY (client_id) REFERENCES public.clients(id) ON DELETE CASCADE,
  CONSTRAINT user_external_profiles_profile_fkey 
    FOREIGN KEY (external_profile_id) REFERENCES public.external_profiles(id) ON DELETE CASCADE,
  CONSTRAINT user_external_profiles_unique 
    UNIQUE (user_id, client_id, external_profile_id)
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_component_internal_assignments_component 
  ON public.component_internal_assignments(component_id);
CREATE INDEX IF NOT EXISTS idx_component_internal_assignments_profile 
  ON public.component_internal_assignments(internal_profile_id);

CREATE INDEX IF NOT EXISTS idx_component_external_assignments_component 
  ON public.component_external_assignments(component_id);
CREATE INDEX IF NOT EXISTS idx_component_external_assignments_profile 
  ON public.component_external_assignments(external_profile_id);

CREATE INDEX IF NOT EXISTS idx_user_internal_profiles_user 
  ON public.user_internal_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_internal_profiles_profile 
  ON public.user_internal_profiles(internal_profile_id);

CREATE INDEX IF NOT EXISTS idx_user_external_profiles_user 
  ON public.user_external_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_external_profiles_client 
  ON public.user_external_profiles(client_id);
CREATE INDEX IF NOT EXISTS idx_user_external_profiles_profile 
  ON public.user_external_profiles(external_profile_id);

-- Comments for documentation
COMMENT ON TABLE public.internal_profiles IS 'Internal agent profiles/roles (CEO, Planner, Trafficker, etc.)';
COMMENT ON TABLE public.external_profiles IS 'External client contact profiles (Strategy Contact, Operational Contact, etc.)';
COMMENT ON TABLE public.permission_types IS 'Permission types that can be assigned (VER, EDITAR, etc.)';
COMMENT ON TABLE public.component_internal_assignments IS 'Links service components with internal profiles and permissions';
COMMENT ON TABLE public.component_external_assignments IS 'Links service components with external client profiles and permissions';
COMMENT ON TABLE public.user_internal_profiles IS 'Assigns internal profiles to agent users';
COMMENT ON TABLE public.user_external_profiles IS 'Assigns external profiles to client contact users';
