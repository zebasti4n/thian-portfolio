
const { Pool } = require('pg');
const dotenv = require('dotenv');
dotenv.config({ path: '.env.local' });

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function run() {
    const client = await pool.connect();
    try {
        console.log('🚀 Creating briefs table...');
        await client.query(`
      CREATE TABLE IF NOT EXISTS briefs (
        client_id UUID PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
        portfolio TEXT,
        average_ticket NUMERIC,
        currency TEXT,
        purchase_recurrence NUMERIC,
        customer_duration NUMERIC,
        price_analysis TEXT,
        commercial_process TEXT,
        communication_tone TEXT,
        web_strategy JSONB,
        social_networks JSONB,
        has_database TEXT,
        competitors JSONB,
        coverage TEXT,
        coverage_place TEXT,
        gmail_account TEXT,
        created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()
      );
    `);
        console.log('✅ Table briefs created or already exists.');

        // Trigger for updated_at
        await client.query(`
      CREATE OR REPLACE FUNCTION update_brief_timestamp()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
      END;
      $$ language 'plpgsql';
    `);

        await client.query(`
      DROP TRIGGER IF EXISTS update_brief_timestamp ON briefs;
      CREATE TRIGGER update_brief_timestamp
      BEFORE UPDATE ON briefs
      FOR EACH ROW
      EXECUTE FUNCTION update_brief_timestamp();
    `);
        console.log('✅ Trigger for updated_at created.');

    } catch (err) {
        console.error('❌ Error creating table:', err);
    } finally {
        client.release();
        await pool.end();
    }
}

run();
