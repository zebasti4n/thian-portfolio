const { Client } = require('pg')
const fs = require('fs')
require('dotenv').config({ path: '.env.local' })

async function checkReasons() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        const res = await client.query('SELECT category, subcategory, active FROM public.ticket_reasons ORDER BY category, active DESC')
        let out = 'REASONS LIST\n'
        res.rows.forEach(r => {
            out += `${r.active ? '[ACTIVE]  ' : '[INACTIVE]'} ${r.category.padEnd(25)} | ${r.subcategory}\n`
        })
        fs.writeFileSync('reasons_dump.txt', out)
        console.log('Saved to reasons_dump.txt')
    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
checkReasons()
