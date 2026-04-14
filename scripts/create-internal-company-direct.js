
const { Pool } = require('pg')
require('dotenv').config({ path: '.env.local' })

const connectionString = process.env.SUPABASE_DB_URL || process.env.DATABASE_URL
if (!connectionString) {
    console.error('No database URL found')
    process.exit(1)
}

const pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false }
})

async function main() {
    try {
        const client = await pool.connect()
        console.log('Reloading schema cache...')
        await client.query("NOTIFY pgrst, 'reload schema'")

        console.log('Checking internal company...')
        const res = await client.query("SELECT id, name FROM companies WHERE name ILIKE '%Scale Hacker%' LIMIT 1")

        if (res.rows.length > 0) {
            console.log('✅ Company already exists:', res.rows[0].name)
        } else {
            console.log('Creating Scale Hacker Lab company...')
            const id = require('crypto').randomUUID()
            const insert = await client.query(`
            INSERT INTO companies (id, name, website, created_at)
            VALUES ($1, 'Scale Hacker Lab', 'https://scalehackerlab.com', NOW())
            RETURNING id, name
        `, [id])
            console.log('✅ Company created:', insert.rows[0].name)

            // Also create client entry
            console.log('Creating client entry...')
            await client.query(`
            INSERT INTO clients (company_id, name, client_type, is_active, created_at)
            VALUES ($1, 'Scale Hacker Lab (Interno)', 'Interno', true, NOW())
        `, [id])
        }

        client.release()
        await pool.end()
    } catch (err) {
        console.error('Error:', err)
    }
}

main()
