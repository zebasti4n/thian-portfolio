-- ============================================================
-- SALES CENTER MODULE – Database Migration
-- ScaleHackerLab Portal
-- Created: 2026-03-24
-- ============================================================

-- ============================================================
-- 1. PIPELINE STAGES (configurable per client)
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_crm_stages (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name         VARCHAR(100) NOT NULL,
  color        VARCHAR(20) DEFAULT '#6B7280',
  position     INTEGER NOT NULL DEFAULT 0,
  is_default   BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_stages_client ON sales_crm_stages(client_id);

-- Default stages for all existing clients (optional seed)
-- INSERT INTO ... (can be seeded via app on first access)

-- ============================================================
-- 2. LEADS
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_leads (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id        UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  stage_id         UUID REFERENCES sales_crm_stages(id) ON DELETE SET NULL,

  -- Contact info
  first_name       VARCHAR(100),
  last_name        VARCHAR(100),
  email            VARCHAR(255),
  phone            VARCHAR(50),
  country          VARCHAR(100),
  city             VARCHAR(100),
  address          TEXT,
  postal_code      VARCHAR(20),
  language         VARCHAR(50) DEFAULT 'español',

  -- Lead metadata
  source_channel   VARCHAR(50),  -- 'whatsapp' | 'messenger' | 'instagram' | 'manual'
  utm_data         JSONB DEFAULT '{}',
  score            INTEGER DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  score_reason     TEXT,
  rgpd             BOOLEAN DEFAULT FALSE,
  newsletter       BOOLEAN DEFAULT FALSE,

  -- Assignment
  assigned_agent_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ai_active        BOOLEAN DEFAULT TRUE,

  -- Status
  is_archived      BOOLEAN DEFAULT FALSE,
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_leads_client ON sales_leads(client_id);
CREATE INDEX IF NOT EXISTS idx_sales_leads_stage  ON sales_leads(stage_id);
CREATE INDEX IF NOT EXISTS idx_sales_leads_agent  ON sales_leads(assigned_agent_id);
CREATE INDEX IF NOT EXISTS idx_sales_leads_score  ON sales_leads(score DESC);

-- ============================================================
-- 3. CONVERSATIONS (one per channel+contact thread)
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_conversations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id         UUID NOT NULL REFERENCES sales_leads(id) ON DELETE CASCADE,
  client_id       UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  channel         VARCHAR(50) NOT NULL,  -- 'whatsapp' | 'messenger' | 'instagram'
  external_id     VARCHAR(255),          -- Meta conversation/thread ID
  unread_count    INTEGER DEFAULT 0,
  last_message_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_conv_lead   ON sales_conversations(lead_id);
CREATE INDEX IF NOT EXISTS idx_sales_conv_client ON sales_conversations(client_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_conv_external ON sales_conversations(channel, external_id)
  WHERE external_id IS NOT NULL;

-- ============================================================
-- 4. MESSAGES
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_messages (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES sales_conversations(id) ON DELETE CASCADE,
  sender_type     VARCHAR(20) NOT NULL,  -- 'lead' | 'agent' | 'ai' | 'system'
  sender_id       UUID,                  -- agent user id if sender_type = 'agent'
  content         TEXT NOT NULL,
  message_type    VARCHAR(20) DEFAULT 'text',  -- 'text' | 'image' | 'template'
  meta_message_id VARCHAR(255),          -- Meta's message ID (for dedup)
  read_at         TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_msg_conv ON sales_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_sales_msg_time ON sales_messages(created_at DESC);

-- ============================================================
-- 5. AI AGENT CONFIGURATION (per client)
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_ai_agents (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id             UUID NOT NULL UNIQUE REFERENCES clients(id) ON DELETE CASCADE,

  -- Business info
  business_name         VARCHAR(200),
  business_description  TEXT,
  services_products     TEXT,

  -- FAQ (stored as text: "P: ... / R: ...")
  faq_text              TEXT,

  -- Personality
  tone                  VARCHAR(100) DEFAULT 'profesional, amable y cercano',
  language              VARCHAR(50)  DEFAULT 'español',
  additional_instructions TEXT,

  -- Scoring agent config
  scoring_enabled       BOOLEAN DEFAULT TRUE,
  scoring_criteria      TEXT,  -- free text description of what signals indicate a hot lead
  scoring_threshold     INTEGER DEFAULT 70,  -- above this → recommend human agent

  -- AI model
  model                 VARCHAR(50) DEFAULT 'gpt-4o-mini',

  is_active             BOOLEAN DEFAULT TRUE,
  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 6. CHANNEL CONNECTIONS (Meta tokens per client)
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_channel_connections (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id         UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  channel           VARCHAR(50) NOT NULL,  -- 'whatsapp' | 'messenger' | 'instagram'

  -- WhatsApp specific
  waba_id           VARCHAR(255),
  phone_number_id   VARCHAR(255),
  phone_number      VARCHAR(50),

  -- Common (Messenger/Instagram)
  page_id           VARCHAR(255),
  page_name         VARCHAR(255),
  instagram_account_id VARCHAR(255),

  -- Auth
  access_token      TEXT,
  token_expires_at  TIMESTAMPTZ,

  is_connected      BOOLEAN DEFAULT FALSE,
  connected_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(client_id, channel)
);

CREATE INDEX IF NOT EXISTS idx_sales_channels_client ON sales_channel_connections(client_id);

-- ============================================================
-- 7. MESSAGE TEMPLATES
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_message_templates (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name         VARCHAR(200) NOT NULL,
  channel      VARCHAR(50) NOT NULL DEFAULT 'whatsapp',
  language     VARCHAR(50)  DEFAULT 'español',
  category     VARCHAR(100) DEFAULT 'marketing',
  header_text  TEXT,
  body_text    TEXT NOT NULL,
  footer_text  TEXT,
  buttons      JSONB DEFAULT '[]',  -- [{type: 'QUICK_REPLY', text: '...'}, ...]
  status       VARCHAR(50) DEFAULT 'draft',  -- 'draft' | 'pending' | 'approved' | 'rejected'
  meta_template_id VARCHAR(255),
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_templates_client ON sales_message_templates(client_id);

-- ============================================================
-- 8. WORKFLOWS
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_workflows (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name        VARCHAR(200) NOT NULL,
  status      VARCHAR(20) DEFAULT 'draft',  -- 'draft' | 'active' | 'inactive'
  nodes       JSONB DEFAULT '[]',  -- workflow node definitions
  edges       JSONB DEFAULT '[]',  -- connections between nodes
  executions  INTEGER DEFAULT 0,
  published_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_workflows_client ON sales_workflows(client_id);

-- Execution history
CREATE TABLE IF NOT EXISTS sales_workflow_executions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id  UUID NOT NULL REFERENCES sales_workflows(id) ON DELETE CASCADE,
  lead_id      UUID REFERENCES sales_leads(id) ON DELETE SET NULL,
  status       VARCHAR(20) DEFAULT 'running',  -- 'running' | 'completed' | 'failed'
  trigger_data JSONB DEFAULT '{}',
  result_data  JSONB DEFAULT '{}',
  error        TEXT,
  started_at   TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_workflow_exec_workflow ON sales_workflow_executions(workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_exec_lead     ON sales_workflow_executions(lead_id);

-- ============================================================
-- 9. UPDATED_AT TRIGGERS
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_sales_stages_updated_at') THEN
    CREATE TRIGGER set_sales_stages_updated_at BEFORE UPDATE ON sales_crm_stages
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_sales_leads_updated_at') THEN
    CREATE TRIGGER set_sales_leads_updated_at BEFORE UPDATE ON sales_leads
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_sales_ai_agents_updated_at') THEN
    CREATE TRIGGER set_sales_ai_agents_updated_at BEFORE UPDATE ON sales_ai_agents
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_sales_channels_updated_at') THEN
    CREATE TRIGGER set_sales_channels_updated_at BEFORE UPDATE ON sales_channel_connections
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_sales_templates_updated_at') THEN
    CREATE TRIGGER set_sales_templates_updated_at BEFORE UPDATE ON sales_message_templates
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_sales_workflows_updated_at') THEN
    CREATE TRIGGER set_sales_workflows_updated_at BEFORE UPDATE ON sales_workflows
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
END $$;
