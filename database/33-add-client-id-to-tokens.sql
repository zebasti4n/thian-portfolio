-- Add client_id column to integration_tokens
ALTER TABLE public.integration_tokens 
ADD COLUMN client_id uuid REFERENCES public.clients(id);

-- Make company_id nullable if it's not already (it seems to be nullable based on dump, but let's ensure)
ALTER TABLE public.integration_tokens 
ALTER COLUMN company_id DROP NOT NULL;

-- Create constraint to ensure either company_id or client_id is present
ALTER TABLE public.integration_tokens
ADD CONSTRAINT integration_tokens_owner_check 
CHECK (company_id IS NOT NULL OR client_id IS NOT NULL);

-- Update the unique constraint/index to include client_id
-- We probably need a unique index on (provider, client_id) where client_id is not null
CREATE UNIQUE INDEX integration_tokens_client_provider_idx 
ON public.integration_tokens (client_id, provider) 
WHERE client_id IS NOT NULL;

-- And keep the existing one for company_id?
-- The existing one is likely on (company_id, provider).
-- The dump says: CONSTRAINT integration_tokens_pkey PRIMARY KEY (id)
-- But my code used: onConflict: 'company_id, provider' for upsert, implying there's a unique constraint there.

-- Let's check existing indexes if possible, but adding a new one is safe.
