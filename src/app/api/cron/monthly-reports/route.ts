import { NextRequest, NextResponse } from 'next/server'
import { processMonthlyReports } from '@/lib/server/monthly-reports'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 300

export async function GET(request: NextRequest) {
    try {
        const authHeader = request.headers.get('authorization')
        const cronSecret = process.env.CRON_SECRET

        if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const { searchParams } = new URL(request.url)
        const clientId = searchParams.get('clientId') || searchParams.get('client_id')
        const force = searchParams.get('force') === '1' || searchParams.get('force') === 'true'
        const allowAnyDay = searchParams.get('allowAnyDay') === '1' || searchParams.get('allowAnyDay') === 'true'
        const testEmail = searchParams.get('testEmail') || searchParams.get('test_email')

        const result = await processMonthlyReports({
            clientIds: clientId ? [clientId] : undefined,
            forceDispatch: force,
            dayOverride: allowAnyDay,
            recipientOverride: testEmail,
        })

        return NextResponse.json(result)
    } catch (error) {
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Internal server error' },
            { status: 500 }
        )
    }
}
