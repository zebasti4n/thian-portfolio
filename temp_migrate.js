const { Pool } = require('pg');
require('dotenv').config({ path: '.env.local' });

async function migrate() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
        console.error('DATABASE_URL not found in .env.local');
        process.exit(1);
    }

    const pool = new Pool({
        connectionString,
        ssl: { rejectUnauthorized: false },
    });

    try {
        console.log('Migrating database...');
        await pool.query('ALTER TABLE briefs ADD COLUMN IF NOT EXISTS database_leads TEXT;');
        console.log('Migration successful.');
        await pool.end();
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err);
        await pool.end();
        process.exit(1);
    }
}

migrate();
