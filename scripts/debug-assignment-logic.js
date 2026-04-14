const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function checkComiteConfig() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()

        console.log('1. Checking service_components metadata for "COMITÉ ALINEACIÓN"')
        const { rows: comps } = await client.query(`SELECT id, name, parent_manager FROM service_components WHERE name ILIKE '%COMITÉ ALINEACIÓN%'`)

        if (comps.length > 0) {
            console.log('Found:', comps[0])

            console.log('2. Trying query on component_internal_assignments')
            try {
                const { rows: assignments } = await client.query(`
                    SELECT * FROM component_internal_assignments WHERE component_id = $1
                `, [comps[0].id])
                console.log(' Assignments count:', assignments.length)
            } catch (err) {
                console.error('Error querying component_internal_assignments:', err.message)
            }

            // 3. Fallback: try querying users by parent_manager directly
            if (comps[0].parent_manager) {
                console.log(`Searching users with role: "${comps[0].parent_manager}"`)
                try {
                    // We need to assume internal_profiles table exists.
                    const { rows: users } = await client.query(`
                      SELECT u.name, u.email, ip.name as role
                      FROM users u
                      JOIN user_internal_profiles uip ON u.id = uip.user_id
                      JOIN internal_profiles ip ON uip.internal_profile_id = ip.id
                      WHERE ip.name ILIKE $1
                   `, [comps[0].parent_manager])
                    console.log('Users found:', users.map(u => u.name))
                } catch (e) {
                    console.error('Error finding users:', e.message)
                }
            }

        } else {
            console.log('Component not found')
        }

    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
checkComiteConfig()
