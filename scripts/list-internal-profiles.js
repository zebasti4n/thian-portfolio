const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function checkAllProfiles() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        const { rows } = await client.query('SELECT name FROM internal_profiles')
        console.log('Perfiles Internos:')
        console.log(JSON.stringify(rows.map(r => r.name)))
    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
checkAllProfiles()
