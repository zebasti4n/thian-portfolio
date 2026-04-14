
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
    connectionString: 'postgresql://postgres.zhkksspuyybcxvkksyue:SebasAdmin%2A12@aws-1-us-east-2.pooler.supabase.com:6543/postgres?sslmode=no-verify'
});

async function check() {
    const companies = ['company_colority', 'company_guido', 'company_beyond_colombia'];
    let output = '';

    for (const cid of companies) {
        output += `\n--- Checking ${cid} ---\n`;

        try {
            // Check company
            const { rows: comp } = await pool.query('SELECT * FROM companies WHERE id = $1', [cid]);
            output += `Company: ${comp[0] ? comp[0].name : 'NOT FOUND'}\n`;

            // Check client linked to company
            const { rows: client } = await pool.query('SELECT * FROM clients WHERE company_id = $1', [cid]);
            output += `Client: ${client[0] ? JSON.stringify({ id: client[0].id, name: client[0].name }) : 'NOT FOUND'}\n`;

            if (client[0]) {
                // Check contracted services
                const { rows: services } = await pool.query(`
          SELECT sc.name 
          FROM client_contracted_services ccs
          JOIN service_components sc ON ccs.component_id = sc.id
          WHERE ccs.client_id = $1
        `, [client[0].id]);
                output += `Services: ${JSON.stringify(services.map(s => s.name))}\n`;
            }

            // Check users linked to company
            const { rows: users } = await pool.query('SELECT id, email, user_type, client_id FROM users WHERE company_id = $1', [cid]);
            output += `Users: ${JSON.stringify(users.map(u => ({ email: u.email, role: u.user_type, clientId: u.client_id })))}\n`;
        } catch (e) {
            output += `Error checking ${cid}: ${e.message}\n`;
        }
    }

    fs.writeFileSync('db-results.txt', output, 'utf8');
    await pool.end();
    process.exit(0);
}

check().catch(err => {
    console.error(err);
    process.exit(1);
});
