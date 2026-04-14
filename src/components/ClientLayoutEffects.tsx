'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useRouter, usePathname } from 'next/navigation'

export default function ClientLayoutEffects() {
  const router = useRouter()
  const pathname = usePathname()
  const [languageChecked, setLanguageChecked] = useState(false)

  useEffect(() => {
    // Check user language preference on mount
    const checkUserLanguagePreference = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        
        if (user) {
          const response = await fetch('/api/user/profile')
          if (response.ok) {
            const profileData = await response.json()
            const userLanguage = profileData.user?.language || profileData.language || 'es'
            
            // Extract current locale from pathname (e.g., /es/dashboard or /en/dashboard)
            const pathLocale = pathname.split('/')[1]
            
            // If user's preferred language doesn't match the current URL locale, redirect
            if (userLanguage && pathLocale && userLanguage !== pathLocale) {
              console.log(`🌐 Rediriendo usuario a idioma preferido: ${userLanguage} (actual: ${pathLocale})`)
              const newPath = pathname.replace(`/${pathLocale}/`, `/${userLanguage}/`)
              router.push(newPath)
              return
            }
          }
        }
      } catch (error) {
        console.error('Error checking language preference:', error)
      } finally {
        setLanguageChecked(true)
      }
    }

    checkUserLanguagePreference()
  }, []) // Only run once on mount

  useEffect(() => {
    if (!languageChecked) return

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        router.push('/login')
      }
    })

    const handleBlurOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement

      if ((document.body as any)?.dataset?.rsOpen === '1') return

      if (
        target.closest('.react-select__control') ||
        target.closest('.react-select__menu') ||
        target.closest('.react-select__option') ||
        target.closest('[role="listbox"]') ||
        target.closest('[role="option"]') ||
        target.className?.toString().includes('react-select')
      ) {
        return
      }

      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
        const active = document.activeElement as HTMLElement
        if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
          active.blur()
          setTimeout(() => {
            window.scrollTo(0, window.scrollY)
            document.body.focus()
          }, 50)
        }
      }
    }

    document.addEventListener('click', handleBlurOutside)
    document.addEventListener('touchstart', handleBlurOutside)

    return () => {
      document.removeEventListener('click', handleBlurOutside)
      document.removeEventListener('touchstart', handleBlurOutside)
      subscription.unsubscribe()
    }
  }, [router])

  return null
}