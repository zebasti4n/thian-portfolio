const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function checkColumns() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        const res = await client.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'service_components'
            AND table_schema = 'public'
        `)
        console.log('COLUMNS_START')
        console.log(res.rows.map(r => r.column_name).join(','))
        console.log('COLUMNS_END')
    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
checkColumns()
