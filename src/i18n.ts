import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';

// Supported locales
export const locales = ['en', 'es'] as const;
export type Locale = (typeof locales)[number];

// Default locale (Spanish)
export const defaultLocale: Locale = 'es';

export default getRequestConfig(async ({ requestLocale }) => {
    // Get the locale from the request
    let locale = await requestLocale;

    // Fallback to default if not provided
    if (!locale || !locales.includes(locale as Locale)) {
        locale = defaultLocale;
    }

    return {
        locale,
        messages: (await import(`../messages/${locale}.json`)).default,
    };
});
