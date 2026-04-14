import { NextRequest, NextResponse } from 'next/server'
import { processBudgetExecutionAlerts } from '@/lib/server/budget-execution-alerts'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const clientIdsParam = req.nextUrl.searchParams.get('clientIds') || ''
    const forceParam = (req.nextUrl.searchParams.get('force') || '').toLowerCase()
    const forceDispatch = forceParam === '1' || forceParam === 'true' || forceParam === 'yes'
    const debugParam = (req.nextUrl.searchParams.get('debug') || '').toLowerCase()
    const includeDebug = debugParam === '1' || debugParam === 'true' || debugParam === 'yes'
    const clientIds = clientIdsParam
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean)

    const result = await processBudgetExecutionAlerts({ clientIds, forceDispatch, includeDebug })
    return NextResponse.json(result)
  } catch (error: any) {
    console.error('[check-budget-execution] error:', error)
    return NextResponse.json(
      { success: false, error: error?.message || 'Internal server error' },
      { status: 500 }
    )
  }
}
