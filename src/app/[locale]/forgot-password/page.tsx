'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://api.mt-agencia.com'
    : 'http://localhost:3001')

export default function ForgotPasswordPage() {
  const t = useTranslations('auth.forgotPassword')
  const tErrors = useTranslations('auth.login.errors')
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const res = await fetch(`${API_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
        credentials: 'include',
      })

      const ct = res.headers.get('content-type') || ''
      const data = ct.includes('application/json') ? await res.json() : {}

      if (!res.ok || !data?.success) {
        setError(data?.error || t('errors.sendFailed'))
      } else {
        setSent(true)
      }
    } catch {
      setError(tErrors('connectionError'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white shadow-md rounded-2xl p-8 w-full max-w-[420px]"
      >
        <h1 className="text-2xl font-bold mb-6 text-center text-gray-800">
          {t('title')}
        </h1>

        {sent ? (
          <div className="text-center text-green-600">
            <p>{t('successMessage')}</p>
            <p className="mt-2"><b>{email}</b></p>
            <p className="mt-2 text-sm">{t('checkInbox')}</p>
          </div>
        ) : (
          <>
            <label className="block text-sm font-medium text-gray-700">
              {t('emailLabel')}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border mt-1 p-2 rounded-md focus:outline-none focus:ring focus:ring-blue-200 mb-4"
              placeholder={t('emailPlaceholder')}
              required
            />

            {error && (
              <div className="text-red-500 text-sm mb-3 text-center">{error}</div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded-md transition ${loading ? 'opacity-70 cursor-not-allowed' : ''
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
