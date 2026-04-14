-- =====================================================
-- Enhanced Multi-Tenant Dashboard Schema v3 (Normalized)
-- Author: Sebastián Arango
-- Date: 2025-10-11
-- =====================================================

-- ============================================
-- CLEAN START
-- ============================================
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
SET search_path TO public;

-- ============================================
-- COMPANIES
-- ============================================
CREATE TABLE companies (
  id VARCHAR(100) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- DEALS
-- ============================================
CREATE TABLE deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id VARCHAR(100) NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  value DECIMAL(12,2),
  currency VARCHAR(3) DEFAULT 'USD',
  stage VARCHAR(50) NOT NULL,
  probability INTEGER DEFAULT 0,
  expected_close_date DATE,
  actual_close_date DATE,
  contact_name VARCHAR(255),
  contact_email VARCHAR(255),
  contact_phone VARCHAR(50),
  owner_id UUID,
  created_by UUID NOT NULL,
  updated_by UUID,
  tags TEXT[],
  custom_fields JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_deals_company ON deals(company_id);
CREATE INDEX idx_deals_stage ON deals(stage);

-- ============================================
-- USERS
-- ============================================
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id VARCHAR(100) NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  user_type VARCHAR(50) NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- ACTIVITY LOGS
-- ============================================
CREATE TABLE activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id VARCHAR(100) NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id),
  action VARCHAR(50) NOT NULL,
  entity_type VARCHAR(50) NOT NULL,
  entity_id UUID,
  details JSONB DEFAULT '{}',
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_activity_logs_company ON activity_logs(company_id);
CREATE INDEX idx_activity_logs_user ON activity_logs(user_id);

-- ============================================
-- SUPPORT MODULE
-- ============================================

-- 🧩 Ticket Priorities
CREATE TABLE ticket_priorities (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) UNIQUE NOT NULL,     -- Crítico, Alto, Medio, Bajo, Por definir
  sla_hours INTEGER DEFAULT NULL,       -- Tiempo estimado para resolver
  color VARCHAR(20) DEFAULT NULL,       -- Ej: red, orange, blue, gray
  description TEXT DEFAULT NULL
);

-- 🎯 Ticket Reasons
CREATE TABLE ticket_reasons (
  id SERIAL PRIMARY KEY,
  category VARCHAR(100) NOT NULL,
  subcategory VARCHAR(100),
  priority_id INTEGER REFERENCES ticket_priorities(id) ON DELETE SET NULL,
  active BOOLEAN DEFAULT TRUE
);

-- 🧑‍💼 Agent Assignments
CREATE TABLE agent_assignments (
  id SERIAL PRIMARY KEY,
  category TEXT NOT NULL,
  agent_id UUID NOT NULL REFERENCES users(id)
);

-- 🎟️ Tickets
CREATE TABLE tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id VARCHAR(100) NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES users(id),
  reason_id INTEGER REFERENCES ticket_reasons(id),
  ticket_number VARCHAR(50) UNIQUE NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  priority_id INTEGER REFERENCES ticket_priorities(id),
  status VARCHAR(50) DEFAULT 'open',
  assigned_to_user_id UUID REFERENCES users(id),
  sla_due_date TIMESTAMP,
  sla_breached BOOLEAN DEFAULT FALSE,
  resolution_notes TEXT,
  closed_at TIMESTAMP,
  tags TEXT[],
  attachments JSONB DEFAULT '[]',
  custom_fields JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 💬 Ticket Comments
CREATE TABLE ticket_comments (
  id SERIAL PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id),
  comment TEXT NOT NULL,
  is_internal BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================
-- TRIGGERS & FUNCTIONS
-- ============================================

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_update_deals_updated_at
BEFORE UPDATE ON deals
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trg_update_tickets_updated_at
BEFORE UPDATE ON tickets
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Auto-generate ticket numbers
CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS TEXT AS $$
DECLARE
  seq INTEGER;
  date_part TEXT;
BEGIN
  date_part := TO_CHAR(CURRENT_DATE, 'YYYYMMDD');
  SELECT COALESCE(MAX(CAST(SUBSTRING(ticket_number FROM 15) AS INTEGER)), 0) + 1
  INTO seq
  FROM tickets
  WHERE ticket_number LIKE 'TICK-' || date_part || '-%';
  RETURN 'TICK-' || date_part || '-' || LPAD(seq::TEXT, 4, '0');
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION set_ticket_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.ticket_number IS NULL THEN
    NEW.ticket_number := generate_ticket_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_set_ticket_number
BEFORE INSERT ON tickets
FOR EACH ROW
EXECUTE FUNCTION set_ticket_number();

-- Assign priority automatically based on reason
CREATE OR REPLACE FUNCTION assign_ticket_priority()
RETURNS TRIGGER AS $$
DECLARE
  prio_id INTEGER;
BEGIN
  SELECT priority_id INTO prio_id
  FROM ticket_reasons
  WHERE id = NEW.reason_id;

  IF prio_id IS NOT NULL THEN
    NEW.priority_id := prio_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_assign_ticket_priority
BEFORE INSERT ON tickets
FOR EACH ROW
EXECUTE FUNCTION assign_ticket_priority();

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_tickets_company ON tickets(company_id);
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_tickets_reason ON tickets(reason_id);
CREATE INDEX idx_tickets_priority ON tickets(priority_id);
CREATE INDEX idx_ticket_comments_ticket ON ticket_comments(ticket_id);
CREATE INDEX idx_agent_assignments_agent ON agent_assignments(agent_id);

-- ============================================
-- DEFAULT DATA
-- ============================================
INSERT INTO companies (id, name) VALUES
('company_techcorp', 'TechCorp Solutions'),
('company_retailmax', 'RetailMax Inc')
ON CONFLICT DO NOTHING;

INSERT INTO users (company_id, name, email, user_type) VALUES
('company_techcorp', 'Admin TechCorp', 'admin@techcorp.com', 'admin'),
('company_retailmax', 'Manager RetailMax', 'manager@retailmax.com', 'manager')
ON CONFLICT DO NOTHING;

-- Priorities
INSERT INTO ticket_priorities (name, sla_hours, color, description) VALUES
('Crítico', 2, 'red', 'Bloquea operaciones críticas.'),
('Alto', 8, 'orange', 'Alta prioridad o impacto.'),
('Medio', 24, 'yellow', 'Incidencias normales o solicitudes estándar.'),
('Bajo', 72, 'blue', 'Solicitudes de baja urgencia.'),
('Por definir', NULL, 'gray', 'Pendiente de clasificación.');
