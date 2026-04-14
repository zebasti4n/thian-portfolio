const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

async function searchString() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        // Search for rows where support_use_cases is NULL but some other column has JSON-like data or "motivos"
        const res = await client.query(`
            SELECT * FROM service_components
        `)

        console.log('--- service_components INSPECTION ---')
        res.rows.forEach(row => {
            let found = false;
            let info = `Row: ${row.name} (${row.id})\n`;
            for (let key in row) {
                const val = String(row[key]);
                if (val && val !== 'null' && val !== 'undefined' && val.length > 2) {
                    if (val.includes('[') || val.includes('{') || key.includes('case') || key.includes('motif')) {
                        info += `  - ${key}: ${val}\n`;
                        found = true;
                    }
                }
            }
            if (found) console.log(info);
        })

    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
searchString()
