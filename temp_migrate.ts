import { pool } from './src/lib/server/db.ts';

async function migrate() {
    try {
        console.log('Migrating database...');
        await pool.query('ALTER TABLE briefs ADD COLUMN IF NOT EXISTS database_leads TEXT;');
        console.log('Migration successful.');
        process.exit(0);
    } catch (err) {
        console.error('Migration failed:', err);
        process.exit(1);
    }
}

migrate();
