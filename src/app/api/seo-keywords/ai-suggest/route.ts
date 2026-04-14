import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getUserFromRequest } from '@/lib/supabase/server'
import OpenAI from 'openai'

export const dynamic = 'force-dynamic'

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
)

function getPreviousMonthPeriod(): { year: number; month: number } {
    const now = new Date()
    const d = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

async function resolveClientId(clientId: string): Promise<string> {
    const { data: direct } = await supabase
        .from('clients')
        .select('id')
        .eq('id', clientId)
        .maybeSingle()
    if (direct) return direct.id

    const { data: byCompany } = await supabase
        .from('clients')
        .select('id')
        .eq('company_id', clientId)
        .maybeSingle()
    if (byCompany) return byCompany.id

    return clientId
}

/**
 * POST /api/seo-keywords/ai-suggest
 * Body: { client_id, period_year?, period_month? }
 * Generates 5 AI keyword suggestions for the given client and period.
 * Defaults to the previous month if no period is provided.
 */
export async function POST(req: NextRequest) {
    try {
        const user = await getUserFromRequest()
        if (!user) {
            return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
        }

        // Verify admin
        const { data: userData } = await supabase
            .from('users')
            .select('user_type')
            .eq('id', user.id)
            .maybeSingle()

        const isAdmin = userData?.user_type === 'admin' || userData?.user_type === 'administrador'
        if (!isAdmin) {
            return NextResponse.json({ error: 'Solo administradores' }, { status: 403 })
        }

        const body = await req.json()
        const { client_id } = body

        if (!client_id) {
            return NextResponse.json({ error: 'client_id requerido' }, { status: 400 })
        }

        // Period — default to previous month
        const prev = getPreviousMonthPeriod()
        const periodYear: number = body.period_year ? parseInt(body.period_year) : prev.year
        const periodMonth: number = body.period_month ? parseInt(body.period_month) : prev.month

        // Resolve client (supports both client_id and company_id)
        const resolvedClientId = await resolveClientId(client_id)

        // Get client info (domain + name)
        const { data: client } = await supabase
            .from('clients')
            .select('id, name, gsc_domain, website')
            .eq('id', resolvedClientId)
            .maybeSingle()

        if (!client) {
            return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 })
        }

        // Get existing keywords for this client in this period
        const { data: existingKeywords } = await supabase
            .from('client_seo_keywords')
            .select('keyword, source')
            .eq('client_id', resolvedClientId)
            .eq('period_year', periodYear)
            .eq('period_month', periodMonth)

        const manualKeywords = (existingKeywords || [])
            .filter(k => k.source === 'manual')
            .map(k => k.keyword)

        // Remove old AI suggestions for this period before generating new ones
        await supabase
            .from('client_seo_keywords')
            .delete()
            .eq('client_id', resolvedClientId)
            .eq('period_year', periodYear)
            .eq('period_month', periodMonth)
            .eq('source', 'ai_suggested')

        // Call OpenAI
        const apiKey = process.env.OPENAI_API_KEY
        if (!apiKey) {
            return NextResponse.json({ error: 'OPENAI_API_KEY no configurada' }, { status: 500 })
        }

        const openai = new OpenAI({ apiKey })
        const domain = client.gsc_domain || client.website || client.name

        const prompt = `Eres un experto en SEO. Un cliente tiene el sitio web "${domain}" (empresa: "${client.name}").

${manualKeywords.length > 0
            ? `Sus palabras clave actuales trabajadas son:\n${manualKeywords.map((k, i) => `${i + 1}. ${k}`).join('\n')}`
            : 'No tiene palabras clave definidas aún.'
        }

Sugiere exactamente 5 palabras clave adicionales que podrían mejorar su tráfico orgánico. Deben ser:
- Relevantes para su industria/negocio
- Con volumen de búsqueda potencial
- Diferentes a las ya existentes
- Mix de long-tail y short-tail keywords
- En español (o inglés si el dominio es en inglés)

Responde SOLO con un JSON array de 5 strings, sin explicación. Ejemplo: ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"]`

        const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.7,
            max_tokens: 300,
        })

        const text = completion.choices[0]?.message?.content?.trim() || '[]'

        let suggestedKeywords: string[] = []
        try {
            const jsonMatch = text.match(/\[[\s\S]*\]/)
            if (jsonMatch) {
                suggestedKeywords = JSON.parse(jsonMatch[0])
            }
        } catch (parseError) {
            console.error('Failed to parse OpenAI response:', text)
            return NextResponse.json({ error: 'Error procesando sugerencias de IA' }, { status: 500 })
        }

        // Filter duplicates against manual keywords
        suggestedKeywords = suggestedKeywords
            .filter(k => typeof k === 'string' && k.trim())
            .map(k => k.trim())
            .filter(k => !manualKeywords.some(existing =>
                existing.toLowerCase() === k.toLowerCase()
            ))
            .slice(0, 5)

        // Insert AI suggestions for this period
        if (suggestedKeywords.length > 0) {
            const rows = suggestedKeywords.map(keyword => ({
                client_id: resolvedClientId,
                keyword,
                source: 'ai_suggested',
                status: 'active',
                notes: 'Sugerida por IA',
                created_by: user.id,
                period_year: periodYear,
                period_month: periodMonth,
            }))

            const { error: insertError } = await supabase
                .from('client_seo_keywords')
                .insert(rows)

            if (insertError) throw insertError
        }

        // Return updated list for this period
        const { data: updatedKeywords } = await supabase
            .from('client_seo_keywords')
            .select('*')
            .eq('client_id', resolvedClientId)
            .eq('period_year', periodYear)
            .eq('period_month', periodMonth)
            .order('source', { ascending: true })
            .order('created_at', { ascending: true })

        return NextResponse.json({
            success: true,
            suggested: suggestedKeywords,
            keywords: updatedKeywords || [],
            period: { year: periodYear, month: periodMonth }
        })
    } catch (err: any) {
        console.error('Error generating AI SEO suggestions:', err)
        return NextResponse.json({ error: err.message }, { status: 500 })
    }
}
