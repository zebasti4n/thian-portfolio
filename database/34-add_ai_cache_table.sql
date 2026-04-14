-- AI Insights Cache Table
-- This table stores cached AI-generated insights per client to reduce API costs
-- Insights are regenerated weekly or on-demand

CREATE TABLE IF NOT EXISTS ai_insights_cache (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    date_range VARCHAR(50) NOT NULL, -- e.g., 'last30Days', 'last90Days'
    insights_json JSONB NOT NULL, -- The full AI response
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Unique constraint: one cache per client per date range
    UNIQUE(client_id, date_range)
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_ai_insights_cache_lookup 
ON ai_insights_cache(client_id, date_range, generated_at);

-- Comment for documentation
COMMENT ON TABLE ai_insights_cache IS 'Caches AI-generated marketing insights per client to minimize API costs. Regenerated weekly.';
