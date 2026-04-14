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
            `ALTER TABLE companies ADD COLUMN IF NOT EXISTS source TEXT;`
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
