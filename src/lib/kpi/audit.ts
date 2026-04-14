import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export type AuditAction =
    | 'quarter_created'
    | 'quarter_proposed'
    | 'agency_approved'
    | 'client_approved'
    | 'quarter_rejected'
    | 'targets_modified'
    | 'actuals_updated'
    | 'auto_fill_run'

/**
 * Log a KPI audit event.
 * Non-blocking: errors are logged but don't break the caller.
 */
export async function logKpiAudit(
    quarterId: string,
    action: AuditAction,
    userId?: string | null,
    userEmail?: string | null,
    details?: Record<string, any>
): Promise<void> {
    try {
        await supabase.from('kpi_audit_log').insert({
            quarter_id: quarterId,
            action,
            user_id: userId || null,
            user_email: userEmail || null,
            details: details || {}
        })
    } catch (err) {
        console.error('[KPI Audit] Failed to log event:', err)
    }
}
