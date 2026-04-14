const { Client } = require('pg')
const fs = require('fs')

const oldConnectionString = 'postgresql://postgres.zhkksspuyybcxvkksyue:SebasAdmin%2A12@aws-1-us-east-2.pooler.supabase.com:6543/postgres?sslmode=no-verify'

async function dumpOldReasons() {
    const client = new Client({
        connectionString: oldConnectionString,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        const res = await client.query('SELECT category, subcategory, active FROM ticket_reasons ORDER BY category, subcategory')
        let out = 'OLD PROJECT REASONS\n'
        res.rows.forEach(r => {
            out += `${r.active ? '[ACTIVE]  ' : '[INACTIVE]'} ${r.category.padEnd(25)} | ${r.subcategory}\n`
        })
        fs.writeFileSync('old_reasons_dump.txt', out)
        console.log('Saved to old_reasons_dump.txt')
    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
dumpOldReasons()
