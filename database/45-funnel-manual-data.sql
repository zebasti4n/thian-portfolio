-- Funnel Manual Data Table
-- Stores manually entered funnel metrics (Leads Efectivos, Ventas, ROI config)
-- and manual channel data for Google Ads (fully manual) and SEO partial overrides.

CREATE TABLE IF NOT EXISTS funnel_manual_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  year INT NOT NULL,
  month INT NOT NULL CHECK (month BETWEEN 1 AND 12),
  channel TEXT NOT NULL CHECK (channel IN ('google_ads', 'meta', 'seo', 'crm')),

  -- Manual metrics (Google Ads uses all, Meta uses leads/ventas only, SEO uses conversions/leads/ventas)
  invested NUMERIC DEFAULT 0,
  reach INT DEFAULT 0,
  clicks INT DEFAULT 0,
  conversions INT DEFAULT 0,
  leads_efectivos INT DEFAULT 0,
  ventas INT DEFAULT 0,

  -- ROI config
  ticket_promedio NUMERIC DEFAULT 0,
  recurrencia NUMERIC DEFAULT 1,
  duracion_cliente NUMERIC DEFAULT 1,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),

  UNIQUE(client_id, year, month, channel)
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_funnel_manual_data_client_period 
  ON funnel_manual_data(client_id, year, month);
