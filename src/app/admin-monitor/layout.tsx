import type { Metadata } from 'next'

import { getBrandingCssVariables, DEFAULT_GLOBAL_BRANDING } from '@/lib/branding'
import { getGlobalBranding } from '@/lib/server/system-branding'
import '@/app/globals.css'

export async function generateMetadata(): Promise<Metadata> {
    const branding = await getGlobalBranding().catch(() => DEFAULT_GLOBAL_BRANDING)

    return {
        title: `Admin Monitor | ${branding.appName}`,
        description: `Monitoreo interno de actividad para ${branding.appName}`,
        icons: {
            icon: branding.logoUrl,
            shortcut: branding.logoUrl,
            apple: branding.logoUrl,
        },
    }
}

export default async function AdminMonitorLayout({
    children,
}: {
    children: React.ReactNode
}) {
    const branding = await getGlobalBranding().catch(() => DEFAULT_GLOBAL_BRANDING)

    return (
        <html lang="es">
            <body className="antialiased" style={getBrandingCssVariables(branding)}>
                {children}
            </body>
        </html>
    )
}
