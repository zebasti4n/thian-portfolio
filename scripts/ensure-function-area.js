const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres.zhkksspuyybcxvkksyue:SebasAdmin%2A12@aws-1-us-east-2.pooler.supabase.com:6543/postgres?sslmode=no-verify'

async function checkFunctionArea() {
    const client = new Client({
        connectionString,
        ssl: { rejectUnauthorized: false }
    })

    try {
        await client.connect()
        console.log('✅ Conexión exitosa!')

        console.log('📝 Verificando function_area en service_components...')
        await client.query(`
            ALTER TABLE public.service_components 
            ADD COLUMN IF NOT EXISTS function_area TEXT;
        `)
        console.log('✅ Campo function_area verificado')

        await client.query(`NOTIFY pgrst, 'reload schema';`)

    } catch (err) {
        console.error('❌ Error:', err)
    } finally {
        await client.end()
    }
}

checkFunctionArea()
