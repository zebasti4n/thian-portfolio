const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function checkColumns() {
    const { data, error } = await supabase
        .rpc('get_table_columns', { table_name: 'service_components' })

    if (error) {
        // Fallback: try to select one row and check keys
        const { data: row } = await supabase.from('service_components').select('*').limit(1).single()
        if (row) {
            console.log('Columns found via select:', Object.keys(row))
        } else {
            console.error('Error checking columns:', error)
        }
    } else {
        console.log('Columns:', data)
    }
}

checkColumns()
