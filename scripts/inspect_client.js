const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function run() {
    const { data, error } = await supabase
        .from('clients')
        .select('*')
        .limit(1)
        .single();

    if (error) {
        console.error('Error fetching client:', error);
        return;
    }

    console.log('Client columns:', Object.keys(data));
    console.log('Sample client:', data);
}

run();
