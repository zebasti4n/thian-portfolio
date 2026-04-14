const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function addColumns() {
    // Since Supabase doesn't support ALTER TABLE via JS client directly unless using rpc or sql extension
    // I will try to use a simple query that might fail if I don't have enough permissions or if it's not supported.
    // However, usually we can use the 'postgres' rpc if it exists, or one of the many migration scripts I saw.

    // Let's check if there is an rpc to run sql
    const { error: error1 } = await supabase.rpc('exec_sql', { sql: 'ALTER TABLE service_components ADD COLUMN IF NOT EXISTS description TEXT, ADD COLUMN IF NOT EXISTS parent_manager TEXT;' })

    if (error1) {
        console.error('Error adding columns via exec_sql:', error1)
        console.log('You might need to add these columns manually in Supabase SQL Editor:')
        console.log('ALTER TABLE service_components ADD COLUMN IF NOT EXISTS description TEXT;')
        console.log('ALTER TABLE service_components ADD COLUMN IF NOT EXISTS parent_manager TEXT;')
    } else {
        console.log('Columns added successfully!')
    }
}

addColumns()
