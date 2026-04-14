const { pool } = require('./src/lib/server/db');
async function queryRoles() {
    try {
        const res = await pool.query("SELECT * FROM internal_profiles");
        console.log("Internal Profiles:", res.rows);

        try {
            const res2 = await pool.query("SELECT * FROM roles");
            console.log("Roles (system):", res2.rows);
        } catch (e) {
            console.log("Roles table not found or error:", e.message);
        }

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}
queryRoles();
