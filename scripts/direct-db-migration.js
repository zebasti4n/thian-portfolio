const { Client } = require('pg')

// Connection string from .env.local
const connectionString = 'postgresql://postgres.chhmmmptrzpsdfpabbdw:scalehackerlab3456@aws-1-us-east-2.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=no-verify'

async function runDirectMigration() {
    console.log('🚀 Iniciando conexión DIRECTA a la base de datos...')

    // Need to disable ssl verification to avoid self-signed cert errors in some environments
    const client = new Client({
        connectionString,
        ssl: { rejectUnauthorized: false }
    })

    try {
        await client.connect()
        console.log('✅ Conexión exitosa a Postgres!')

        // 1. Crear tabla
        console.log('📝 Creando tabla system_messages...')
        await client.query(`
      CREATE TABLE IF NOT EXISTS public.system_messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        key VARCHAR(100) UNIQUE NOT NULL,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        contact_whatsapp VARCHAR(50),
        contact_email VARCHAR(100),
        show_whatsapp BOOLEAN DEFAULT true,
        show_email BOOLEAN DEFAULT false,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `)
        console.log('✅ Tabla creada/verificada')

        // 2. Permisos (CRUCIAL para que la API la vea)
        console.log('🔐 Configurando permisos...')
        await client.query(`
      ALTER TABLE public.system_messages ENABLE ROW LEVEL SECURITY;
      
      -- Política para leer (todo el mundo)
      DROP POLICY IF EXISTS "Enable read access for all users" ON public.system_messages;
      CREATE POLICY "Enable read access for all users" ON public.system_messages FOR SELECT USING (true);
      
      -- Política para escribir (solo service role y admins si los hubiera, pero service role bypasses RLS)
      -- Por ahora dejamos lectura pública abierta.
      
      GRANT ALL ON public.system_messages TO postgres;
      GRANT ALL ON public.system_messages TO service_role;
      GRANT SELECT ON public.system_messages TO anon;
      GRANT SELECT ON public.system_messages TO authenticated;
    `)
        console.log('✅ Permisos configurados')

        // 3. Crear índice
        await client.query(`CREATE INDEX IF NOT EXISTS idx_system_messages_key ON system_messages(key);`)

        // 4. Insertar datos
        console.log('📦 Insertando datos iniciales...')
        await client.query(`
      INSERT INTO system_messages (key, title, message, contact_whatsapp, show_whatsapp, is_active)
      VALUES (
          'client_deactivation',
          'Contacta al Área Administrativa',
          'Para desactivar o reactivar tu cuenta, por favor contacta con nuestro equipo administrativo. Estaremos encantados de ayudarte con cualquier cambio en tu cuenta.',
          '+57 300 1234567',
          true,
          true
      )
      ON CONFLICT (key) DO NOTHING;
    `)
        console.log('✅ Datos insertados')

        // 5. Forzar recarga de esquema (esto debería arreglar el error PGRST205)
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

runDirectMigration()
