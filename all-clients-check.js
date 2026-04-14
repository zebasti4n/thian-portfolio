
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
    connectionString: 'postgresql://postgres.zhkksspuyybcxvkksyue:SebasAdmin%2A12@aws-1-us-east-2.pooler.supabase.com:6543/postgres?sslmode=no-verify'
});

async function run() {
    const { rows: clients } = await pool.query('SELECT id, name, company_id FROM clients');
    const { rows: ccServices } = await pool.query('SELECT client_id, count(*) FROM client_contracted_services GROUP BY client_id');

    const results = clients.map(c => {
        const serviceCount = ccServices.find(s => s.client_id === c.id)?.count || 0;
        return { ...c, serviceCount };
    });

    fs.writeFileSync('client-check.json', JSON.stringify(results, null, 2));
    await pool.end();
    process.exit(0);
}

run();
