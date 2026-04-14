import { supabaseAdmin } from '@/lib/supabase/admin'
import OpenAI from 'openai'

const CACHE_DURATION_DAYS = 30

export interface BenchmarkResult {
    leadEffectiveRate: number
    closeRate: number
    sourceSummary?: string
}

/**
 * Get industry benchmark conversion rates for a given sector/country.
 * First checks cached values in `ai_benchmarks_cache`, then calls OpenAI if not cached.
 */
export async function getIndustryBenchmarks(sector: string, country: string = 'Global'): Promise<BenchmarkResult | null> {
    try {
        // 1. Check cache first
        const cutoffDate = new Date()
        cutoffDate.setDate(cutoffDate.getDate() - CACHE_DURATION_DAYS)

        const { data: cached } = await supabaseAdmin
            .from('ai_benchmarks_cache')
            .select('lead_effective_rate, close_rate, source_summary')
            .eq('sector', sector)
            .eq('country', country)
            .gte('generated_at', cutoffDate.toISOString())
            .order('generated_at', { ascending: false })
            .limit(1)
            .maybeSingle()

        if (cached) {
            console.log(`[AI Benchmarks] Cache hit for ${sector}/${country}`)
            return {
                leadEffectiveRate: parseFloat(cached.lead_effective_rate),
                closeRate: parseFloat(cached.close_rate),
                sourceSummary: cached.source_summary
            }
        }

        // 2. Generate via OpenAI
        const apiKey = process.env.OPENAI_API_KEY
        if (!apiKey) {
            console.warn('[AI Benchmarks] No OPENAI_API_KEY configured')
            return null
        }

        console.log(`[AI Benchmarks] Generating for ${sector}/${country}...`)

        const openai = new OpenAI({ apiKey })

        const prompt = `Actúa como analista de benchmarks comerciales y marketing digital.
Para la industria "${sector}" en ${country} (si no hay datos regionales, usa global), encuentra en fuentes confiables y verificables los promedios más recientes disponibles de:

1. Tasa de leads efectivos (%): porcentaje de leads digitales que responden cuando se les contacta (contact rate / reached / connected).
2. Tasa de cierre (%) sobre esos leads efectivos: porcentaje de esos leads que terminan en venta/contrato.

Requisitos obligatorios:
- Usa únicamente reportes de benchmark y estudios de entidades reconocidas (CRM/plataformas como Salesforce, HubSpot, Microsoft, LinkedIn, Google; firmas como Gartner, Forrester, McKinsey, Bain; consultoras especializadas o estudios con metodología clara).
- Prioriza datos publicados en los últimos 24 meses (si no existen, amplía hasta 5 años e indícalo).
- Si no existe exactamente la métrica "lead que responde", usa el indicador más cercano (contacted/reached/connected).

Responde SOLO en JSON con esta estructura exacta:
{
    "leadEffectiveRate": 0.XX,
    "closeRate": 0.XX,
    "sourceSummary": "Breve resumen de las fuentes y estudios utilizados (máximo 200 caracteres)"
}

Los valores deben ser decimales entre 0 y 1 (ej: 0.35 = 35%).`

        const completion = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
                {
                    role: "system",
                    content: "Eres un analista de benchmarks B2B con acceso a estudios de industria. Responde SOLO con JSON válido, sin markdown ni explicaciones adicionales."
                },
                { role: "user", content: prompt }
            ],
            temperature: 0.3,
            max_tokens: 500,
            response_format: { type: "json_object" }
        })

        const text = completion.choices[0]?.message?.content || '{}'
        const result = JSON.parse(text)

        if (!result.leadEffectiveRate || !result.closeRate) {
            console.warn('[AI Benchmarks] Invalid AI response:', result)
            return null
        }

        // 3. Cache the result
        await supabaseAdmin
            .from('ai_benchmarks_cache')
            .upsert({
                sector,
                country,
                lead_effective_rate: result.leadEffectiveRate,
                close_rate: result.closeRate,
                source_summary: result.sourceSummary || '',
                generated_at: new Date().toISOString()
            }, {
                onConflict: 'sector,country'
            })

        console.log(`[AI Benchmarks] Cached: leadRate=${result.leadEffectiveRate}, closeRate=${result.closeRate}`)

        return {
            leadEffectiveRate: result.leadEffectiveRate,
            closeRate: result.closeRate,
            sourceSummary: result.sourceSummary
        }

    } catch (error) {
        console.error('[AI Benchmarks] Error:', error)
        return null
    }
}
