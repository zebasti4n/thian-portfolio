const { Client } = require('pg')

const oldConnectionString = 'postgresql://postgres.zhkksspuyybcxvkksyue:SebasAdmin%2A12@aws-1-us-east-2.pooler.supabase.com:6543/postgres?sslmode=no-verify'

async function searchOldProject() {
    const client = new Client({
        connectionString: oldConnectionString,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        console.log('✅ Conectado al proyecto ANTIGUO')

        // Find tables that have 'emails' in any text column
        const res = await client.query(`
            SELECT table_name, column_name 
            FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND data_type IN ('text', 'character varying')
        `)

        console.log(`Checking ${res.rows.length} columns...`)

        // We'll just check a few likely ones first
        const likelyTables = ['service_components', 'ticket_reasons', 'client_contracted_services']
        for (const table of likelyTables) {
            try {
                const data = await client.query(`SELECT * FROM "${table}" LIMIT 100`)
                console.log(`--- Table: ${table} ---`)
                // Search for 'emails' in any field of the rows
                data.rows.forEach(r => {
                    const str = JSON.stringify(r).toLowerCase()
                    if (str.includes('email') || str.includes('resultado')) {
                        console.log('Found match:', JSON.stringify(r))
                    }
                })
            } catch (e) {
                console.log(`Error checking table ${table}: ${e.message}`)
            }
        }

    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
searchOldProject()
