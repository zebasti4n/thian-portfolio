import { pool } from '@/lib/server/db'
import {
  DEFAULT_GLOBAL_BRANDING,
  normalizeBranding,
  type GlobalBranding,
} from '@/lib/branding'

type BrandingSettingDefinition = {
  category: string
  key: string
  value: string
  description: string
}

type BrandingRow = {
  category: string
  setting_key: string
  setting_value: unknown
}

const SYSTEM_BRANDING_SETTINGS: BrandingSettingDefinition[] = [
  {
    category: 'theme',
    key: 'primary_color',
    value: DEFAULT_GLOBAL_BRANDING.primaryColor,
    description: 'Global primary brand color',
  },
  {
    category: 'theme',
    key: 'secondary_color',
    value: DEFAULT_GLOBAL_BRANDING.secondaryColor,
    description: 'Global secondary brand color',
  },
  {
    category: 'theme',
    key: 'tertiary_color',
    value: DEFAULT_GLOBAL_BRANDING.tertiaryColor,
    description: 'Global tertiary brand color',
  },
  {
    category: 'branding',
    key: 'app_name',
    value: DEFAULT_GLOBAL_BRANDING.appName,
    description: 'Global application name',
  },
  {
    category: 'branding',
    key: 'logo_url',
    value: DEFAULT_GLOBAL_BRANDING.logoUrl,
    description: 'Global application logo URL',
  },
]

async function ensureSystemSettingsTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS system_settings (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      category VARCHAR(50) NOT NULL,
      setting_key VARCHAR(100) NOT NULL,
      setting_value JSONB NOT NULL,
      setting_type VARCHAR(20) NOT NULL DEFAULT 'string',
      description TEXT,
      is_public BOOLEAN DEFAULT false,
      created_by UUID REFERENCES users(id),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      CONSTRAINT unique_system_setting UNIQUE(category, setting_key)
    );
  `)

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_system_settings_category
    ON system_settings(category);
  `)
}

async function seedDefaultBrandingRows() {
  for (const setting of SYSTEM_BRANDING_SETTINGS) {
    await pool.query(
      `
      INSERT INTO system_settings (
        category,
        setting_key,
        setting_value,
        setting_type,
        description,
        is_public,
        created_at,
        updated_at
      )
      VALUES ($1, $2, to_jsonb($3::text), 'string', $4, true, NOW(), NOW())
      ON CONFLICT (category, setting_key) DO NOTHING
      `,
      [setting.category, setting.key, setting.value, setting.description]
    )
  }
}

function readSettingValue(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function brandingFromRows(rows: BrandingRow[]) {
  const next: Partial<GlobalBranding> = {}

  for (const row of rows) {
    const settingValue = readSettingValue(row.setting_value)

    if (row.category === 'theme' && row.setting_key === 'primary_color') {
      next.primaryColor = settingValue
    }

    if (row.category === 'theme' && row.setting_key === 'secondary_color') {
      next.secondaryColor = settingValue
    }

    if (row.category === 'theme' && row.setting_key === 'tertiary_color') {
      next.tertiaryColor = settingValue
    }

    if (row.category === 'branding' && row.setting_key === 'app_name') {
      next.appName = settingValue
    }

    if (row.category === 'branding' && row.setting_key === 'logo_url') {
      next.logoUrl = settingValue
    }
  }

  return normalizeBranding(next)
}

export async function getGlobalBranding(): Promise<GlobalBranding> {
  await ensureSystemSettingsTable()
  await seedDefaultBrandingRows()

  const { rows } = await pool.query<BrandingRow>(
    `
    SELECT category, setting_key, setting_value
    FROM system_settings
    WHERE (category = 'theme' AND setting_key IN ('primary_color', 'secondary_color', 'tertiary_color'))
       OR (category = 'branding' AND setting_key IN ('app_name', 'logo_url'))
    `
  )

  return brandingFromRows(rows)
}

export async function saveGlobalBranding(branding: GlobalBranding) {
  await ensureSystemSettingsTable()

  const settings: BrandingSettingDefinition[] = [
    {
      category: 'theme',
      key: 'primary_color',
      value: branding.primaryColor,
      description: 'Global primary brand color',
    },
    {
      category: 'theme',
      key: 'secondary_color',
      value: branding.secondaryColor,
      description: 'Global secondary brand color',
    },
    {
      category: 'theme',
      key: 'tertiary_color',
      value: branding.tertiaryColor,
      description: 'Global tertiary brand color',
    },
    {
      category: 'branding',
      key: 'app_name',
      value: branding.appName,
      description: 'Global application name',
    },
    {
      category: 'branding',
      key: 'logo_url',
      value: branding.logoUrl,
      description: 'Global application logo URL',
    },
  ]

  await pool.query('BEGIN')

  try {
    for (const setting of settings) {
      await pool.query(
        `
        INSERT INTO system_settings (
          category,
          setting_key,
          setting_value,
          setting_type,
          description,
          is_public,
          created_at,
          updated_at
        )
        VALUES ($1, $2, to_jsonb($3::text), 'string', $4, true, NOW(), NOW())
        ON CONFLICT (category, setting_key)
        DO UPDATE SET
          setting_value = EXCLUDED.setting_value,
          setting_type = EXCLUDED.setting_type,
          description = EXCLUDED.description,
          is_public = EXCLUDED.is_public,
          updated_at = NOW()
        `,
        [setting.category, setting.key, setting.value, setting.description]
      )
    }

    await pool.query('COMMIT')
  } catch (error) {
    await pool.query('ROLLBACK')
    throw error
  }

  return branding
}
