
-- Migration to create the briefs table
CREATE TABLE IF NOT EXISTS briefs (
    client_id UUID PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
    company_description TEXT,
    portfolio TEXT,
    average_ticket DECIMAL(15,2),
    currency VARCHAR(10),
    purchase_recurrence TEXT,
    customer_duration TEXT,
    price_analysis TEXT,
    commercial_process TEXT,
    communication_tone TEXT,
    web_strategy JSONB DEFAULT '[]',
    social_networks JSONB DEFAULT '[]',
    has_database BOOLEAN DEFAULT false,
    database_leads TEXT,
    competitors JSONB DEFAULT '[]',
    coverage TEXT,
    coverage_place TEXT,
    gmail_account TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add index on client_id (redundant as it's the PK, but good practice)
CREATE INDEX IF NOT EXISTS idx_briefs_client_id ON briefs(client_id);
