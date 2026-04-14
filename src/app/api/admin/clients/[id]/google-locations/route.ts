import { NextRequest, NextResponse } from 'next/server'
import { getBusinessLocations } from '@/lib/google/business'

export async function GET(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id: clientId } = await context.params

        if (!clientId) {
            return NextResponse.json({ error: 'Client ID required' }, { status: 400 })
        }

        const result = await getBusinessLocations(clientId)

        if ('error' in result) {
            return NextResponse.json({ error: result.error }, { status: 400 })
        }

        return NextResponse.json({
            locations: result.locations,
            accountName: result.accountName
        })

    } catch (error) {
        console.error('API Error:', error)
        return NextResponse.json({
            error: 'Internal Server Error'
        }, { status: 500 })
    }
}
