'use client'

import React, { useEffect, useState, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations, useLocale } from 'next-intl'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  LifeBuoy,
  Shield,
  LogOut,
  Menu,
  X,
  KeyRound,
  MessageSquare,
  User,
  Crown,
  Layers,
  Briefcase,
  Bell,
  Check,
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  Activity,
  Database,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  BarChart3,
  DollarSign,
  Home,
  Settings,
  Phone,
  Mail,
  Copy,
  Bot,
  Calendar,
  FileText
} from 'lucide-react'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import { useBranding } from '@/components/BrandingProvider'
import FloatingChatbot from '@/components/FloatingChatbot'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'react-hot-toast'
import { getDashboardAccessFlags } from '@/lib/dashboard-access'
import { DEFAULT_GLOBAL_BRANDING } from '@/lib/branding'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { supabase } from '@/lib/supabase/client'
import { DASHBOARD_MENU_DEFINITIONS } from '@/lib/dashboard-menu-config'

type Role = 'administrador' | 'agente' | 'cliente'
interface UserModel {
  id: string
  email: string
  name: string
  role: Role
  companyId: string
  client_id?: string | null
  companyName?: string
  avatarUrl?: string | null
  status?: boolean
  client_active?: boolean
  internalRoles?: string[]
  externalRoles?: string[]
  dashboardMenuPermissions?: Record<string, 'VER' | 'EDITAR_LIMITADO' | 'EDITAR_TOTAL'>
}

interface NavItem {
  key: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  title?: string
  description?: string
  adminOnly?: boolean
  children?: NavItem[]
}

type DeactivationMessage = {
  title?: string
  message?: string
  show_whatsapp?: boolean
  contact_whatsapp?: string
  show_email?: boolean
  contact_email?: string
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext
  }
}

const getNavigationItems = (
  role?: string,
  contractedServices: string[] = [],
  internalRoles: string[] = [],
  hasExplicitMenuPermissions = false
): NavItem[] => {
  const { isAdmin, isAgent, isClient, isPlannerOrTrafficker } = getDashboardAccessFlags({
    role,
    internalRoles,
  })

  // Check if client has Analytics service contracted.
  // We check against the specific services shown in the images (Ads, RRSS, SEO, Reports)
  const ANALYTICS_AUTHORIZED_SERVICES = [
    // Reportes
    'REPORTE MÓDULO DE ANALÍTICA',
    'REPORTE ESTRATEGIA DIGITAL',
    'REPORTE WEB MASTER',

    // Ads
    'GOOGLE',
    'META',
    'FACEBOOK',
    'INSTAGRAM',
    'LINKED',
    'TIKTOK',
    'X ADS',
    'AMAZON',

    // RRSS (Social Media) - Check for base string to cover all plans
    'GESTIÓN RRSS',

    // SEO - Check for base string to cover all plans
    'SEO'
  ]

  const hasAnalytics = contractedServices.some(service => {
    const s = service.toUpperCase()
    return ANALYTICS_AUTHORIZED_SERVICES.some(authorized => s.includes(authorized.toUpperCase()))
  })

  // Menu para Cliente - solo lectura de su propia información
  if (isClient) {
    return [
      { key: 'home', href: '/dashboard', icon: Home },
      {
        key: 'module_ai',
        href: '/dashboard/chatbot',
        icon: Bot,
      },
      // Only show analytics-related modules if the client has the service contracted
      ...(hasAnalytics ? [
        {
          key: 'module_analytics',
          href: '/dashboard/analytics',
          icon: BarChart3,
        },
        {
          key: 'module_kpis',
          href: '/dashboard/kpis',
          icon: TrendingUp,
        },
        {
          key: 'module_sales',
          href: '/dashboard/sales',
          icon: DollarSign,
        }
      ] : []),
      { key: 'agenda', href: '/dashboard/agenda', icon: Calendar },
      { key: 'documentation', href: '/dashboard/documentation', icon: FileText },
      { key: 'support', href: '/dashboard/support', icon: LifeBuoy },
      { key: 'services_contracted', href: '/dashboard/clients/services', icon: Briefcase },
    ]
  }

  // Menu para Agente (PLANNER/TRAFFICKER) - acceso limitado
  if (isAgent && isPlannerOrTrafficker && !isAdmin && !hasExplicitMenuPermissions) {
    return [
      { key: 'home', href: '/dashboard', icon: Home },
      { key: 'support', href: '/dashboard/support', icon: LifeBuoy },
      {
        key: 'clients',
        href: '/dashboard/clients',
        icon: Briefcase,
      },
    ]
  }

  // Menu para Agente - puede ver todos los clientes sin editar
  if (isAgent) {
    return [
      { key: 'home', href: '/dashboard', icon: Home },
      {
        key: 'module_ai',
        href: '/dashboard/chatbot',
        icon: Bot,
      },
      { key: 'support', href: '/dashboard/support', icon: LifeBuoy },
      {
        key: 'clients',
        href: '/dashboard/clients',
        icon: Briefcase,
      },
      {
        key: 'module_analytics',
        href: '/dashboard/analytics',
        icon: BarChart3,
      },
      {
        key: 'agenda',
        href: '/dashboard/agenda',
        icon: Calendar
      },
      {
        key: 'module_kpis',
        href: '/dashboard/kpis',
        icon: TrendingUp,
      },
      {
        key: 'documentation',
        href: '/dashboard/documentation',
        icon: FileText
      },
      ...(hasExplicitMenuPermissions ? [
        {
          key: 'module_admin',
          href: '/dashboard/admin',
          icon: Shield,
          children: [
            { key: 'client_mgmt', href: '/dashboard/clients', icon: Briefcase },
            { key: 'user_mgmt', href: '/dashboard/admin', icon: User },
            { key: 'role_mgmt', href: '/dashboard/admin/roles', icon: Shield },
            { key: 'documentation_admin', href: '/dashboard/admin/documentation', icon: FileText },
            { key: 'configuration_mgmt', href: '/dashboard/admin/configuration', icon: Settings },
            { key: 'chatbot_knowledge_admin', href: '/dashboard/admin/chatbot-knowledge', icon: Bot },
            { key: 'agenda_admin', href: '/dashboard/agenda/admin/config', icon: Calendar },
            { key: 'kpi_config', href: '/dashboard/kpis/admin-config', icon: TrendingUp },
            {
              key: 'catalog_mgmt',
              href: '/dashboard/clients/catalog',
              icon: Database,
              children: [
                { key: 'catalog_info_general', href: '/dashboard/clients/catalog', icon: CheckCircle2 },
                { key: 'catalog_info_comercial', href: '/dashboard/clients/catalog', icon: CheckCircle2 },
                { key: 'catalog_info_contractual', href: '/dashboard/clients/catalog', icon: CheckCircle2 },
                { key: 'catalog_components', href: '/dashboard/clients/catalog', icon: Layers },
                { key: 'catalog_docs', href: '/dashboard/clients/catalog', icon: CheckCircle2 },
              ]
            },
          ]
        }
      ] : []),
      {
        key: 'module_sales',
        href: '/dashboard/sales',
        icon: DollarSign,
      },
    ]
  }

  // Menu para Administrador - Acceso Full con Nueva Estructura
  return [
    { key: 'home', href: '/dashboard', icon: Home },
    {
      key: 'module_ai',
      href: '/dashboard/chatbot',
      icon: Bot,
    },
    ...(isAdmin ? [
      {
        key: 'module_admin',
        href: '/dashboard/admin',
        icon: Shield,
        children: [
          { key: 'client_mgmt', href: '/dashboard/clients', icon: Briefcase },
          { key: 'user_mgmt', href: '/dashboard/admin', icon: User },
          { key: 'role_mgmt', href: '/dashboard/admin/roles', icon: Shield },
          { key: 'documentation_admin', href: '/dashboard/admin/documentation', icon: FileText },
          { key: 'configuration_mgmt', href: '/dashboard/admin/configuration', icon: Settings },
          { key: 'chatbot_knowledge_admin', href: '/dashboard/admin/chatbot-knowledge', icon: Bot },
          { key: 'agenda_admin', href: '/dashboard/agenda/admin/config', icon: Calendar },
          { key: 'kpi_config', href: '/dashboard/kpis/admin-config', icon: TrendingUp },
          {
            key: 'catalog_mgmt',
            href: '/dashboard/clients/catalog',
            icon: Database,
            children: [
              { key: 'catalog_info_general', href: '/dashboard/clients/catalog', icon: CheckCircle2 },
              { key: 'catalog_info_comercial', href: '/dashboard/clients/catalog', icon: CheckCircle2 },
              { key: 'catalog_info_contractual', href: '/dashboard/clients/catalog', icon: CheckCircle2 },
              { key: 'catalog_components', href: '/dashboard/clients/catalog', icon: Layers },
              { key: 'catalog_docs', href: '/dashboard/clients/catalog', icon: CheckCircle2 },
            ]
          },
        ]
      }
    ] : []),
    {
      key: 'module_analytics',
      href: '/dashboard/analytics',
      icon: BarChart3,
    },
    {
      key: 'agenda',
      href: '/dashboard/agenda',
      icon: Calendar
    },
    {
      key: 'documentation',
      href: '/dashboard/documentation',
      icon: FileText
    },
    {
      key: 'module_kpis',
      href: '/dashboard/kpis',
      icon: TrendingUp
    },
    {
      key: 'module_sales',
      href: '/dashboard/sales',
      icon: DollarSign,
    },
    {
      key: 'module_support',
      href: '/dashboard/support',
      icon: LifeBuoy,
    },
  ]
}

interface Notification {
  id: string
  title: string
  message: string
  link?: string
  created_at: string
  read: boolean
  type?: string
}

const DEFAULT_LOGO_URL = DEFAULT_GLOBAL_BRANDING.logoUrl

function getInitials(name?: string, email?: string) {
  const base = (name && name.trim()) || email || ''
  const parts = base.replace(/\s+/g, ' ').split(' ')
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

const RoleBadge: React.FC<{ role?: string }> = ({ role }) => {
  const t = useTranslations('dashboard.roles')
  const r = (role || 'usuario').toLowerCase()
  const styles =
    r === 'administrador'
      ? 'border-primary/25 bg-primary/10 text-primary'
      : r === 'agente'
        ? 'border-secondary bg-secondary text-secondary-foreground'
        : 'border-accent bg-accent text-accent-foreground'
  const Icon = r === 'administrador' ? Crown : r === 'agente' ? Shield : User

  const roleLabel = r === 'administrador' ? t('administrator') : r === 'agente' ? t('agent') : t('client')

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-none',
        styles
      )}
      title={roleLabel}
    >
      <Icon className="h-3.5 w-3.5" />
      {roleLabel}
    </span>
  )
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations('dashboard')
  const tNav = useTranslations('dashboard.navigation')
  const tHeader = useTranslations('dashboard.header')
  const branding = useBranding()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [user, setUser] = useState<UserModel | null>(null)
  const [loadingUser, setLoadingUser] = useState(true)
  const [companyName, setCompanyName] = useState<string | null>(null)
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({ clients: true })
  const [contractedServices, setContractedServices] = useState<string[]>([])
  const [deactivationMessage, setDeactivationMessage] = useState<DeactivationMessage | null>(null)

  // Notifications State
  const [notifications, setNotifications] = useState<Notification[]>([])
  const lastCountRef = useRef(0)
  const isFirstLoad = useRef(true) // Track initial load

  const pathname = usePathname()
  const router = useRouter()
  const locale = useLocale()
  const appName = branding.appName || DEFAULT_GLOBAL_BRANDING.appName
  const logoUrl = branding.logoUrl || DEFAULT_LOGO_URL
  const isMVP = false
  const normalizeNavPath = React.useCallback((p?: string) => {
    const base = (p || '').replace(/^\/[a-z]{2}(?=\/|$)/i, '')
    return base.endsWith('/') && base.length > 1 ? base.slice(0, -1) : (base || '/dashboard')
  }, [])

  const isExactOnlyNavKey = React.useCallback((key: string) => {
    return key === 'user_mgmt'
  }, [])
  const pathNoLocale = React.useMemo(() => normalizeNavPath(pathname), [normalizeNavPath, pathname])
  const isDashboardHome = pathNoLocale === '/dashboard'

  const matchesNavItem = React.useCallback((item: NavItem) => {
    const href = normalizeNavPath(item.href)
    if (item.key === 'home') return pathNoLocale === href
    if (isExactOnlyNavKey(item.key)) return pathNoLocale === href
    return pathNoLocale === href || pathNoLocale.startsWith(`${href}/`)
  }, [isExactOnlyNavKey, normalizeNavPath, pathNoLocale])

  // Load Deactivation Message if user is inactive client
  useEffect(() => {
    if (user && user.role === 'cliente' && user.client_active === false) {
      fetch('/api/admin/system-messages?key=client_deactivation')
        .then(res => res.json())
        .then(data => {
          if (data.message) setDeactivationMessage(data.message)
        })
        .catch(err => console.error('Error loading system message:', err))
    }
  }, [user])

  const navigationItems = React.useMemo(() => {
    const mapItem = (item: NavItem): NavItem => ({
      ...item,
      href: `/${locale}${item.href}`,
      title: tNav(item.key),
      // description removed as per user request
      children: item.children ? item.children.map(mapItem) : undefined
    })
    const hasExplicitMenuPermissions = !!Object.keys(user?.dashboardMenuPermissions || {}).length
    return getNavigationItems(
      user?.role,
      contractedServices,
      user?.internalRoles || [],
      hasExplicitMenuPermissions
    ).map(mapItem)
  }, [tNav, locale, user?.role, user?.internalRoles, user?.dashboardMenuPermissions, contractedServices])

  useEffect(() => {
    let active = true
      ; (async () => {
        try {
          const res = await fetch('/api/auth/me')
          if (!res.ok) {
            if (res.status === 401) {
              window.location.href = `/${locale}/login`
              return
            }
            throw new Error(`Failed to load session (${res.status})`)
          }
          const data: { user: UserModel } = await res.json()
          if (!active) return
          setUser(data.user)
          if (data.user?.companyName) setCompanyName(data.user.companyName)
        } catch (e) {
          console.error('❌ Cargando usuario:', e)
        } finally {
          if (active) setLoadingUser(false)
        }
      })()
    return () => { active = false }
  }, [locale])

  useEffect(() => {
    let cancelled = false
      ; (async () => {
        if (!user?.companyId || companyName) return
        try {
          const res = await fetch(`/api/companies/${user.companyId}`)
          if (!res.ok) return
          const data = await res.json()
          const name = data?.company?.name || data?.name || data?.companyName || null
          if (!cancelled && name) setCompanyName(name)
        } catch { }
      })()
    return () => { cancelled = true }
  }, [user?.companyId, companyName])

  // Fetch contracted services for client users
  useEffect(() => {
    let cancelled = false
      ; (async () => {
        if (!user) return
        const isClient = ['cliente', 'customer'].includes(user.role.toLowerCase())
        if (!isClient) return

        // Use client_id if available, otherwise try companyId
        const clientId = user.client_id || user.companyId
        if (!clientId) return

        try {
          const res = await fetch(`/api/admin/clients/${clientId}/contracted-services`)
          if (!res.ok) return
          const data: { services?: string[] } = await res.json()
          if (!cancelled && data.services) {
            setContractedServices(data.services)
          }
        } catch (e) {
          console.error('Error fetching contracted services:', e)
        }
      })()
    return () => { cancelled = true }
  }, [user])

  const filteredNavigation = React.useMemo((): NavItem[] => {
    if (!user) return []
    const isAdmin = ['administrador', 'admin', 'super_admin'].includes(user.role.toLowerCase())
    const isClient = ['cliente', 'client', 'customer', 'usuario', 'user'].includes(user.role.toLowerCase())
    const menuPermissionMap = user.dashboardMenuPermissions || {}
    const hasMenuPermissionConfig = Object.keys(menuPermissionMap).length > 0
    const canViewMenuKey = (menuKey: string) => {
      const permission = menuPermissionMap[menuKey]
      return permission === 'VER' || permission === 'EDITAR_LIMITADO' || permission === 'EDITAR_TOTAL'
    }

    const filterItems = (items: NavItem[]): NavItem[] => {
      return items.reduce<NavItem[]>((acc, item) => {
        const filteredChildren = item.children ? filterItems(item.children) : undefined
        const hasChildren = !!filteredChildren?.length

        if (item.adminOnly && !isAdmin) return acc
        if (item.key === 'home') {
          acc.push({ ...item, children: filteredChildren })
          return acc
        }
        if (isClient && item.key === 'documentation') {
          acc.push({ ...item, children: filteredChildren })
          return acc
        }
        if (isAdmin) {
          acc.push({ ...item, children: filteredChildren })
          return acc
        }

        if (hasMenuPermissionConfig) {
          const permission = menuPermissionMap[item.key]
          const canView = permission === 'VER' || permission === 'EDITAR_LIMITADO' || permission === 'EDITAR_TOTAL'
          if (!canView && !hasChildren) return acc
          if (!canView && hasChildren) {
            acc.push({ ...item, children: filteredChildren })
            return acc
          }
        }

        acc.push({ ...item, children: filteredChildren })
        return acc
      }, [])
    }

    const baseAllowed = [
      'support',
      'admin',
      'clients',
      'categories'
    ]

    let result = filterItems(navigationItems)

    // Avoid duplicated "Clientes" entries:
    // when role-based access exposes Admin > Clientes, hide top-level Clientes.
    if (!isAdmin && hasMenuPermissionConfig && canViewMenuKey('client_mgmt')) {
      result = result.filter((item) => item.key !== 'clients')
    }

    if (!isMVP) return result

    return result.filter(i =>
      isAdmin ? baseAllowed.includes(i.key) : i.key === 'support'
    )
  }, [user, navigationItems, isMVP])

  const activeNavTrail = React.useMemo((): NavItem[] => {
    const findActiveTrail = (items?: NavItem[]): NavItem[] => {
      if (!items?.length) return []

      let bestTrail: NavItem[] = []

      for (const item of items) {
        const childTrail = findActiveTrail(item.children)
        if (childTrail.length > 0) {
          const candidate = [item, ...childTrail]
          const bestLeafHref = bestTrail.length > 0
            ? normalizeNavPath(bestTrail[bestTrail.length - 1].href)
            : ''
          const candidateLeafHref = normalizeNavPath(candidate[candidate.length - 1].href)

          if (
            !bestTrail.length ||
            candidateLeafHref.length > bestLeafHref.length ||
            (candidateLeafHref.length === bestLeafHref.length && candidate.length > bestTrail.length)
          ) {
            bestTrail = candidate
          }
          continue
        }

        if (!matchesNavItem(item)) continue

        const bestLeafHref = bestTrail.length > 0
          ? normalizeNavPath(bestTrail[bestTrail.length - 1].href)
          : ''
        const candidateLeafHref = normalizeNavPath(item.href)

        if (!bestTrail.length || candidateLeafHref.length > bestLeafHref.length) {
          bestTrail = [item]
        }
      }

      return bestTrail
    }

    return findActiveTrail(filteredNavigation)
  }, [filteredNavigation, matchesNavItem, normalizeNavPath])

  const activeNavKeys = React.useMemo(() => new Set(activeNavTrail.map((item) => item.key)), [activeNavTrail])

  const activeNavItem = activeNavTrail[activeNavTrail.length - 1] ?? null

  const utilityHeaderKey = React.useMemo(() => {
    if (pathNoLocale === '/dashboard/agenda/book') return 'agenda_booking'
    if (pathNoLocale === '/dashboard/profile') return 'profile'
    if (pathNoLocale === '/dashboard/change-password') return 'change_password'
    if (pathNoLocale === '/dashboard/settings/system-messages') return 'system_messages'
    if (pathNoLocale === '/dashboard/settings') return 'settings'
    return null
  }, [pathNoLocale])

  const headerTitle = React.useMemo(() => {
    if (utilityHeaderKey) {
      return tHeader(utilityHeaderKey)
    }

    if (activeNavItem) {
      if (tHeader.has(activeNavItem.key)) {
        return tHeader(activeNavItem.key)
      }
      if (activeNavItem.title) {
        return activeNavItem.title
      }
    }

    return tHeader('general')
  }, [activeNavItem, tHeader, utilityHeaderKey])

  const headerIcon = React.useMemo<NavItem['icon'] | null>(() => {
    if (utilityHeaderKey) {
      const utilityHeaderIcons: Record<string, NavItem['icon']> = {
        agenda_booking: Calendar,
        profile: User,
        change_password: KeyRound,
        settings: Settings,
        system_messages: MessageSquare,
      }

      return utilityHeaderIcons[utilityHeaderKey] ?? null
    }

    return activeNavItem?.icon ?? null
  }, [activeNavItem, utilityHeaderKey])

  const HeaderIconComponent = headerIcon

  const currentMenuPermission = React.useMemo<'VER' | 'EDITAR_LIMITADO' | 'EDITAR_TOTAL' | null>(() => {
    if (!user) return null
    const isAdmin = ['administrador', 'admin', 'super_admin'].includes(user.role.toLowerCase())
    if (isAdmin) return 'EDITAR_TOTAL'

    const menuPermissionMap = user.dashboardMenuPermissions || {}
    const hasMenuPermissionConfig = Object.keys(menuPermissionMap).length > 0
    if (!hasMenuPermissionConfig) return null

    const pathWithoutLocale = pathname.replace(/^\/[a-z]{2}(?=\/|$)/i, '') || '/dashboard'
    const pathCandidates = DASHBOARD_MENU_DEFINITIONS
      .filter((menu) => {
        if (!menu.href?.startsWith('/dashboard')) return false
        return pathWithoutLocale === menu.href || pathWithoutLocale.startsWith(`${menu.href}/`)
      })
      .sort((a, b) => b.href.length - a.href.length)

    if (pathCandidates.length === 0) return null

    const rank = (code?: string) =>
      code === 'EDITAR_TOTAL' ? 3 : code === 'EDITAR_LIMITADO' ? 2 : code === 'VER' ? 1 : 0

    let best: 'VER' | 'EDITAR_LIMITADO' | 'EDITAR_TOTAL' | null = null
    for (const menu of pathCandidates) {
      const code = menuPermissionMap[menu.key]
      if (!code) continue
      if (!best || rank(code) > rank(best)) best = code
    }
    return best
  }, [user, pathname])

  const isRouteReadOnly = React.useMemo(() => {
    if (!user) return false
    const isAdmin = ['administrador', 'admin', 'super_admin'].includes(user.role.toLowerCase())
    if (isAdmin) return false
    const hasMenuPermissionConfig = !!Object.keys(user.dashboardMenuPermissions || {}).length
    return hasMenuPermissionConfig && currentMenuPermission === 'VER'
  }, [user, currentMenuPermission])

  useEffect(() => {
    if (typeof document === 'undefined') return
    document.body.dataset.dashboardReadonly = isRouteReadOnly ? 'true' : 'false'
  }, [isRouteReadOnly, pathname])

  useEffect(() => {
    if (loadingUser || !user || !isMVP) return

    const isAdmin = ['administrador', 'admin', 'super_admin'].includes(user.role.toLowerCase())
    const isAgent = ['agente', 'agent'].includes(user.role.toLowerCase())
    const isClient = ['cliente', 'customer'].includes(user.role.toLowerCase())

    let baseAllowed: string[] = []
    if (isAdmin) {
      baseAllowed = ['/dashboard/support', '/dashboard/admin', '/dashboard/categories', '/dashboard/clients', '/dashboard/analytics', '/dashboard/kpis', '/dashboard/profile']
    } else if (isAgent) {
      baseAllowed = ['/dashboard/support', '/dashboard/clients', '/dashboard/analytics', '/dashboard/kpis', '/dashboard/profile', '/dashboard/chatbot']
    } else if (isClient) {
      baseAllowed = ['/dashboard/support', '/dashboard/analytics', '/dashboard/kpis', '/dashboard/chatbot', '/dashboard/clients/services']
    } else {
      baseAllowed = ['/dashboard/support']
    }

    // Prefix allowed paths with locale
    const allowed = baseAllowed.map(path => `/${locale}${path}`)

    // Also confirm exact match or verify using logic that handles both
    const isAllowed = allowed.some(r => pathname.startsWith(r))

    if (!isAllowed) {
      // If current path is root dashboard with locale, redirect to home
      if (pathname === `/${locale}/dashboard` || pathname === `/${locale}/dashboard/`) {
        router.replace(`/${locale}/dashboard`)
        return
      }
      router.replace(`/${locale}/dashboard`)
    }
  }, [loadingUser, user, pathname, router, isMVP, locale])

  useEffect(() => {
    if (!activeNavTrail.length) return

    setOpenMenus((prev) => {
      const next = { ...prev }
      for (const item of activeNavTrail) {
        if (item.children?.length) {
          next[item.key] = true
        }
      }
      return next
    })
  }, [activeNavTrail])

  const handleLogout = async () => {
    try {
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), 4000)

      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        signal: ctrl.signal,
      }).catch(() => null)

      clearTimeout(t)
    } finally {
      try {
        localStorage.clear()
        sessionStorage.clear()
      } catch { }

      window.location.href = `/${locale}/login`
    }
  }

  // --- Notifications Logic ---

  // Unlock AudioContext logic
  useEffect(() => {
    const unlockAudio = () => {
      // Check for system notification permission
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        Notification.requestPermission()
      }

      // Resume audio context if exists (or create one just to unlock)
      const AudioContext = window.AudioContext || window.webkitAudioContext
      if (AudioContext) {
        const ctx = new AudioContext()
        ctx.resume().catch(() => { })
      }

      document.removeEventListener('click', unlockAudio)
      document.removeEventListener('keydown', unlockAudio)
      document.removeEventListener('touchstart', unlockAudio)
    }

    document.addEventListener('click', unlockAudio)
    document.addEventListener('keydown', unlockAudio)
    document.addEventListener('touchstart', unlockAudio)

    return () => {
      document.removeEventListener('click', unlockAudio)
      document.removeEventListener('keydown', unlockAudio)
      document.removeEventListener('touchstart', unlockAudio)
    }
  }, [])

  const playNotificationSound = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      if (!AudioContext) return

      const ctx = new AudioContext()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.connect(gain)
      gain.connect(ctx.destination)

      // Louder, distinct beep
      osc.type = 'sine'
      osc.frequency.setValueAtTime(880, ctx.currentTime) // A5
      osc.frequency.exponentialRampToValueAtTime(500, ctx.currentTime + 0.5)

      gain.gain.setValueAtTime(0.3, ctx.currentTime) // Increased volume
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5)

      osc.start()
      osc.stop(ctx.currentTime + 0.5)
    } catch (e) {
      console.error('AudioContext error:', e)
    }
  }

  const fetchNotifications = async () => {
    // Basic auth check before fetch
    if (!user || !user.id) return

    try {
      const res = await fetch('/api/notifications')

      // If we got a 401, the session might have expired
      if (res.status === 401) {
        console.warn('[Notifications] Session expired or unauthorized')
        return
      }

      if (res.ok) {
        const data = await res.json()
        const list = data.notifications || []
        setNotifications(list)

        const storageKey = `mt_notif_count_${user.id}`
        const currentCount = list.length
        let shouldPlay = false

        try {
          const stored = localStorage.getItem(storageKey)
          if (stored !== null) {
            const savedCount = parseInt(stored, 10)
            if (currentCount > savedCount) shouldPlay = true
          } else {
            if (currentCount > 0) shouldPlay = true
          }
        } catch { }

        if (shouldPlay) {
          playNotificationSound()
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(appName, { body: 'Tienes notificaciones pendientes' })
            } catch { }
          }
        }

        lastCountRef.current = currentCount
        try {
          localStorage.setItem(storageKey, currentCount.toString())
        } catch { }

        isFirstLoad.current = false
      }
    } catch (error: unknown) {
      // "Failed to fetch" is usually a network glitch or dev server restart
      if (error instanceof TypeError && error.message === 'Failed to fetch') {
        // Silent fail for network glitches to avoid console noise
        return
      }
      console.error('Error fetching notifications:', error)
    }
  }

  // Realtime Subscription
  useEffect(() => {
    if (!user) return

    const channel = supabase
      .channel('notifications_channel')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload: { new: Notification }) => {
          // Immediate feedback
          playNotificationSound()

          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(appName, { body: 'Nueva notificación recibida' })
            } catch { }
          }

          // Optimistic update
          const newNotif = payload.new
          setNotifications(prev => [newNotif, ...prev])

          lastCountRef.current += 1
          try {
            const storageKey = `mt_notif_count_${user.id}`
            localStorage.setItem(storageKey, lastCountRef.current.toString())
          } catch { }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [appName, user])

  const markRead = async (id?: string) => {
    try {
      await fetch('/api/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(id ? { id } : { all: true }),
      })
      // Refresh
      fetchNotifications()
    } catch { }
  }

  useEffect(() => {
    if (user) {
      fetchNotifications() // Initial fetch
      const interval = setInterval(fetchNotifications, 15000) // Poll every 15s
      return () => clearInterval(interval)
    }
  }, [user])

  // --- Background Alarms Check (Admin Only) ---
  useEffect(() => {
    if (user) {
      const isAdmin = ['administrador', 'admin', 'super_admin'].includes(user.role.toLowerCase())
      if (isAdmin) {
        // Trigger expiration check once on load
        fetch('/api/admin/notifications/check-expirations').catch(() => null)
      }
    }
  }, [user])

  if (loadingUser) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        {t('loading')}
      </div>
    )
  }

  if (user && user.role === 'cliente' && user.client_active === false) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-red-100/30 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/15 rounded-full blur-[120px] pointer-events-none" />

        <div className="max-w-md w-full bg-card rounded-[3rem] shadow-2xl shadow-red-200/50 border border-red-50 p-12 text-center relative z-10 animate-in fade-in zoom-in duration-500">
          <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-8 ring-8 ring-red-50/50 animate-pulse">
            <AlertTriangle className="w-12 h-12 text-red-500" />
          </div>

          <h2 className="text-3xl font-black text-foreground tracking-tight mb-4 uppercase italic">
            {deactivationMessage?.title || 'Cuenta Inactiva'}
          </h2>

          <p className="text-muted-foreground font-medium mb-8 leading-relaxed">
            {deactivationMessage?.message || 'Tu acceso al sistema ha sido desactivado temporalmente. Por favor, comunícate con nuestra área administrativa para acceder a nuestro sistema.'}
          </p>

          <div className="space-y-6">
            {/* Campos de Contacto Informativos */}
            <div className="space-y-4">
              {deactivationMessage?.show_whatsapp && deactivationMessage?.contact_whatsapp && (
                <div className="space-y-1.5 text-left">
                  <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider pl-1">WhatsApp Soporte</Label>
                  <div className="flex items-center gap-2 p-3 bg-muted border border-border rounded-xl group hover:border-primary/35 transition-colors">
                    <Phone className="w-4 h-4 text-muted-foreground" />
                    <Input
                      readOnly
                      value={deactivationMessage.contact_whatsapp}
                      className="flex-1 bg-transparent border-none shadow-none text-sm font-bold text-foreground h-auto p-0 focus-visible:ring-0"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg"
                      onClick={() => {
                        navigator.clipboard.writeText(deactivationMessage.contact_whatsapp)
                        toast.success('Número copiado')
                      }}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}

              {deactivationMessage?.show_email && deactivationMessage?.contact_email && (
                <div className="space-y-1.5 text-left">
                  <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider pl-1">Email Soporte</Label>
                  <div className="flex items-center gap-2 p-3 bg-muted border border-border rounded-xl group hover:border-primary/35 transition-colors">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                    <Input
                      readOnly
                      value={deactivationMessage.contact_email}
                      className="flex-1 bg-transparent border-none shadow-none text-sm font-bold text-foreground h-auto p-0 focus-visible:ring-0"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg"
                      onClick={() => {
                        navigator.clipboard.writeText(deactivationMessage.contact_email)
                        toast.success('Email copiado')
                      }}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <Button
              variant="ghost"
              className="w-full text-muted-foreground font-bold hover:text-red-500 uppercase tracking-widest text-[10px]"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4 mr-2" /> Cerrar Sesión
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen bg-background flex w-full overflow-hidden">
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar - Fixed height */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-sidebar text-sidebar-foreground shadow-xl border-r border-sidebar-border transform transition-transform duration-300 ease-in-out flex-shrink-0 h-full',
          'lg:static lg:translate-x-0 lg:flex lg:flex-col',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex flex-col h-full">
          {/* Header logo */}
          <div className="flex items-center justify-between p-4 border-b border-sidebar-border flex-shrink-0">
            <div className="flex items-center space-x-3">
              <img
                src={logoUrl}
                alt={appName}
                className="w-10 h-10 object-contain rounded-md"
                loading="eager"
                decoding="async"
                onError={(e) => {
                  e.currentTarget.src = DEFAULT_LOGO_URL
                }}
              />
              <div>
                <h2 className="text-lg font-semibold text-sidebar-foreground uppercase tracking-tighter">{appName}</h2>
              </div>
            </div>
            <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setSidebarOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* === Tarjeta de USUARIO (Nombre, Rol, Compañía) === */}
          <div className="p-4 border-b border-sidebar-border bg-sidebar flex-shrink-0">
            <Link href={`/${locale}/dashboard/profile`}>
              <div className="relative rounded-xl border border-border bg-card p-3 shadow-sm cursor-pointer hover:bg-accent/60 transition-all hover:shadow-md group">
                {/* Gear Icon for Settings */}
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity" title="Configuración de Perfil">
                  <div className="p-1.5 rounded-full bg-secondary hover:bg-secondary/80 text-secondary-foreground">
                    <Settings className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* Avatar */}
                  <div className="relative shrink-0">
                    <div
                      className="h-11 w-11 rounded-full p-[2px]"
                      style={{ backgroundImage: 'linear-gradient(135deg, var(--brand-primary), var(--brand-secondary))' }}
                    >
                      {user?.avatarUrl ? (
                        <img
                          src={user.avatarUrl}
                          alt={user.name || 'User'}
                          className="h-full w-full rounded-full object-cover bg-white"
                        />
                      ) : (
                        <div className="h-full w-full rounded-full bg-white grid place-items-center text-sm font-semibold text-foreground">
                          {getInitials(user?.name, user?.email)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Datos */}
                  <div className="min-w-0 flex-1">
                    {/* Nombre */}
                    <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary transition-colors" title={user?.name || user?.email}>
                      {user ? (user.name || user.email) : t('user.name', { default: 'User' })}
                    </p>

                    {/* Rol */}
                    <div className="mt-1">
                      <RoleBadge role={user?.role} />
                    </div>

                    {/* Compañía (debajo) */}
                    {companyName && (
                      <div
                        className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-md border border-primary/15 bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary"
                        title={companyName}
                      >
                        <Briefcase className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="truncate">{companyName}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Link>
          </div>

          {/* Navegación */}
          <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto min-h-0">
            {filteredNavigation.map((item) => {
              const hasChildren = item.children && item.children.length > 0
              const isOpen = openMenus[item.key]
              const isActive = activeNavKeys.has(item.key)

              return (
                <div key={item.key} className="space-y-1">
                  {hasChildren ? (
                    <button
                      onClick={() => setOpenMenus(prev => ({ ...prev, [item.key]: !prev[item.key] }))}
                      className={cn(
                        'w-full flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors',
                        isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      )}
                    >
                      <item.icon className="mr-3 h-5 w-5 flex-shrink-0" />
                      <div className="flex-1 text-left">
                        <div className="uppercase">{item.title}</div>
                        <div className="text-[10px] text-muted-foreground mt-0.5 uppercase">{item.description}</div>
                      </div>
                      {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                  ) : (
                    <Link
                      href={item.href}
                      className={cn(
                        'flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors',
                        isActive ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                      )}
                      onClick={() => setSidebarOpen(false)}
                    >
                      <item.icon className="mr-3 h-5 w-5 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="uppercase">{item.title}</div>
                        <div className="text-xs text-muted-foreground mt-0.5 uppercase">{item.description}</div>
                      </div>
                    </Link>
                  )}

                  {hasChildren && isOpen && (
                    <div className="ml-9 space-y-1 border-l border-border pl-2">
                      {item.children?.map((child: NavItem) => {
                        const isChildActive = activeNavKeys.has(child.key) || matchesNavItem(child)
                        return (
                          <Link
                            key={child.key}
                            href={child.href}
                            className={cn(
                              'flex items-center px-3 py-2 rounded-md text-xs font-medium transition-colors',
                              isChildActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                            )}
                            onClick={() => setSidebarOpen(false)}
                          >
                            <child.icon className="mr-2 h-4 w-4 flex-shrink-0" />
                            <span className="uppercase">{child.title}</span>
                          </Link>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </nav>

          {/* Footer Sidebar - Simplified */}
          <div className="p-4 border-t flex-shrink-0 flex flex-col space-y-2">
            <Button
              variant="ghost"
              className="w-full justify-start text-muted-foreground hover:text-primary hover:bg-primary/10"
              onClick={() => router.push(`/${locale}/dashboard/change-password`)}
            >
              <User className="mr-2 h-4 w-4" />
              {t('user.changePassword')}
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex min-h-0 flex-col overflow-hidden">
        {/* Navbar */}
        <header className="relative z-30 flex flex-shrink-0 items-center justify-between gap-4 border-b border-sidebar-border bg-sidebar px-5 py-3 shadow-sm md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button variant="ghost" size="sm" className="lg:hidden" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <Menu className="h-5 w-5" />
            </Button>
            {HeaderIconComponent && (
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-background/80 text-primary shadow-sm"
              >
                <HeaderIconComponent className="h-[18px] w-[18px]" />
              </span>
            )}
            <h1 className="truncate text-xl font-semibold text-foreground">
              {headerTitle}
            </h1>
          </div>

          {/* Right Side Navbar Items */}
          <div className="flex items-center gap-3">

              {user?.role === 'administrador' && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-primary hover:bg-primary/10 relative"
                      title="Monitoreo Global"
                    >
                      <Activity className="h-5 w-5" />
                      {notifications.filter(n => n.type?.startsWith('admin-')).length > 0 && (
                        <span className="absolute top-2.5 right-2.5 h-2.5 w-2.5 bg-primary rounded-full border border-white flex items-center justify-center text-[8px] text-white font-bold">
                        </span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[24rem] md:w-[34rem] p-0 mr-4" align="end">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/50">
                      <h4 className="font-semibold text-sm text-foreground">Monitoreo de Sistema</h4>
                      <div className="flex gap-2">
                        {notifications.filter(n => n.type?.startsWith('admin-')).length > 0 && (
                          <button
                            onClick={() => markRead()}
                            className="text-xs text-primary hover:underline flex items-center gap-1"
                          >
                            <Check size={12} /> Marcar todo
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-[420px] overflow-y-auto">
                      {notifications.filter(n => n.type?.startsWith('admin-')).length === 0 ? (
                        <div className="p-4 text-center text-sm text-muted-foreground py-8">
                          No hay alertas de sistema pendientes.
                        </div>
                      ) : (
                        <div className="divide-y divide-border">
                          {notifications.filter(n => n.type?.startsWith('admin-')).map(n => {
                            let Icon = Activity
                            let iconColor = 'text-primary bg-primary/10'

                            if (n.type === 'admin-new') {
                              Icon = PlusCircle
                              iconColor = 'text-primary bg-primary/10'
                            } else if (n.type === 'admin-closed') {
                              Icon = CheckCircle2
                              iconColor = 'text-secondary-foreground bg-secondary'
                            } else if (n.type === 'admin-overdue') {
                              Icon = AlertTriangle
                              iconColor = 'text-red-500 bg-red-50'
                            }

                            return (
                              <div
                                key={n.id}
                                className="p-3 hover:bg-accent/60 transition-colors cursor-pointer group flex items-start gap-3"
                                onClick={() => {
                                  markRead(n.id)
                                  if (n.link) router.push(n.link)
                                }}
                              >
                                <div className={cn("p-2 rounded-full mt-0.5", iconColor)}>
                                  <Icon size={16} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex justify-between items-start mb-0.5">
                                    <h5 className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate pr-2">
                                      {n.title}
                                    </h5>
                                    <span className="text-[10px] text-muted-foreground whitespace-nowrap pt-0.5">
                                      {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                  </div>
                                  <p className="text-xs text-muted-foreground line-clamp-2">{n.message}</p>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              )}

              {/* Notifications Popover (Standard) */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-primary hover:bg-primary/10 relative"
                    title="Notificaciones"
                  >
                    <Bell className="h-5 w-5" />
                    {notifications.filter(n => !n.type?.startsWith('admin-')).length > 0 && (
                      <span className="absolute top-2.5 right-2.5 h-2.5 w-2.5 bg-red-500 rounded-full border border-white flex items-center justify-center text-[8px] text-white font-bold">
                        {/* {notifications.length > 9 ? '+' : notifications.length} */}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[22rem] md:w-[30rem] p-0 mr-4" align="end">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/50">
                    <h4 className="font-semibold text-sm text-foreground">Notificaciones</h4>
                    <div className="flex gap-2">
                      {notifications.filter(n => !n.type?.startsWith('admin-')).length > 0 && (
                        <button
                          onClick={() => markRead()}
                          className="text-xs text-primary hover:underline flex items-center gap-1"
                        >
                          <Check size={12} /> Marcar todo
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-[300px] overflow-y-auto">
                    {notifications.filter(n => !n.type?.startsWith('admin-')).length === 0 ? (
                      <div className="p-4 text-center text-sm text-muted-foreground py-8">
                        No tienes notificaciones pendientes.
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        {notifications.filter(n => !n.type?.startsWith('admin-')).map(n => {
                          let Icon = Bell
                          let iconColor = 'text-primary bg-primary/10'

                          if (n.type === 'admin-new') {
                            Icon = PlusCircle
                            iconColor = 'text-primary bg-primary/10'
                          } else if (n.type === 'admin-closed') {
                            Icon = CheckCircle2
                            iconColor = 'text-secondary-foreground bg-secondary'
                          } else if (n.type === 'admin-overdue') {
                            Icon = AlertTriangle
                            iconColor = 'text-red-500 bg-red-50'
                          }

                          return (
                            <div
                              key={n.id}
                              className="p-3 hover:bg-accent/60 transition-colors cursor-pointer group flex items-start gap-3"
                              title={`${n.title}\n\n${n.message || ''}`}
                              onClick={() => {
                                markRead(n.id)
                                if (n.link) router.push(n.link)
                              }}
                            >
                              <div className={cn("p-2 rounded-full mt-0.5", iconColor)}>
                                <Icon size={16} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex justify-between items-start mb-0.5">
                                  <h5 className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate pr-2">
                                    {n.title}
                                  </h5>
                                  <span className="text-[10px] text-muted-foreground whitespace-nowrap pt-0.5">
                                    {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                                <p className="text-xs text-muted-foreground line-clamp-3 whitespace-pre-line">{n.message}</p>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </PopoverContent>
              </Popover>

              {/* Language Switcher */}
              <LanguageSwitcher />

              {/* Separator */}
              <div className="mx-1 h-6 w-px bg-border" />

              {/* Logout */}
              <Button
                variant="ghost"
                onClick={handleLogout}
                className="text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <LogOut className="mr-2 h-4 w-4" />
                {t('user.logout')}
              </Button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className={cn(
          'flex-1 overflow-y-auto bg-background',
          isDashboardHome ? 'p-0' : 'px-5 py-5 md:px-8 md:py-8 xl:px-10'
        )}>
          {children}
        </main>
        <FloatingChatbot />
      </div>
    </div>
  )
}
