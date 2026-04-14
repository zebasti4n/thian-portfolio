const { Client } = require('pg')
require('dotenv').config({ path: '.env.local' })

const useCases = [
    {
        category: 'ADS',
        subcategory: 'GOOGLE ADS',
        items: [
            { label: 'Requiero generar campaña paga en Google Ads', priorities: ['ALTA', 'MEDIA'] },
            { label: 'Requiero información sobre una campaña en Google Ads', priorities: ['MEDIA'] },
            { label: 'Requiero pausar o activar campaña en Google Ads', priorities: ['URGENTE', 'ALTA'] }
        ]
    },
    {
        category: 'ADS',
        subcategory: 'SOCIAL ADS',
        items: [
            { label: 'Requiero generar campaña paga en Meta Ads', priorities: ['ALTA', 'MEDIA'] },
            { label: 'Requiero generar campaña paga en TikTok Ads', priorities: ['ALTA', 'MEDIA'] },
            { label: 'Requiero información sobre pauta en redes sociales', priorities: ['MEDIA'] }
        ]
    },
    {
        category: 'SERVICIOS WEB',
        subcategory: 'SOPORTE TÉCNICO',
        items: [
            { label: 'Requiero resolver una duda técnica', priorities: ['MEDIA'] },
            { label: 'Requiero soporte por caída del sitio web', priorities: ['URGENTE'] },
            { label: 'Requiero soporte por error en formulario', priorities: ['ALTA'] }
        ]
    },
    {
        category: 'SERVICIOS WEB',
        subcategory: 'WEB MASTER',
        items: [
            { label: 'Requiero actualizar un texto en mi Página Web', priorities: ['MEDIA', 'BAJA'] },
            { label: 'Requiero subir un nuevo banner o imagen', priorities: ['MEDIA'] },
            { label: 'Requiero crear una nueva sección en la web', priorities: ['ALTA', 'MEDIA'] }
        ]
    },
    {
        category: 'CONTENIDO',
        subcategory: 'CONTENIDO BRAND MARKETING',
        items: [
            { label: 'Requiero aprobación de grilla de contenido', priorities: ['MEDIA'] },
            { label: 'Requiero ajuste en diseño gráfico', priorities: ['MEDIA'] },
            { label: 'Requiero propuesta de copy para redes', priorities: ['MEDIA'] }
        ]
    }
]

async function populate() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    })
    try {
        await client.connect()
        console.log('Connected to DB')

        for (const uc of useCases) {
            console.log(`Processing ${uc.category} / ${uc.subcategory}...`)
            const json = JSON.stringify(uc.items)

            // Update ALL components matching the category and subcategory
            const res = await client.query(
                `UPDATE service_components 
                 SET support_use_cases = $1 
                 WHERE LOWER(category) = LOWER($2) AND LOWER(subcategory) = LOWER($3)`,
                [json, uc.category, uc.subcategory]
            )
            console.log(`Updated ${res.rowCount} components.`)
        }
    } catch (e) {
        console.error(e)
    } finally {
        await client.end()
    }
}
populate()
