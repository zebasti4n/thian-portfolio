const { Client } = require('pg')

const oldConnectionString = 'postgresql://postgres.zhkksspuyybcxvkksyue:SebasAdmin%2A12@aws-1-us-east-2.pooler.supabase.com:6543/postgres?sslmode=no-verify'

async function listAllTables() {
    const client = new Client({
        connectionString: oldConnectionString,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        const res = await client.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public'
            ORDER BY table_name
        `)
        console.log('TABLES_START')
        res.rows.forEach(r => console.log(r.table_name))
        console.log('TABLES_END')
    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
listAllTables()
