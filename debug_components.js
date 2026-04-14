const { Client } = require('pg');
const c = new Client({ connectionString: 'postgresql://postgres.zhkksspuyybcxvkksyue:SebasAdmin%2A12@aws-1-us-east-2.pooler.supabase.com:6543/postgres?sslmode=no-verify' });
c.connect()
    .then(() => c.query("SELECT name FROM service_components WHERE name ILIKE '%google%' OR name ILIKE '%meta%' OR name ILIKE '%seo%'"))
    .then(r => {
        console.log(JSON.stringify(r.rows, null, 2));
        c.end();
    })
    .catch(e => {
        console.error(e);
        process.exit(1);
    });
