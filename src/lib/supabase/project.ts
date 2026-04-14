// src/lib/supabase/project.ts
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const SUPABASE_PROJECT_ID = SUPABASE_URL.replace('https://', '').split('.')[0]

export function isSupabaseProjectCookie(name: string) {
  // Supabase cookies del proyecto: sb-<projectId>-*
  return name.startsWith(`sb-${SUPABASE_PROJECT_ID}-`)
}
