import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://chhmmmptrzpsdfpabbdw.supabase.co'
const SERVICE_ROLE_KEY ='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNoaG1tbXB0cnpwc2RmcGFiYmR3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NTQxOTI2NywiZXhwIjoyMDgwOTk1MjY3fQ.sbaHjThL5T0fRYFHpLub5C9VhgmZhzvtZpm7fKc3J5g'

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌ Variables de entorno faltantes')
  console.error('SUPABASE_URL:', SUPABASE_URL)
  console.error('SERVICE_ROLE_KEY:', SERVICE_ROLE_KEY ? 'OK' : 'MISSING')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY)

const GENERIC_PASSWORD = 'Mtagencia**2026'

async function main() {
  const { data: users, error } = await supabase
    .from('users')
    .select('id, email, name, user_type, company_id')
    .eq('is_active', true)

  if (error) throw error

  for (const user of users ?? []) {
    const { data } = await supabase.auth.admin.getUserById(user.id)

    if (data?.user) {
      console.log(`✅ Ya existe en Auth: ${user.email}`)
      continue
    }

    console.log(`🆕 Creando en Auth: ${user.email}`)

    const { error: createErr } =
      await supabase.auth.admin.createUser({
        id: user.id,
        email: user.email,
        password: GENERIC_PASSWORD,
        email_confirm: true,
        user_metadata: {
          name: user.name,
          role: user.user_type,
          company_id: user.company_id,
          internal: true,
        },
      })

    if (createErr) {
      console.error(`❌ Error creando ${user.email}:`, createErr)
    }
  }

  console.log('🎉 Sincronización Auth ← users completada')
}

main().catch(console.error)
