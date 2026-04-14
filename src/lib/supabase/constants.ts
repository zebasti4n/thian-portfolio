// lib/supabase/constants.ts
export const SUPABASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_SUPABASE_URL!
    .replace('https://', '')
    .split('.')[0]
