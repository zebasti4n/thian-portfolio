
import { pool } from './src/lib/server/db';

async function check() {
    const companies = ['company_colority', 'company_guido', 'company_beyond_colombia'];

    for (const cid of companies) {
        console.log(`\n--- Checking ${cid} ---`);

        // Check company
        const { rows: comp } = await pool.query('SELECT * FROM companies WHERE id = $1', [cid]);
        console.log('Company:', comp[0] ? comp[0].name : 'NOT FOUND');

        // Check client linked to company
        const { rows: client } = await pool.query('SELECT * FROM clients WHERE company_id = $1', [cid]);
        console.log('Client:', client[0] ? { id: client[0].id, name: client[0].name } : 'NOT FOUND');

        if (client[0]) {
            // Check contracted services
            const { rows: services } = await pool.query(`
        SELECT sc.name 
        FROM client_contracted_services ccs
        JOIN service_components sc ON ccs.component_id = sc.id
        WHERE ccs.client_id = $1
      `, [client[0].id]);
            console.log('Services:', services.map(s => s.name));
        }

        // Check users linked to company
        const { rows: users } = await pool.query('SELECT id, email, user_type, client_id FROM users WHERE company_id = $1', [cid]);
        console.log('Users:', users.map(u => ({ email: u.email, role: u.user_type, clientId: u.client_id })));
    }

    process.exit(0);
}

check().catch(err => {
    console.error(err);
    process.exit(1);
});
