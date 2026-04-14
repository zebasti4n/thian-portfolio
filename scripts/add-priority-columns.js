const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

// Connection string from .env.local or hardcoded if necessary
// Using the one found in add-component-fields.js as it seems to be working for the user
const connectionString = process.env.DATABASE_URL || 'postgresql://postgres.zhkksspuyybcxvkksyue:SebasAdmin%2A12@aws-1-us-east-2.pooler.supabase.com:6543/postgres?sslmode=no-verify'

async function addPriorityFields() {
    console.log('🚀 Iniciando conexión DIRECTA a la base de datos...')

    const client = new Client({
        connectionString,
        ssl: { rejectUnauthorized: false }
    })

    try {
        await client.connect()
        console.log('✅ Conexión exitosa a Postgres!')

        console.log('📝 Agregando campos de prioridad a service_components...')
        await client.query(`
            ALTER TABLE public.service_components 
            ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS category_priority INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS subcategory_priority INTEGER DEFAULT 0;
        `)
        console.log('✅ Campos de prioridad agregados/verificados')

        console.log('🔄 Forzando recarga de caché de esquema...')
        await client.query(`NOTIFY pgrst, 'reload schema';`)
        console.log('✅ Señal de recarga enviada')

    } catch (err) {
        console.error('❌ Error fatal:', err)
    } finally {
        await client.end()
        console.log('🔌 Conexión cerrada')
    }
}

addPriorityFields()
