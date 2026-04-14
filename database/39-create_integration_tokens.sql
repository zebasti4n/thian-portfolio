-- Create table for storing OAuth tokens
CREATE TABLE IF NOT EXISTS integration_tokens (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    company_id TEXT REFERENCES companies(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('google', 'meta')),
    access_token TEXT NOT NULL,
    refresh_token TEXT,
    expires_at BIGINT,
    scope TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(company_id, provider)
);

-- RLS Policies
ALTER TABLE integration_tokens ENABLE ROW LEVEL SECURITY;

-- Allow admins to view/edit tokens for their company (or all if super admin)
-- For now, simple policy based on authenticated user being able to access via API
-- The API uses Service Role (supabaseAdmin) mostly, but for client-side access:

CREATE POLICY "Admins can view their company tokens" ON integration_tokens
    FOR SELECT
    USING (
        auth.uid() IN (
            SELECT id FROM users WHERE company_id = integration_tokens.company_id AND user_type = 'administrador'
        )
    );

-- Index for faster lookups
CREATE INDEX idx_integration_tokens_company ON integration_tokens(company_id);
