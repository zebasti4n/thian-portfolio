import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { locales } from '@/i18n';
import { Toaster } from 'react-hot-toast';
import { PermissionsProvider } from '@/lib/permissions';
import ClientLayoutEffects from '@/components/ClientLayoutEffects';
import { BrandingProvider } from '@/components/BrandingProvider';
import { getBrandingCssVariables } from '@/lib/branding';
import { getGlobalBranding } from '@/lib/server/system-branding';
import '@/app/globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
    const branding = await getGlobalBranding()
    const title = branding.appName
    const description = `${branding.appName} client portal`

    return {
        metadataBase: new URL('https://clientes.mt-agencia.com'),
        title: {
            default: title,
            template: `%s | ${title}`,
        },
        description,
        generator: title,
        icons: {
            icon: branding.logoUrl,
            shortcut: branding.logoUrl,
            apple: branding.logoUrl,
        },
        openGraph: {
            type: 'website',
            url: 'https://clientes.mt-agencia.com',
            siteName: title,
            title,
            description: 'Explore our ecosystem in one place.',
            locale: 'es_CO',
            images: [
                {
                    url: branding.logoUrl,
                    width: 1200,
                    height: 630,
                    alt: title,
                },
            ],
        },
        twitter: {
            card: 'summary_large_image',
            title,
            description: 'Manage your tickets and reports in one place.',
            images: [branding.logoUrl],
        },
        robots: { index: true, follow: true },
        alternates: { canonical: '/' },
    }
}

export function generateStaticParams() {
    return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
    children,
    params,
}: {
    children: React.ReactNode;
    params: Promise<{ locale: string }>;
}) {
    // Await params before accessing properties (Next.js 15 requirement)
    const { locale } = await params;
    const resolvedLocale = locale || 'en';

    // Validate locale
    if (!locales.some((item) => item === resolvedLocale)) {
        notFound();
    }

    // Fetch messages for the locale
    const messages = await getMessages({ locale: resolvedLocale });
    const branding = await getGlobalBranding()

    return (
        <html lang={resolvedLocale}>
            <body
                className={`${geistSans.variable} ${geistMono.variable} antialiased`}
                style={getBrandingCssVariables(branding)}
            >
                <BrandingProvider branding={branding}>
                    <NextIntlClientProvider locale={resolvedLocale} messages={messages}>
                        <PermissionsProvider>
                            <ClientLayoutEffects />
                            {children}
                        </PermissionsProvider>
                        <Toaster
                            position="top-right"
                            toastOptions={{
                                duration: 4000,
                                style: {
                                    background: '#fff',
                                    color: 'var(--brand-secondary)',
                                    border: '1px solid color-mix(in srgb, var(--brand-secondary) 14%, white)',
                                    borderRadius: '8px',
                                    boxShadow: 'var(--brand-shadow-soft)',
                                },
                            }}
                        />
                    </NextIntlClientProvider>
                </BrandingProvider>
            </body>
        </html>
    );
}
