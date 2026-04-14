const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function checkRoles() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()

        console.log('=== Buscando perfil "Gestor" ===')
        const { rows: profiles } = await client.query(`SELECT * FROM internal_profiles WHERE name ILIKE '%Gestor%' OR name ILIKE '%Manager%'`)
        if (profiles.length > 0) {
            profiles.forEach(p => console.log(`${p.id}: ${p.name}`))
        } else {
            console.log('No se encontró "Gestor". Listando todos:')
            const { rows: all } = await client.query('SELECT name FROM internal_profiles')
            all.forEach(p => console.log(p.name))
        }

    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
checkRoles()
