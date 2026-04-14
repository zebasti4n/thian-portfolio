import { NextRequest, NextResponse } from 'next/server'
import { getUserFromRequest } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { resolveClientId } from '@/lib/utils/resolveClientId'

export async function GET(request: NextRequest) {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const rawClientId = searchParams.get('clientId') || searchParams.get('cid')
        const year = parseInt(searchParams.get('year') || new Date().getFullYear().toString())
        const month = parseInt(searchParams.get('month') || (new Date().getMonth() + 1).toString())

        const clientId = await resolveClientId(rawClientId)
        if (!clientId) {
            return NextResponse.json({ error: 'Client not found' }, { status: 404 })
        }

        const { data } = await supabaseAdmin
            .from('funnel_manual_data')
            .select('*')
            .eq('client_id', clientId)
            .eq('year', year)
            .eq('month', month)

        return NextResponse.json({ success: true, data: data || [] })

    } catch (error) {
        console.error('[FunnelsManual] GET Error:', error)
        return NextResponse.json({ error: 'Failed to fetch manual data' }, { status: 500 })
    }
}

export async function POST(request: NextRequest) {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const body = await request.json()
        const { clientId: rawClientId, year, month, channel, ...metrics } = body

        if (!rawClientId || !year || !month || !channel) {
            return NextResponse.json({ error: 'Missing required fields: clientId, year, month, channel' }, { status: 400 })
        }

        if (!['google_ads', 'meta', 'seo', 'crm'].includes(channel)) {
            return NextResponse.json({ error: 'Invalid channel. Must be google_ads, meta, seo, or crm' }, { status: 400 })
        }

        const clientId = await resolveClientId(rawClientId)
        if (!clientId) {
            return NextResponse.json({ error: 'Client not found' }, { status: 404 })
        }

        // Build upsert data with only allowed fields
        const allowedFields = [
            'invested', 'reach', 'clicks', 'conversions',
            'leads_efectivos', 'ventas'
        ]
        const upsertData: Record<string, any> = {
            client_id: clientId,
            year: parseInt(year),
            month: parseInt(month),
            channel,
            updated_at: new Date().toISOString()
        }

        allowedFields.forEach(field => {
            if (metrics[field] !== undefined) {
                upsertData[field] = Number(metrics[field])
            }
        })

        const { data, error } = await supabaseAdmin
            .from('funnel_manual_data')
            .upsert(upsertData, {
                onConflict: 'client_id,year,month,channel'
            })
            .select()
            .single()

        if (error) {
            console.error('[FunnelsManual] Upsert error:', error)
            return NextResponse.json({ error: error.message }, { status: 500 })
        }

        return NextResponse.json({ success: true, data })

    } catch (error) {
        console.error('[FunnelsManual] POST Error:', error)
        return NextResponse.json({ error: 'Failed to save manual data' }, { status: 500 })
    }
}
