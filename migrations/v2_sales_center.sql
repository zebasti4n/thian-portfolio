-- ============================================================
-- SALES CENTER v2 – Incremental Migration
-- ScaleHackerLab Portal
-- Created: 2026-03-30
-- 
-- This migration adds support for:
--   - Multiple pipelines
--   - Lead outcome (won/lost)
--   - Tags system
--   - Custom fields
--   - Tasks/reminders
--   - Activity log (timeline)
--   - Lost reasons
--   - Independent CRM agents
-- ============================================================

-- ============================================================
-- 1. PIPELINES (support multiple funnels per client)
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_pipelines (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name         VARCHAR(200) NOT NULL,
  description  TEXT,
  is_default   BOOLEAN DEFAULT FALSE,
  is_active    BOOLEAN DEFAULT TRUE,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_pipelines_client ON sales_pipelines(client_id);

-- ============================================================
-- 2. ALTER sales_crm_stages – add pipeline support
-- ============================================================
DO $$ BEGIN
  -- Add pipeline_id column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_crm_stages' AND column_name = 'pipeline_id') THEN
    ALTER TABLE sales_crm_stages ADD COLUMN pipeline_id UUID REFERENCES sales_pipelines(id) ON DELETE CASCADE;
  END IF;

  -- Add is_closed flag (stages that trigger the close modal)
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_crm_stages' AND column_name = 'is_closed') THEN
    ALTER TABLE sales_crm_stages ADD COLUMN is_closed BOOLEAN DEFAULT FALSE;
  END IF;
END $$;

-- ============================================================
-- 3. LOST REASONS (configurable per client)
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_lost_reasons (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name        VARCHAR(200) NOT NULL,
  position    INTEGER DEFAULT 0,
  is_active   BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_lost_reasons_client ON sales_lost_reasons(client_id);

-- ============================================================
-- 4. ALTER sales_leads – add new fields
-- ============================================================
DO $$ BEGIN
  -- Company name
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'company_name') THEN
    ALTER TABLE sales_leads ADD COLUMN company_name VARCHAR(255);
  END IF;

  -- Priority
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'priority') THEN
    ALTER TABLE sales_leads ADD COLUMN priority VARCHAR(20) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent'));
  END IF;

  -- Pipeline reference
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'pipeline_id') THEN
    ALTER TABLE sales_leads ADD COLUMN pipeline_id UUID REFERENCES sales_pipelines(id) ON DELETE SET NULL;
  END IF;

  -- Outcome (won/lost)
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'outcome') THEN
    ALTER TABLE sales_leads ADD COLUMN outcome VARCHAR(10) CHECK (outcome IN ('won', 'lost'));
  END IF;

  -- Sale value (when won)
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'outcome_value') THEN
    ALTER TABLE sales_leads ADD COLUMN outcome_value DECIMAL(12, 2);
  END IF;

  -- Lost reason reference
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'outcome_reason_id') THEN
    ALTER TABLE sales_leads ADD COLUMN outcome_reason_id UUID REFERENCES sales_lost_reasons(id) ON DELETE SET NULL;
  END IF;

  -- When the outcome was set
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'outcome_at') THEN
    ALTER TABLE sales_leads ADD COLUMN outcome_at TIMESTAMPTZ;
  END IF;

  -- Closed timestamp
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'closed_at') THEN
    ALTER TABLE sales_leads ADD COLUMN closed_at TIMESTAMPTZ;
  END IF;

  -- UTM fields (for marketing attribution)
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'utm_source') THEN
    ALTER TABLE sales_leads ADD COLUMN utm_source VARCHAR(255);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'utm_medium') THEN
    ALTER TABLE sales_leads ADD COLUMN utm_medium VARCHAR(255);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'utm_campaign') THEN
    ALTER TABLE sales_leads ADD COLUMN utm_campaign VARCHAR(255);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'utm_term') THEN
    ALTER TABLE sales_leads ADD COLUMN utm_term VARCHAR(255);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales_leads' AND column_name = 'utm_content') THEN
    ALTER TABLE sales_leads ADD COLUMN utm_content VARCHAR(255);
  END IF;
END $$;

-- New indices for filtering
CREATE INDEX IF NOT EXISTS idx_sales_leads_outcome ON sales_leads(outcome);
CREATE INDEX IF NOT EXISTS idx_sales_leads_pipeline ON sales_leads(pipeline_id);
CREATE INDEX IF NOT EXISTS idx_sales_leads_company ON sales_leads(company_name);
CREATE INDEX IF NOT EXISTS idx_sales_leads_priority ON sales_leads(priority);
CREATE INDEX IF NOT EXISTS idx_sales_leads_created ON sales_leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_leads_utm ON sales_leads(utm_source, utm_medium, utm_campaign);

-- ============================================================
-- 5. TAGS SYSTEM
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_tags (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name        VARCHAR(100) NOT NULL,
  color       VARCHAR(20) DEFAULT '#6B7280',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(client_id, name)
);

CREATE INDEX IF NOT EXISTS idx_sales_tags_client ON sales_tags(client_id);

CREATE TABLE IF NOT EXISTS sales_lead_tags (
  id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id  UUID NOT NULL REFERENCES sales_leads(id) ON DELETE CASCADE,
  tag_id   UUID NOT NULL REFERENCES sales_tags(id) ON DELETE CASCADE,
  UNIQUE(lead_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_sales_lead_tags_lead ON sales_lead_tags(lead_id);
CREATE INDEX IF NOT EXISTS idx_sales_lead_tags_tag ON sales_lead_tags(tag_id);

-- ============================================================
-- 6. CUSTOM FIELDS
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_custom_fields (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name        VARCHAR(200) NOT NULL,
  field_type  VARCHAR(50) NOT NULL DEFAULT 'text',  -- 'text' | 'number' | 'date' | 'select' | 'boolean'
  options     JSONB DEFAULT '[]',  -- for 'select' type
  is_required BOOLEAN DEFAULT FALSE,
  position    INTEGER DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_custom_fields_client ON sales_custom_fields(client_id);

CREATE TABLE IF NOT EXISTS sales_custom_field_values (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id    UUID NOT NULL REFERENCES sales_leads(id) ON DELETE CASCADE,
  field_id   UUID NOT NULL REFERENCES sales_custom_fields(id) ON DELETE CASCADE,
  value      TEXT,
  UNIQUE(lead_id, field_id)
);

CREATE INDEX IF NOT EXISTS idx_sales_cfv_lead ON sales_custom_field_values(lead_id);

-- ============================================================
-- 7. TASKS / REMINDERS
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_tasks (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  lead_id         UUID REFERENCES sales_leads(id) ON DELETE CASCADE,
  assigned_to     UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by      UUID REFERENCES users(id) ON DELETE SET NULL,

  title           VARCHAR(500) NOT NULL,
  description     TEXT,
  task_type       VARCHAR(50) DEFAULT 'manual',  -- 'manual' | 'auto_workflow' | 'auto_ai'
  status          VARCHAR(20) DEFAULT 'pending',  -- 'pending' | 'completed' | 'cancelled'
  priority        VARCHAR(20) DEFAULT 'medium',

  due_date        TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,

  -- Workflow reference (if auto-created)
  workflow_id     UUID REFERENCES sales_workflows(id) ON DELETE SET NULL,

  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_tasks_client ON sales_tasks(client_id);
CREATE INDEX IF NOT EXISTS idx_sales_tasks_lead ON sales_tasks(lead_id);
CREATE INDEX IF NOT EXISTS idx_sales_tasks_assigned ON sales_tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_sales_tasks_status ON sales_tasks(status);
CREATE INDEX IF NOT EXISTS idx_sales_tasks_due ON sales_tasks(due_date);

-- ============================================================
-- 8. ACTIVITY LOG (Timeline / Traceability)
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_lead_activity_log (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id     UUID NOT NULL REFERENCES sales_leads(id) ON DELETE CASCADE,
  client_id   UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  
  event_type  VARCHAR(50) NOT NULL,
  -- Event types:
  --   'created'          - lead was created
  --   'stage_changed'    - moved between stages
  --   'assigned'         - agent assigned/changed
  --   'score_changed'    - AI score changed
  --   'tag_added'        - tag added
  --   'tag_removed'      - tag removed
  --   'task_created'     - task created for this lead
  --   'task_completed'   - task completed
  --   'message_sent'     - agent/ai sent message
  --   'message_received' - lead sent message
  --   'outcome_set'      - lead marked as won/lost
  --   'field_updated'    - lead field was updated
  --   'ai_handoff'       - IA transferred to human
  --   'note_added'       - manual note added
  --   'workflow_triggered' - workflow was triggered

  title       VARCHAR(500) NOT NULL,
  description TEXT,
  metadata    JSONB DEFAULT '{}',  -- extra data (e.g. previous_stage, new_stage, etc.)
  
  actor_type  VARCHAR(20),  -- 'agent' | 'ai' | 'system' | 'lead'
  actor_id    UUID,         -- user id if applicable

  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_activity_lead ON sales_lead_activity_log(lead_id);
CREATE INDEX IF NOT EXISTS idx_sales_activity_client ON sales_lead_activity_log(client_id);
CREATE INDEX IF NOT EXISTS idx_sales_activity_type ON sales_lead_activity_log(event_type);
CREATE INDEX IF NOT EXISTS idx_sales_activity_created ON sales_lead_activity_log(created_at DESC);

-- ============================================================
-- 9. CRM AGENTS (independent from main system)
-- ============================================================
CREATE TABLE IF NOT EXISTS sales_agents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES users(id) ON DELETE SET NULL,  -- link to system user (optional)
  
  name        VARCHAR(200) NOT NULL,
  email       VARCHAR(255),
  phone       VARCHAR(50),
  avatar_url  TEXT,
  
  role        VARCHAR(20) DEFAULT 'agent',  -- 'admin' | 'agent'
  is_active   BOOLEAN DEFAULT TRUE,
  max_leads   INTEGER DEFAULT 50,  -- max leads assignable
  
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_agents_client ON sales_agents(client_id);
CREATE INDEX IF NOT EXISTS idx_sales_agents_user ON sales_agents(user_id);

-- ============================================================
-- 10. UPDATED_AT TRIGGERS for new tables
-- ============================================================
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_sales_pipelines_updated_at') THEN
    CREATE TRIGGER set_sales_pipelines_updated_at BEFORE UPDATE ON sales_pipelines
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_sales_tasks_updated_at') THEN
    CREATE TRIGGER set_sales_tasks_updated_at BEFORE UPDATE ON sales_tasks
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'set_sales_agents_updated_at') THEN
    CREATE TRIGGER set_sales_agents_updated_at BEFORE UPDATE ON sales_agents
      FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();
  END IF;
END $$;
