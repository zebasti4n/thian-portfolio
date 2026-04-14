-- ============================================================
-- SALES CENTER v3 – Verificables + Scoring Automático
-- ScaleHackerLab Portal
-- Created: 2026-04-01
--
-- This migration adds support for:
--   - Stage verifiables (objective actions per pipeline stage)
--   - Lead verifiable tracking (which verifiables a lead has fulfilled)
--   - Automatic pipeline advancement based on verifiable completion
--   - Cumulative scoring based on verifiable weights
-- ============================================================

-- ============================================================
-- 1. ALTER sales_crm_stages – add auto-advance settings
-- ============================================================
DO $$ BEGIN
  -- Whether this stage supports automatic advancement when verifiables are met
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_crm_stages' AND column_name = 'auto_advance') THEN
    ALTER TABLE sales_crm_stages ADD COLUMN auto_advance BOOLEAN DEFAULT TRUE;
  END IF;

  -- Mode for verifiable evaluation: 'all' = all required must be met, 'any' = at least one required
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_crm_stages' AND column_name = 'verifiables_mode') THEN
    ALTER TABLE sales_crm_stages ADD COLUMN verifiables_mode VARCHAR(10) DEFAULT 'all' CHECK (verifiables_mode IN ('all', 'any'));
  END IF;
END $$;

-- ============================================================
-- 2. STAGE VERIFIABLES (objective actions required per stage)
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_stage_verifiables (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id         UUID NOT NULL REFERENCES sales_crm_stages(id) ON DELETE CASCADE,
  client_id        UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,

  name             VARCHAR(100) NOT NULL,   -- internal key: 'contacto_logrado', 'mostro_interes'
  label            VARCHAR(255) NOT NULL,   -- display: 'Se logró contacto', 'Mostró interés'
  description      TEXT,                     -- optional explanation

  score_value      INTEGER NOT NULL DEFAULT 10,  -- points awarded when fulfilled
  is_required      BOOLEAN DEFAULT TRUE,          -- must be met for stage advancement

  -- How this verifiable can be auto-detected
  auto_detect_type VARCHAR(30) DEFAULT 'manual',
  -- Values:
  --   'manual'                – agent marks it
  --   'lead_replied'          – fulfilled when lead sends any message
  --   'lead_replied_positive' – IA classifies response as positive/interested
  --   'requested_info'        – IA detects information request
  --   'meeting_scheduled'     – meeting/call detected
  --   'proposal_sent'         – proposal sent (by agent or workflow)
  --   'custom_workflow'       – fulfilled by a workflow node

  position         INTEGER DEFAULT 0,
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stage_verifiables_stage ON sales_stage_verifiables(stage_id);
CREATE INDEX IF NOT EXISTS idx_stage_verifiables_client ON sales_stage_verifiables(client_id);

-- ============================================================
-- 3. LEAD VERIFIABLES (tracking which verifiables a lead has met)
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_lead_verifiables (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id         UUID NOT NULL REFERENCES sales_leads(id) ON DELETE CASCADE,
  verifiable_id   UUID NOT NULL REFERENCES sales_stage_verifiables(id) ON DELETE CASCADE,

  fulfilled       BOOLEAN DEFAULT FALSE,
  fulfilled_at    TIMESTAMPTZ,
  fulfilled_by    VARCHAR(20),  -- 'ai' | 'agent' | 'system' | 'workflow'

  metadata        JSONB DEFAULT '{}',  -- extra context (e.g. message that triggered it)

  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(lead_id, verifiable_id)
);

CREATE INDEX IF NOT EXISTS idx_lead_verifiables_lead ON sales_lead_verifiables(lead_id);
CREATE INDEX IF NOT EXISTS idx_lead_verifiables_verifiable ON sales_lead_verifiables(verifiable_id);
CREATE INDEX IF NOT EXISTS idx_lead_verifiables_fulfilled ON sales_lead_verifiables(fulfilled) WHERE fulfilled = TRUE;

-- ============================================================
-- 4. UPDATED_AT TRIGGERS for new tables
-- ============================================================
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_stage_verifiables_updated_at') THEN
    CREATE TRIGGER set_stage_verifiables_updated_at BEFORE UPDATE ON sales_stage_verifiables
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_lead_verifiables_updated_at') THEN
    CREATE TRIGGER set_lead_verifiables_updated_at BEFORE UPDATE ON sales_lead_verifiables
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
END $$;
