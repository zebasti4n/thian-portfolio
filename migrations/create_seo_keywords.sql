-- Migration: Create / Update client_seo_keywords table with monthly periods
-- Run this in Supabase SQL Editor

-- 1. Create table if it doesn't exist (includes period columns from the start)
CREATE TABLE IF NOT EXISTS client_seo_keywords (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
    keyword TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ai_suggested')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    notes TEXT,
    created_by UUID,
    -- Monthly period columns
    period_year INT NOT NULL DEFAULT EXTRACT(YEAR FROM (NOW() - INTERVAL '1 month'))::INT,
    period_month INT NOT NULL DEFAULT EXTRACT(MONTH FROM (NOW() - INTERVAL '1 month'))::INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Add period columns if they don't exist (for existing tables)
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'client_seo_keywords' AND column_name = 'period_year'
    ) THEN
        ALTER TABLE client_seo_keywords
            ADD COLUMN period_year INT NOT NULL DEFAULT EXTRACT(YEAR FROM (NOW() - INTERVAL '1 month'))::INT;
    END IF;
END $$;

DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'client_seo_keywords' AND column_name = 'period_month'
    ) THEN
        ALTER TABLE client_seo_keywords
            ADD COLUMN period_month INT NOT NULL DEFAULT EXTRACT(MONTH FROM (NOW() - INTERVAL '1 month'))::INT;
    END IF;
END $$;

-- 3. Index for fast lookups by client
CREATE INDEX IF NOT EXISTS idx_client_seo_keywords_client_id
    ON client_seo_keywords(client_id);

-- 4. Index for fast lookups by client + period
CREATE INDEX IF NOT EXISTS idx_client_seo_keywords_period
    ON client_seo_keywords(client_id, period_year, period_month);

-- 5. Drop old unique constraint/index if it exists (only covered client_id + keyword)
DROP INDEX IF EXISTS idx_client_seo_keywords_unique;
DO $$ BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'client_seo_keywords_client_id_keyword_key'
    ) THEN
        ALTER TABLE client_seo_keywords
            DROP CONSTRAINT client_seo_keywords_client_id_keyword_key;
    END IF;
END $$;

-- 6. New unique constraint: keyword unique per client per month
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'client_seo_keywords_unique_per_period'
    ) THEN
        ALTER TABLE client_seo_keywords
            ADD CONSTRAINT client_seo_keywords_unique_per_period
            UNIQUE (client_id, keyword, period_year, period_month);
    END IF;
END $$;

-- 7. Enable RLS
ALTER TABLE client_seo_keywords ENABLE ROW LEVEL SECURITY;

-- 8. Policy: admins can do everything
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'client_seo_keywords'
        AND policyname = 'Admins full access to seo keywords'
    ) THEN
        CREATE POLICY "Admins full access to seo keywords"
            ON client_seo_keywords
            FOR ALL
            USING (true)
            WITH CHECK (true);
    END IF;
END $$;
