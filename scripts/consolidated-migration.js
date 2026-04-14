const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
    console.error('❌ DATABASE_URL no encontrada en .env.local')
    process.exit(1)
}

console.log('📡 Usando DATABASE_URL:', connectionString.substring(0, 50) + '...')

async function migrate() {
    const client = new Client({
        connectionString,
        ssl: { rejectUnauthorized: false }
    })

    try {
        await client.connect()
        console.log('✅ Conexión exitosa!')

        console.log('📝 Agregando columnas a service_components...')
        await client.query(`
            ALTER TABLE public.service_components 
            ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS function_priority INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS category_priority INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS subcategory_priority INTEGER DEFAULT 0,
            ADD COLUMN IF NOT EXISTS description TEXT,
            ADD COLUMN IF NOT EXISTS parent_manager TEXT,
            ADD COLUMN IF NOT EXISTS function_area TEXT,
            ADD COLUMN IF NOT EXISTS support_use_cases TEXT;
        `)

        console.log('📝 Agregando columna priority a component_internal_assignments...')
        await client.query(`
            ALTER TABLE public.component_internal_assignments 
            ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 0;
        `)

        console.log('🔄 Recargando esquema PostgREST...')
        await client.query(`NOTIFY pgrst, 'reload schema';`)
        console.log('✅ Migración finalizada con éxito')

    } catch (err) {
        console.error('❌ Error durante la migración:', err)
    } finally {
        await client.end()
    }
}

migrate()
