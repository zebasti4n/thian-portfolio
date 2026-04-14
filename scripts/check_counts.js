const { pool } = require('./src/lib/server/db');
async function checkRoles() {
    try {
        console.log('--- Roles table ---');
        const res1 = await pool.query('SELECT name, type FROM roles');
        console.log(res1.rows);

        console.log('--- Internal Profiles table ---');
        const res2 = await pool.query('SELECT name FROM internal_profiles');
        console.log(res2.rows);

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}
checkRoles();
