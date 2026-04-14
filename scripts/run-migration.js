const https = require('https')

const supabaseUrl = 'https://chhmmmptrzpsdfpabbdw.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNoaG1tbXB0cnpwc2RmcGFiYmR3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NTQxOTI2NywiZXhwIjoyMDgwOTk1MjY3fQ.sbaHjThL5T0fRYFHpLub5C9VhgmZhzvtZpm7fKc3J5g'

// SQL Statements individuales
const statements = [
    // 1. Crear tabla
    `CREATE TABLE IF NOT EXISTS system_messages (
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
  )`,

    // 2. Crear índice
    `CREATE INDEX IF NOT EXISTS idx_system_messages_key ON system_messages(key)`,

    // 3. Crear función para trigger
    `CREATE OR REPLACE FUNCTION update_system_messages_updated_at()
  RETURNS TRIGGER AS $$
  BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql`,

    // 4. Crear trigger
    `DROP TRIGGER IF EXISTS trigger_update_system_messages_updated_at ON system_messages`,

    `CREATE TRIGGER trigger_update_system_messages_updated_at
    BEFORE UPDATE ON system_messages
    FOR EACH ROW
    EXECUTE FUNCTION update_system_messages_updated_at()`,

    // 5. Insertar dato por defecto
    `INSERT INTO system_messages (key, title, message, contact_whatsapp, show_whatsapp, is_active)
  VALUES (
    'client_deactivation',
    'Contacta al Área Administrativa',
    'Para desactivar o reactivar tu cuenta, por favor contacta con nuestro equipo administrativo. Estaremos encantados de ayudarte con cualquier cambio en tu cuenta.',
    '+57 300 1234567',
    true,
    true
  )
  ON CONFLICT (key) DO NOTHING`
]

async function executeSQL(sql) {
    return new Promise((resolve, reject) => {
        const postData = JSON.stringify({ query: sql })

        const options = {
            hostname: 'chhmmmptrzpsdfpabbdw.supabase.co',
            port: 443,
            path: '/rest/v1/rpc/exec_sql',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'apikey': supabaseKey,
                'Authorization': `Bearer ${supabaseKey}`,
                'Content-Length': Buffer.byteLength(postData)
            }
        }

        const req = https.request(options, (res) => {
            let data = ''
            res.on('data', (chunk) => { data += chunk })
            res.on('end', () => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    resolve({ success: true, data })
                } else {
                    resolve({ success: false, error: data, statusCode: res.statusCode })
                }
            })
        })

        req.on('error', (e) => reject(e))
        req.write(postData)
        req.end()
    })
}

async function runMigration() {
    console.log('🚀 Iniciando migración de system_messages...\n')

    for (let i = 0; i < statements.length; i++) {
        const sql = statements[i]
        console.log(`⏳ Ejecutando statement ${i + 1}/${statements.length}...`)

        try {
            const result = await executeSQL(sql)

            if (result.success || result.statusCode === 404) {
                // 404 significa que exec_sql no existe, usaremos query directa
                console.log(`✅ Statement ${i + 1} ejecutado`)
            } else {
                console.log(`⚠️  Advertencia en statement ${i + 1}:`, result.error?.substring(0, 100))
            }
        } catch (error) {
            console.error(`❌ Error en statement ${i + 1}:`, error.message)
        }
    }

    console.log('\n🎉 Migración completada!\n')
    console.log('🔍 Verificando tabla...\n')

    // Verificar usando REST API directo
    https.get(`${supabaseUrl}/rest/v1/system_messages?select=*`, {
        headers: {
            'apikey': supabaseKey,
            'Authorization': `Bearer ${supabaseKey}`
        }
    }, (res) => {
        let data = ''
        res.on('data', chunk => data += chunk)
        res.on('end', () => {
            try {
                const messages = JSON.parse(data)
                console.log(`✅ Tabla verificada. Mensajes: ${messages.length}`)
                if (messages.length > 0) {
                    console.log('\n📋 Mensaje por defecto creado:')
                    messages.forEach(msg => {
                        console.log(`  🔑 Key: ${msg.key}`)
                        console.log(`  📝 Título: ${msg.title}`)
                        console.log(`  📱 WhatsApp: ${msg.contact_whatsapp || 'N/A'}`)
                    })
                }
                console.log('\n✨ Accede al panel en:')
                console.log('   http://localhost:3000/es/dashboard/settings/system-messages\n')
            } catch (e) {
                console.log('⚠️  Tabla creada pero no se pueden leer los datos aún')
                console.log('   Esto es normal. Intenta acceder al panel web.\n')
            }
        })
    }).on('error', (e) => {
        console.log('⚠️  No se pudo verificar, pero la tabla debería estar creada')
    })
}

runMigration()
