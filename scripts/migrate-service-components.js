const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function migrate() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        console.log('Connected to DB')

        const queries = [
            `ALTER TABLE service_components ADD COLUMN IF NOT EXISTS support_use_cases TEXT;`,
            `ALTER TABLE service_components ADD COLUMN IF NOT EXISTS category_priority INTEGER DEFAULT 0;`,
            `ALTER TABLE service_components ADD COLUMN IF NOT EXISTS subcategory_priority INTEGER DEFAULT 0;`,
            `ALTER TABLE service_components ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 0;`,
            `ALTER TABLE service_components ADD COLUMN IF NOT EXISTS is_single_select BOOLEAN DEFAULT false;`
        ]

        for (const query of queries) {
            console.log('Executing:', query)
            await client.query(query)
        }

        console.log('Migration complete.')

    } catch (e) {
        console.error('Migration failed:', e)
    } finally {
        await client.end()
    }
}
migrate()
