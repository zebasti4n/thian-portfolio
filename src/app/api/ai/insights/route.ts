
import { NextResponse } from 'next/server'
import OpenAI from 'openai'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { resolveClientId } from '@/lib/utils/resolveClientId'

const CACHE_DURATION_DAYS = 7

export async function POST(req: Request) {
    try {
        const data = await req.json()
        const {
            web, ads, seo, social,
            domain, clientName,
            dateRange, clientId: rawClientId, forceRegenerate
        } = data

        // Resolve clientId to UUID if needed (handles company slugs like 'company_guido')
        const clientId = await resolveClientId(rawClientId)

        // If no clientId resolved, we can't cache but can still generate
        if (!clientId) {
            console.log('[AI Insights] No valid client ID, generating without cache')
            return await generateInsights(web, ads, seo, social, domain, clientName, dateRange)
        }

        // Check for cached insights (unless force regenerate)
        if (!forceRegenerate) {
            const cachedInsights = await getCachedInsights(clientId, dateRange)
            if (cachedInsights) {
                console.log(`[AI Insights] Returning cached insights for client ${clientId}`)
                return NextResponse.json({
                    ...cachedInsights.insights_json,
                    _cached: true,
                    _generatedAt: cachedInsights.generated_at
                })
            }
        }

        // Generate new insights
        const result = await generateInsights(web, ads, seo, social, domain, clientName, dateRange)
        const jsonData = await result.json()

        // Cache the result if successful
        if (result.ok && clientId) {
            await cacheInsights(clientId, dateRange, jsonData)
        }


        return NextResponse.json(jsonData)

    } catch (error: any) {
        console.error('AI Insights Error:', error)

        if (error?.status === 429) {
            return NextResponse.json(
                { error: 'Se ha excedido la cuota de IA. Intenta de nuevo más tarde.' },
                { status: 429 }
            )
        }

        return NextResponse.json(
            { error: 'Failed to generate insights' },
            { status: 500 }
        )
    }
}

async function getCachedInsights(clientId: string, dateRange: string) {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - CACHE_DURATION_DAYS)

    const { data, error } = await supabaseAdmin
        .from('ai_insights_cache')
        .select('insights_json, generated_at')
        .eq('client_id', clientId)
        .eq('date_range', dateRange)
        .gte('generated_at', cutoffDate.toISOString())
        .order('generated_at', { ascending: false })
        .limit(1)
        .single()

    if (error || !data) return null
    return data
}

async function cacheInsights(clientId: string, dateRange: string, insights: any) {
    const { error } = await supabaseAdmin
        .from('ai_insights_cache')
        .upsert({
            client_id: clientId,
            date_range: dateRange,
            insights_json: insights,
            generated_at: new Date().toISOString()
        }, {
            onConflict: 'client_id,date_range'
        })

    if (error) {
        console.error('Failed to cache insights:', error)
    }
}

async function generateInsights(
    web: any,
    ads: any,
    seo: any,
    social: any,
    domain: string | null,
    clientName: string | null,
    dateRange: string
) {
    const apiKey = process.env.OPENAI_API_KEY

    if (!apiKey) {
        return NextResponse.json(
            { error: 'OPENAI_API_KEY is not configured' },
            { status: 500 }
        )
    }

    const openai = new OpenAI({ apiKey })

    // Extract top 2 keywords from SEO data for competitor analysis
    const topKeywords = seo?.queries?.slice(0, 2).map((q: any) => q.keys?.[0] || q.query).filter(Boolean) || []

    const prompt = `
        Actúa como un Analista de Marketing Digital Senior. Analiza los siguientes datos de rendimiento para el periodo: ${dateRange}.
        
        INFORMACIÓN DEL CLIENTE:
        - Nombre: ${clientName || 'No especificado'}
        - Dominio: ${domain || 'No especificado'}
        - Palabras clave principales: ${topKeywords.join(', ') || 'No disponibles'}
        
        DATOS WEB (Google Analytics 4):
        ${JSON.stringify(web, null, 2)}
        
        DATOS SEO (Search Console):
        ${JSON.stringify(seo, null, 2)}
        
        DATOS ADS (Meta Ads):
        ${JSON.stringify(ads, null, 2)}
        
        DATOS REDES SOCIALES (Meta - Facebook/Instagram):
        ${JSON.stringify(social, null, 2)}
        
        Genera un reporte conciso y estratégico en formato JSON con la siguiente estructura estrictamente (no incluyas markdown, solo el JSON):
        
        {
            "summary": "Resumen ejecutivo de 2-3 líneas sobre el rendimiento general.",
            "highlights": [
                { "title": "Título corto", "value": "Valor métrico", "description": "Por qué es un logro importante", "trend": "up" | "down" | "neutral" }
            ],
            "alerts": [
                { "title": "Inquietud/Problema", "severity": "high" | "medium", "description": "Qué está fallando y por qué es crítico" }
            ],
            "recommendations": [
                { "title": "Acción sugerida", "description": "Cómo implementarlo y qué impacto se espera" }
            ],
            "llmVisibility": {
                "score": 0-100,
                "analysis": "Análisis de cómo el dominio está posicionado para aparecer en respuestas de LLMs (ChatGPT, Copilot, Claude, Gemini)",
                "strengths": ["Fortalezas del contenido para ser citado por IA"],
                "improvements": ["Mejoras para aumentar visibilidad en respuestas de IA"]
            },
            "seoKeywords": {
                "toOptimize": [
                    { "keyword": "palabra clave", "currentPosition": 5, "action": "Qué hacer para mejorar", "potential": "high" | "medium" }
                ],
                "opportunities": [
                    { "keyword": "nueva palabra clave", "reason": "Por qué es una oportunidad" }
                ],
                "contentGaps": ["Temas sin cubrir que deberían tener contenido"]
            },
            "socialInsights": {
                "summary": "Resumen del rendimiento en redes sociales",
                "bestPerformingContent": "Tipo de contenido con mejor engagement",
                "postingRecommendations": ["Recomendaciones de horarios y frecuencia"],
                "contentIdeas": ["Ideas de contenido basadas en el rendimiento"]
            },
            "competitorAnalysis": {
                "identifiedCompetitors": ["Competidor 1", "Competidor 2", "Competidor 3"],
                "ourStrengths": ["Lo que hacemos mejor que ellos"],
                "theirStrengths": ["Lo que hacen mejor que nosotros"],
                "opportunityGaps": ["Oportunidades que no estamos aprovechando"],
                "actionPlan": ["Acciones específicas para superar a los competidores"]
            }
        }
        
        Reglas:
        1. Sé específico con los números y métricas reales de los datos.
        2. Prioriza insights que combinen múltiples canales.
        3. Para llmVisibility: analiza si el contenido está estructurado para SEO semántico, tiene autoridad E-E-A-T, y usa formatos que los LLMs favorecen.
        4. Para seoKeywords: usa los datos de Search Console para identificar keywords en posiciones 4-10 (fáciles de mejorar) y keywords con alto CTR potencial.
        5. Para competitorAnalysis: identifica competidores basándote en las palabras clave principales: "${topKeywords.join('", "')}". Infiere competidores lógicos del sector.
        6. Si faltan datos de algún canal, basa el análisis en lo disponible.
        7. Idioma: Español.
    `

    const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
            { role: "system", content: "Eres un analista de marketing digital experto con conocimiento profundo de SEO, publicidad digital, redes sociales y optimización para motores de IA. Responde SOLO con JSON válido, sin markdown ni explicaciones adicionales." },
            { role: "user", content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 4000,
        response_format: { type: "json_object" }
    })

    const text = completion.choices[0]?.message?.content || '{}'

    try {
        const jsonParams = JSON.parse(text)
        return NextResponse.json(jsonParams)
    } catch (e) {
        console.error('Failed to parse OpenAI response:', text)
        return NextResponse.json(
            { error: 'Failed to parse AI response' },
            { status: 500 }
        )
    }
}

