
import { NextResponse } from 'next/server'
import OpenAI from 'openai'
import { resolveClientId } from '@/lib/utils/resolveClientId'

export async function POST(req: Request) {
    try {
        const { messages, companyId, context } = await req.json()

        if (!messages || !Array.isArray(messages)) {
            return NextResponse.json({ error: 'Messages are required' }, { status: 400 })
        }

        const apiKey = process.env.OPENAI_API_KEY
        if (!apiKey) {
            return NextResponse.json({ error: 'AI key not configured' }, { status: 500 })
        }

        const openai = new OpenAI({ apiKey })

        // Extract context for the system prompt
        const systemPrompt = `
            Eres el Asistente AI de ScaleHackerLab, un experto en analítica digital y marketing.
            Tu objetivo es ayudar al usuario a entender sus métricas de rendimiento (Web, SEO, Ads, Social).
            
            CONTEXTO ACTUAL:
            ${JSON.stringify(context || {}, null, 2)}
            
            REGLAS:
            1. Responde de forma profesional, concisa y basada en datos.
            2. Si te preguntan algo sobre los datos, usa el contexto proporcionado.
            3. Si no tienes datos suficientes para responder algo específico, menciónalo honestamente.
            4. Usa un tono motivador y estratégico.
            5. Mantén las respuestas en español.
            6. Puedes usar Markdown para dar formato a las respuestas (negritas, listas, tablas pequeñas).
        `

        const response = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
                { role: "system", content: systemPrompt },
                ...messages
            ],
            temperature: 0.7,
            max_tokens: 1000,
        })

        const reply = response.choices[0]?.message?.content || 'No pude generar una respuesta.'

        return NextResponse.json({ reply })

    } catch (error: any) {
        console.error('AI Chat Error:', error)
        return NextResponse.json({ error: 'Failed to communicate with AI' }, { status: 500 })
    }
}
