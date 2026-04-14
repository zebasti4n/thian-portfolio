'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

export default function ResetPasswordPage() {
  const t = useTranslations('auth.resetPassword')
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    // 1. Intentar obtener tokens del HASH (flujo nativo de Supabase)
    const hash = window.location.hash.substring(1)
    const hashParams = new URLSearchParams(hash)
    const access_token = hashParams.get('access_token')
    const refresh_token = hashParams.get('refresh_token')

    // 2. Intentar obtener token_hash de la QUERY (nuestro flujo custom)
    const searchParams = new URLSearchParams(window.location.search)
    const token_hash = searchParams.get('token_hash')

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    if (token_hash) {
      // ✅ Flujo con token_hash (no expira al pre-click)
      supabase.auth
        .verifyOtp({ token_hash, type: 'recovery' })
        .then(({ error }) => {
          if (error) setError(error.message)
          else setReady(true)
        })
    }
    else if (access_token && refresh_token) {
      // ✅ Flujo con tokens en el hash (redirección directa)
      supabase.auth
        .setSession({ access_token, refresh_token })
        .then(({ error }) => {
          if (error) setError(error.message)
          else setReady(true)
        })
    } else {
      setError('Enlace inválido o expirado.')
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) return setError(t('errors.minLength'))
    if (password !== confirm) return setError(t('errors.passwordMismatch'))
    setError(null)
    setLoading(true)
    try {
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      )
      const { error } = await supabase.auth.updateUser({ password })
      if (error) {
        setError(error.message)
      } else {
        setDone(true)
        setTimeout(() => router.push('/login'), 1800)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
      <form onSubmit={handleSubmit} className="dashboard-card w-full max-w-[420px] p-8">
        <h1 className="mb-6 text-center text-2xl font-bold text-foreground">{t('title')}</h1>

        {!ready ? (
          <p className="text-center text-muted-foreground">{t('validating')}</p>
        ) : done ? (
          <p className="text-center text-green-600">{t('success')}</p>
        ) : (
          <>
            <label className="block text-sm font-medium text-foreground">{t('newPassword')}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="brand-field mb-4 mt-1 w-full rounded-md p-2"
              placeholder="••••••••"
              required
            />

            <label className="block text-sm font-medium text-foreground">{t('confirmPassword')}</label>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="brand-field mb-4 mt-1 w-full rounded-md p-2"
              placeholder="••••••••"
              required
            />

            {error && <div className="text-red-500 text-sm mb-3">{error}</div>}

            <button
              type="submit"
              disabled={loading}
              className={`brand-anchor w-full rounded-md py-2 font-semibold transition ${loading ? 'cursor-not-allowed opacity-70' : ''
                }`}
            >
              {loading ? t('submitting') : t('submit')}
            </button>
          </>
        )}
      </form>
    </div>
  )
}
