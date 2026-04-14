'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronRightIcon, HomeIcon } from '@heroicons/react/24/outline'
import { cn } from '@/lib/utils'


interface BreadcrumbItem {
  label: string
  href?: string
  current?: boolean
}

interface BreadcrumbProps {
  items?: BreadcrumbItem[]
  className?: string
}

const formatSegmentLabel = (segment: string): string => {
  const segmentMap: Record<string, string> = {
    sales: 'Embudo de Ventas',
    support: 'Centro de Soporte',
    marketing: 'Campañas de Marketing',
    customers: 'Gestión de Clientes',
    clients: 'Gestión de Clientes',
    categories: 'Administrar Categorías',
    kpis: 'Datos y KPIs',
    settings: 'Configuración',
    analytics: 'Analítica',
    admin: 'Consola Administrativa',
  }

  return segmentMap[segment] || segment.charAt(0).toUpperCase() + segment.slice(1)
}

const generateBreadcrumbs = (pathname: string): BreadcrumbItem[] => {
  const segments = pathname.split('/').filter(Boolean)
  const breadcrumbs: BreadcrumbItem[] = [
    { label: 'Inicio', href: '/dashboard/support' },
  ]

  let currentPath = ''
  segments.forEach((segment, index) => {
    currentPath += `/${segment}`
    if (segment === 'dashboard') return

    const isLast = index === segments.length - 1
    const label = formatSegmentLabel(segment)

    breadcrumbs.push({
      label,
      href: isLast ? undefined : currentPath,
      current: isLast,
    })
  })

  return breadcrumbs
}

export default function Breadcrumb({ items, className }: BreadcrumbProps) {
  const pathname = usePathname()
  const [clientName, setClientName] = useState<string | null>(null)
  const breadcrumbs = items || generateBreadcrumbs(pathname)

  useEffect(() => {
    async function fetchClientName() {
      const match = pathname.match(/\/dashboard\/clients\/([^/]+)/)
      if (match && match[1]) {
        try {
          const res = await fetch(`/api/admin/clients/${match[1]}`)
          if (!res.ok) return
          const data = await res.json()
          setClientName(data.client?.name || null)
        } catch {
          setClientName(null)
        }
      } else {
        setClientName(null)
      }
    }
    fetchClientName()
  }, [pathname])

  const enhancedBreadcrumbs = breadcrumbs.map((item, i) => {
    if (i === breadcrumbs.length - 1 && clientName) {
      return { ...item, label: clientName }
    }
    return item
  })

  if (enhancedBreadcrumbs.length <= 1) return null

  return (
    <nav
      className={cn(
        'flex items-center space-x-1 rounded-lg border border-border bg-muted/60 px-4 py-2 text-sm text-muted-foreground',
        className
      )}
      aria-label="Migas de pan"
    >
      <ol className="flex items-center space-x-1">
        {enhancedBreadcrumbs.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center">
            {index > 0 && (
              <ChevronRightIcon className="mx-2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            )}

            {item.current ? (
              <span
                className={cn(
                  'font-medium text-foreground',
                  clientName && 'animate-fade-in'
                )}
                aria-current="page"
              >
                {item.label}
              </span>
            ) : (
              <Link
                href={item.href || '#'}
                className="flex items-center font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {index === 0 && (
                  <HomeIcon className="mr-1 inline h-4 w-4 text-primary" aria-hidden="true" />
                )}
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

export function useBreadcrumbs(customItems?: BreadcrumbItem[]) {
  const pathname = usePathname()
  return customItems || generateBreadcrumbs(pathname)
}

export const CommonBreadcrumbs = {
  soporte: [
    { label: 'Inicio', href: '/dashboard' },
    { label: 'Centro de Soporte', current: true },
  ],
  admin: [
    { label: 'Inicio', href: '/dashboard' },
    { label: 'Consola Administrativa', current: true },
  ],
  clientes: [
    { label: 'Inicio', href: '/dashboard' },
    { label: 'Gestión de Clientes', current: true },
  ],
  categorias: [
    { label: 'Inicio', href: '/dashboard' },
    { label: 'Administrar Categorías', current: true },
  ],
}
