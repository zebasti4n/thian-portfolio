'use client'

import React, { useState } from 'react'
import { toast } from 'react-hot-toast'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useRouter } from 'next/navigation'

export default function ChangePasswordPage() {
  const t = useTranslations('auth.changePassword')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      toast.error(t('errors.passwordMismatch'))
      return
    }

    try {
      setLoading(true)
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ currentPassword, newPassword }),
      })

      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error)

      toast.success(t('success'))
      router.push('/dashboard')
    } catch (err: any) {
      toast.error(err.message || t('errors.changeFailed'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex justify-center items-center min-h-screen bg-gray-50">
      <form
        onSubmit={handleSubmit}
        className="bg-white shadow-md rounded-xl p-8 w-[400px]"
      >
        <h2 className="text-2xl font-bold text-center mb-6 text-gray-800">
          {t('title')}
        </h2>

        <label className="text-sm text-gray-600 font-medium">{t('currentPassword')}</label>
        <Input
          type="password"
          placeholder={t('currentPasswordPlaceholder')}
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="mb-4"
          required
        />

        <label className="text-sm text-gray-600 font-medium">{t('newPassword')}</label>
        <Input
          type="password"
          placeholder={t('newPasswordPlaceholder')}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="mb-4"
          required
        />

        <label className="text-sm text-gray-600 font-medium">{t('confirmPassword')}</label>
        <Input
          type="password"
          placeholder={t('confirmPasswordPlaceholder')}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="mb-6"
          required
        />

        <Button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold"
        >
          {loading ? t('submitting') : t('submit')}
        </Button>
      </form>
    </div>
  )
}