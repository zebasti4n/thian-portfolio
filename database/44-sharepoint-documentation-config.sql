-- Migration: Add SharePoint configuration for Documentation module
-- Each client company is mapped to their folder in SharePoint

CREATE TABLE IF NOT EXISTS company_sharepoint_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id VARCHAR(255) NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    folder_id VARCHAR(255) NOT NULL,        -- SharePoint item ID of the folder
    folder_name VARCHAR(255) NOT NULL,      -- Display name of the folder
    folder_path VARCHAR(500) NOT NULL,      -- Full path like "/Documentos compartidos/..."
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(company_id)
);

-- Index for quick lookups
CREATE INDEX IF NOT EXISTS idx_company_sharepoint_company ON company_sharepoint_config(company_id);

-- Comment
COMMENT ON TABLE company_sharepoint_config IS 'Maps client companies to their SharePoint folder for the Documentation module';
