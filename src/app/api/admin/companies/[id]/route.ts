import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params
        const body = await request.json()

        // Filter allowed fields to prevent arbitrary updates
        const { name, ga4_property_id, gsc_domain, google_ads_id, meta_ad_account_id } = body

        const updateData: any = {
            name,
            ga4_property_id,
            gsc_domain,
            google_ads_id,
            meta_ad_account_id
        }

        // Remove undefined values
        Object.keys(updateData).forEach(key => updateData[key] === undefined && delete updateData[key])

        const { error } = await supabase
            .from('companies')
            .update(updateData)
            .eq('id', id)

        if (error) throw error

        return NextResponse.json({ success: true })
    } catch (err: any) {
        console.error('Error en PUT /api/admin/companies/[id]:', err)
        return NextResponse.json(
            { error: 'Error al actualizar compañía.' },
            { status: 500 }
        )
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: companyId } = await params

        console.log(`[Delete] Deleting Company ${companyId} and all related records...`)

        // 1. Find the associated Client(s)
        const { data: relatedClients } = await supabase
            .from('clients')
            .select('id')
            .eq('company_id', companyId)

        const clientIds = (relatedClients || []).map(c => c.id)

        // 2. Delete Tickets
        const { error: ticketErr } = await supabase
            .from('tickets')
            .delete()
            .eq('company_id', companyId)
        if (ticketErr) console.warn('[Delete] Error deleting tickets:', ticketErr)

        // 3. Delete Client-specific data (Platforms and Services)
        if (clientIds.length > 0) {
            await supabase.from('client_platforms').delete().in('client_id', clientIds)
            await supabase.from('client_contracted_services').delete().in('client_id', clientIds)
        }

        // 4. Delete Users and their profiles
        const { data: relatedUsers } = await supabase
            .from('users')
            .select('id')
            .or(`company_id.eq.${companyId}${clientIds.length > 0 ? `,client_id.in.(${clientIds.join(',')})` : ''}`)

        if (relatedUsers && relatedUsers.length > 0) {
            const userIds = relatedUsers.map(u => u.id)

            // Delete profiles first (FK dependency)
            await supabase.from('user_internal_profiles').delete().in('user_id', userIds)

            // Delete from users table
            const { error: userErr } = await supabase
                .from('users')
                .delete()
                .in('id', userIds)

            if (userErr) console.warn('[Delete] Error deleting users:', userErr)
        }

        // 5. Delete Client records
        if (clientIds.length > 0) {
            const { error: clientDeleteErr } = await supabase
                .from('clients')
                .delete()
                .in('id', clientIds)
            if (clientDeleteErr) console.warn('[Delete] Error deleting clients:', clientDeleteErr)
        }

        // 5.5. Clean up additional company-related metadata
        // 5.1 Delete Ticket Counters
        await supabase.from('ticket_counters').delete().eq('company_id', companyId)

        // 5.2 Delete Integration Tokens
        await supabase.from('integration_tokens').delete().eq('company_id', companyId)

        // 5.3 Delete Briefs
        await supabase.from('company_briefs').delete().eq('company_id', companyId)

        // 5.4 Delete SharePoint Config
        await supabase.from('company_sharepoint_config').delete().eq('company_id', companyId)

        // 5.5 Delete Activity Logs
        await supabase.from('activity_logs').delete().eq('company_id', companyId)

        // 6. Delete the Company record
        const { error: companyErr } = await supabase
            .from('companies')
            .delete()
            .eq('id', companyId)

        if (companyErr) throw companyErr

        return NextResponse.json({
            success: true,
            message: 'Compañía y todos los datos relacionados (clientes, tickets, usuarios) eliminados con éxito.'
        })
    } catch (err: any) {
        console.error('❌ Error en DELETE company:', err.message || err)
        return NextResponse.json(
            { error: 'Error al eliminar compañía: ' + err.message },
            { status: 500 }
        )
    }
}
