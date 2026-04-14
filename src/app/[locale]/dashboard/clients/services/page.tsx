'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale } from 'next-intl'

interface UserModel {
  id: string
  email: string
  name: string
  role: string
  companyId: string
  companyName?: string
}

export default function ClientServicesPage() {
  const router = useRouter()
  const locale = useLocale()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchAndRedirect = async () => {
      try {
        // Get current user info
        const res = await fetch('/api/auth/me')
        if (!res.ok) {
          throw new Error('No se pudo obtener la información del usuario')
        }
        
        const data = await res.json()
        const user: UserModel = data.user
        
        // If user is a client and has a clientId, redirect to their client detail page
        // Note: clientId is stored in the response, not companyId for routing purposes
        if (user.id) {
          // Try to get client_id from the user object returned by /api/auth/me
          // If /api/auth/me returns client_id, use it; otherwise use companyId as fallback
          const clientId = (data.user as any).client_id || user.companyId
          
          if (clientId) {
            router.push(`/${locale}/dashboard/clients/${clientId}`)
          } else {
            setError('No tienes un cliente asignado')
            setLoading(false)
          }
        } else {
          setError('No se pudo identificar al usuario')
          setLoading(false)
        }
      } catch (err: any) {
        setError(err.message || 'Error al cargar la información')
        setLoading(false)
      }
    }

    fetchAndRedirect()
  }, [router, locale])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="mb-4 inline-block h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
          <p className="text-gray-600">Cargando tus servicios contratados...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <p className="mb-4 text-red-600">{error}</p>
          <button
            onClick={() => router.back()}
            className="rounded bg-blue-500 px-4 py-2 text-white hover:bg-blue-600"
          >
            Volver atrás
          </button>
        </div>
      </div>
    )
  }

  return null
}
