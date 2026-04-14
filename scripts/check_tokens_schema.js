const { pool } = require('../src/lib/server/db');
async function check() {
    const res = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'integration_tokens'");
    console.log(JSON.stringify(res.rows, null, 2));
    process.exit(0);
}
check();
