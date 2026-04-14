import { NextRequest, NextResponse } from 'next/server'
import { getIndustryBenchmarks } from '@/lib/ai/benchmarks'

export async function POST(req: NextRequest) {
    try {
        const { sector, country = 'Global' } = await req.json()

        if (!sector) {
            return NextResponse.json({ error: 'sector is required' }, { status: 400 })
        }

        const result = await getIndustryBenchmarks(sector, country)

        if (!result) {
            return NextResponse.json({ error: 'Failed to fetch benchmarks' }, { status: 500 })
        }

        return NextResponse.json(result)

    } catch (error: any) {
        console.error('AI Benchmarks API Error:', error)

        if (error?.status === 429) {
            return NextResponse.json(
                { error: 'Se ha excedido la cuota de IA. Intenta de nuevo más tarde.' },
                { status: 429 }
            )
        }

        return NextResponse.json(
            { error: error.message || 'Failed to fetch benchmarks' },
            { status: 500 }
        )
    }
}
