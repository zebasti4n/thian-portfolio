
import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

export async function GET() {
    try {
        // 1. Fetch Internal Profiles (postgres pool)
        const { data: internalProfiles, error: intError } = await supabaseAdmin
            .from('internal_profiles')
            .select('id, name, description')
            .eq('active', true)
            .order('name', { ascending: true })

        if (intError) throw intError

        // Return only internal roles
        const unifiedRoles = [
            ...(internalProfiles || []).map(r => ({ ...r, type: 'internal' }))
        ]

        return NextResponse.json({ success: true, roles: unifiedRoles })
    } catch (err: any) {
        return NextResponse.json({ success: false, error: err.message }, { status: 500 })
    }
}
