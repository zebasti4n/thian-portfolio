'use client'

import { useLocale } from 'next-intl'
import { usePathname, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Globe } from 'lucide-react'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const languages = [
    { code: 'en', name: 'English', flag: '🇺🇸' },
    { code: 'es', name: 'Español', flag: '🇪🇸' },
]

export default function LanguageSwitcher() {
    const locale = useLocale()
    const router = useRouter()
    const pathname = usePathname()
    const switchLanguage = async (newLocale: string) => {
        if (newLocale === locale) return

        try {
            // Save language preference to user profile
            const updateResponse = await fetch('/api/user/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ language: newLocale })
            })

            if (!updateResponse.ok) {
                console.error('Error saving language preference:', updateResponse.status)
            } else {
                console.log(`✅ Idioma guardado en perfil: ${newLocale}`)
            }
        } catch (error) {
            console.error('Error saving language preference:', error)
        }

        // Get the current pathname without any locale prefix
        let pathWithoutLocale = pathname

        // Remove /en or /es from the beginning if present
        if (pathname.startsWith('/en/') || pathname.startsWith('/es/')) {
            pathWithoutLocale = pathname.substring(3) // Remove '/en' or '/es'
        } else if (pathname === '/en' || pathname === '/es') {
            pathWithoutLocale = '/'
        }

        // Ensure path starts with /
        if (!pathWithoutLocale.startsWith('/')) {
            pathWithoutLocale = '/' + pathWithoutLocale
        }

        // Build new path with locale prefix (always include for both languages)
        const newPath = `/${newLocale}${pathWithoutLocale}`

        console.log('Switching language:', { from: locale, to: newLocale, currentPath: pathname, newPath })

        router.push(newPath)
    }

    const currentLanguage = languages.find(lang => lang.code === locale) || languages[0]

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 border-border hover:bg-accent/60"
                >
                    <Globe className="h-4 w-4" />
                    <span className="hidden sm:inline">{currentLanguage.flag} {currentLanguage.name}</span>
                    <span className="sm:hidden">{currentLanguage.flag}</span>
                </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-40">
                {languages.map((lang) => (
                    <DropdownMenuItem
                        key={lang.code}
                        onClick={() => switchLanguage(lang.code)}
                        className={`cursor-pointer ${locale === lang.code ? 'bg-accent font-semibold' : ''
                            }`}
                    >
                        <span className="mr-2">{lang.flag}</span>
                        {lang.name}
                        {locale === lang.code && (
                            <span className="ml-auto text-primary">✓</span>
                        )}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
