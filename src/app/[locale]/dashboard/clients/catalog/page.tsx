'use client'

import React, { useState, useEffect, useRef } from 'react'
import DashboardLayout from '@/components/DashboardLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
    Plus,
    Trash2,
    Edit2,
    Save,
    X,
    Check,
    ChevronUp,
    ChevronDown,
    ChevronRight,
    Filter,
    Search,
    Power,
    Database,
    CheckCircle2,
    Circle,
    Settings,
    AlertCircle,
    Users,
    Briefcase,
    FolderOpen,
    Layers,
    FileText,
    ClipboardList,
    BarChart2,
    TrendingUp,
    Eye
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslations } from 'next-intl'

const CATEGORIES = [
    { id: 'audiovisual', label: 'Audiovisual' },
    { id: 'google_ads_campaigns', label: 'Campañas Google' },
    { id: 'service_components', label: 'Componentes de Servicio' },
    { id: 'crm_tool', label: 'CRM' },
    { id: 'source', label: 'Fuentes' },
    { id: 'automation_tool', label: 'Herramientas Auto.' },
    { id: 'nature', label: 'Naturalezas' },
    { id: 'objective', label: 'Objetivos' },
    { id: 'ecommerce_platform', label: 'Plataformas E-com' },
    { id: 'ad_platform', label: 'Plataformas Ads' },
    { id: 'external_role', label: 'Cargos de empresa' },
    { id: 'external_charge', label: 'Cargos externos' },
    { id: 'internal_role', label: 'Roles Internos' },
    { id: 'sector', label: 'Sectores' },
    { id: 'size', label: 'Tamaños' },
    { id: 'service_technology', label: 'Tecnología / Módulos' },
    { id: 'tier', label: 'Tiers / Potencial' },
    { id: 'client_type', label: 'Tipo de Cliente' },
    { id: 'tipo_persona', label: 'Tipo de Persona' },
    { id: 'contact_type', label: 'Tipos de Contacto' },
    { id: 'id_type', label: 'Tipos de ID' },
    { id: 'plan_type', label: 'Tipos de Plan' },
    { id: 'currency', label: 'Monedas' },
    { id: 'platform', label: 'Plataformas (Cuentas)' },
    { id: 'phone_prefix', label: 'Prefijos Telefónicos' },
]

export default function CatalogAdminPage() {
    const t = useTranslations('catalogAdmin')
    const MOTIF_PRIORITY_ORDER = ['CRITICA', 'ALTA', 'MEDIA', 'BAJA'] as const
    const scrollRestoreRef = useRef<number | null>(null)
    const scrollRestoreAttemptsRef = useRef(0)
    const focusComponentIdRef = useRef<string | null>(null)
    const [options, setOptions] = useState<any[]>([])
    const [hierarchy, setHierarchy] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [sidebarCategories, setSidebarCategories] = useState<any[]>([])
    const [categoryMeta, setCategoryMeta] = useState<Record<string, any>>({})
    const [selectedCategory, setSelectedCategory] = useState('service_components')
    const [searchTerm, setSearchTerm] = useState('')

    const [editingId, setEditingId] = useState<string | null>(null)
    const [form, setForm] = useState({ name: '', priority: 0, active: true, wizard_step: 1 })
    const [isAdding, setIsAdding] = useState(false)
    const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)
    const [categoryForm, setCategoryForm] = useState({ id: '', name: '', step: 1, priority: 0 })
    const [editEntityModal, setEditEntityModal] = useState<{
        open: boolean,
        title: string,
        target: 'function' | 'category' | 'subcategory',
        currentName: string,
        currentPriority: number,
        kpi_indicators: any[],
        context: any,
        onConfirm: (name: string, priority: number, kpiIndicators?: any[]) => Promise<void>
    }>({
        open: false,
        title: '',
        target: 'category',
        currentName: '',
        currentPriority: 0,
        kpi_indicators: [],
        context: {},
        onConfirm: async () => { }
    })

    const [modalTargetCategory, setModalTargetCategory] = useState<{ id: string, label: string, step?: number }>({ id: '', label: '' })

    const [compForm, setCompForm] = useState({
        function_name: '',
        category_name: '',
        subcategory_name: '',
        component_name: '',
        is_single_select: false,
        priority: 0,
        description: '',
        parent_manager: '',
        support_use_cases: '',
        kpi_indicators: [] as any[]
    })

    const KPI_SOURCES = [
        'Archivo compartido', 'Calificación cliente', 'Cliente', 'Clientify Ventas',
        'Clientify Comunicación', 'Clientify Marketing', 'eCommerce Shopify',
        'eCommerce Woocommerce', 'e-goi Base', 'e-goi Corporate', 'e-goi Pro',
        'e-goi Social One', 'Google & Social Ads', 'Google Ads', 'Google Analytics',
        'Google Search Console', 'Landing Page (Clientify)',
        'LinkedIn Campaign Manager', 'Meta Business Manager', 'Metricool',
        'Otro CRM', 'Página de Facebook', 'Perfil Instagram', 'Página LinkedIn',
        'Perfil TikTok', 'Perfil X', 'Perfiles Redes Sociales', 'Plataforma Autentic',
        'Plataforma Tickets', 'Growth Hub', 'Agente Interno', 'Sales Center',
        'Reporte en Excel', 'Reporte Ticket SharePoint', 'Reportei Premium',
        'Reportei Pro', 'Reportei Starter', 'Reunión con Cliente', 'SharePoint',
        'Shopify', 'Sitio Web', 'Social Ads', 'OTRO'
    ]

    const KPI_TIPOS = ['BINARIO (S/N)', 'MONTO $', 'NUMERICO', 'OTRO', 'PORCENTUAL']
    const [newKpi, setNewKpi] = useState({
        metric: '',
        kpi_class: '',
        data_type: '',
        type_custom: '',
        impact: '',
        source: '',
        source_custom: ''
    })
    const [editingKpiIndex, setEditingKpiIndex] = useState<number | null>(null)
    const [editEntityKpi, setEditEntityKpi] = useState({
        metric: '',
        kpi_class: '',
        data_type: '',
        type_custom: '',
        impact: '',
        source: '',
        source_custom: ''
    })
    const [editEntityKpiIndex, setEditEntityKpiIndex] = useState<number | null>(null)
    const [roles, setRoles] = useState<any[]>([])
    const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([])

    const [modalStep, setModalStep] = useState(1)
    const [agents, setAgents] = useState<any[]>([])
    const [newMotif, setNewMotif] = useState('')
    const [newMotifOrder, setNewMotifOrder] = useState('1')
    const [newMotifPriorities, setNewMotifPriorities] = useState<string[]>([])
    const [editingMotifIndex, setEditingMotifIndex] = useState<number | null>(null)
    const motifInputRef = useRef<HTMLInputElement>(null)
    const [canManageCatalog, setCanManageCatalog] = useState(true)

    const normalizeKpi = (kpi: any) => ({
        metric: String(kpi?.metric || '').trim(),
        kpi_class: String(kpi?.kpi_class || '').trim(),
        data_type: String(kpi?.data_type || '').trim(),
        impact: String(kpi?.impact || '').trim(),
        source: String(kpi?.source || '').trim()
    })

    const sortPriorities = (priorities: string[] = []) => {
        return [...priorities]
            .map((priority) => String(priority || '').trim().toUpperCase())
            .filter(Boolean)
            .sort((a, b) => {
                const rankA = MOTIF_PRIORITY_ORDER.indexOf(a as typeof MOTIF_PRIORITY_ORDER[number])
                const rankB = MOTIF_PRIORITY_ORDER.indexOf(b as typeof MOTIF_PRIORITY_ORDER[number])
                const safeRankA = rankA === -1 ? Number.MAX_SAFE_INTEGER : rankA
                const safeRankB = rankB === -1 ? Number.MAX_SAFE_INTEGER : rankB
                if (safeRankA !== safeRankB) return safeRankA - safeRankB
                return a.localeCompare(b)
            })
    }

    const normalizeMotifsList = (rawValue: string) => {
        if (!rawValue) return []

        try {
            const parsed = JSON.parse(rawValue)
            if (!Array.isArray(parsed)) return []

            return parsed
                .map((motif: any, index: number) => {
                    const label = String(typeof motif === 'string' ? motif : motif?.label || '').trim()
                    const rawPriorities = Array.isArray(motif?.priorities)
                        ? motif.priorities
                        : (motif?.priority ? [motif.priority] : [])
                    const priorities = sortPriorities(rawPriorities)

                    if (!label) return null

                    return {
                        label,
                        order: Number.isFinite(Number(motif?.order)) ? Number(motif.order) : index + 1,
                        priorities: priorities.length > 0 ? priorities : ['MEDIA']
                    }
                })
                .filter(Boolean)
                .sort((a: any, b: any) => a.order - b.order)
        } catch (e) {
            return rawValue
                .split(',')
                .map((value) => String(value || '').trim())
                .filter(Boolean)
                .map((label, index) => ({ label, order: index + 1, priorities: ['MEDIA'] }))
        }
    }

    const updateSupportUseCases = (motifs: any[]) => {
        const normalized = motifs
            .map((motif, index) => ({
                label: String(motif?.label || '').trim(),
                order: index + 1,
                priorities: sortPriorities(motif?.priorities || (motif?.priority ? [motif.priority] : []))
            }))
            .filter((motif) => motif.label)

        setCompForm(prev => ({ ...prev, support_use_cases: JSON.stringify(normalized) }))
    }

    const moveMotif = (index: number, direction: 'up' | 'down') => {
        const motifs = normalizeMotifsList(compForm.support_use_cases)
        const targetIndex = direction === 'up' ? index - 1 : index + 1

        if (targetIndex < 0 || targetIndex >= motifs.length) return

        const updated = [...motifs]
        const [moved] = updated.splice(index, 1)
        updated.splice(targetIndex, 0, moved)
        updateSupportUseCases(updated)

        if (editingMotifIndex === index) setEditingMotifIndex(targetIndex)
        else if (editingMotifIndex === targetIndex) setEditingMotifIndex(index)
    }

    const insertMotifAtOrder = (motifs: any[], motif: any, desiredOrderRaw: string) => {
        const cleaned = Number.parseInt(String(desiredOrderRaw || '').trim(), 10)
        const desiredIndex = Number.isFinite(cleaned)
            ? Math.min(Math.max(cleaned, 1), motifs.length + 1) - 1
            : motifs.length

        const updated = [...motifs]
        updated.splice(desiredIndex, 0, motif)
        return updated
    }

    const getSubcategoryBulkKpis = (sub: any) => {
        const components = Array.isArray(sub?.components) ? sub.components : []
        if (components.length === 0) return []

        const keyOf = (kpi: any) => `${kpi.metric}|${kpi.kpi_class}|${kpi.data_type}|${kpi.source}|${kpi.impact}`

        // Only keep KPIs shared by every component in the subcategory.
        // This avoids showing component-specific/manual KPIs in bulk editor.
        const perComponentMaps = components.map((comp: any) => {
            const map = new Map<string, any>()
            const list = Array.isArray(comp?.kpi_indicators) ? comp.kpi_indicators : []
            for (const raw of list) {
                const kpi = normalizeKpi(raw)
                if (!kpi.metric) continue
                const key = keyOf(kpi)
                if (!map.has(key)) map.set(key, kpi)
            }
            return map
        })

        const [first, ...rest] = perComponentMaps
        const shared: any[] = []
        for (const [key, kpi] of first.entries()) {
            const existsInAll = rest.every((m: Map<string, any>) => m.has(key))
            if (existsInAll) shared.push(kpi)
        }

        return shared
    }

    useEffect(() => {
        fetchCategoryMeta()
        fetchOptions()
        fetchRoles()
        fetchAgents()
        // Always load hierarchy on mount to ensure suggestions are ready
        fetch('/api/admin/service-components')
            .then(res => res.json())
            .then(data => { if (data.success) setHierarchy(data.components || []) })
    }, [selectedCategory])

    useEffect(() => {
        let cancelled = false
        ; (async () => {
            try {
                const res = await fetch('/api/auth/me')
                if (!res.ok) return
                const data = await res.json()
                const roleRaw = String(data?.user?.role || data?.role || '').toLowerCase()
                const isAdmin = ['administrador', 'admin', 'super_admin', 'agency_admin', 'company_admin'].includes(roleRaw)
                if (isAdmin) {
                    if (!cancelled) setCanManageCatalog(true)
                    return
                }

                const perms = data?.user?.dashboardMenuPermissions || data?.dashboardMenuPermissions || {}
                const hasExplicit = Object.keys(perms).length > 0
                if (!hasExplicit) {
                    if (!cancelled) setCanManageCatalog(true)
                    return
                }

                const catalogPermission = perms?.catalog_mgmt
                const canEdit = catalogPermission === 'EDITAR_LIMITADO' || catalogPermission === 'EDITAR_TOTAL'
                if (!cancelled) setCanManageCatalog(canEdit)
            } catch {
                if (!cancelled) setCanManageCatalog(true)
            }
        })()

        return () => { cancelled = true }
    }, [])

    const isCatalogReadOnly = !canManageCatalog

    const fetchAgents = async () => {
        try {
            const res = await fetch('/api/admin/users')
            const data = await res.json()
            if (data.users) {
                const filtered = data.users.filter((u: any) =>
                    ['agente', 'administrador', 'admin', 'super_admin'].includes((u.role || '').toLowerCase())
                )
                setAgents(filtered)
            }
        } catch (e) { console.error("Error fetching agents:", e) }
    }

    const fetchRoles = async () => {
        try {
            const res = await fetch('/api/admin/role-components')
            const data = await res.json()
            if (data.success) setRoles(data.roles || [])
        } catch (e) { console.error("Error fetching roles:", e) }
    }

    const fetchCategoryMeta = async () => {
        try {
            const res = await fetch('/api/admin/catalog-categories')
            const data = await res.json()
            if (data.success) {
                const metaMap: Record<string, any> = {};
                (data.categories || []).forEach((cat: any) => {
                    metaMap[cat.category_id] = cat
                })
                setCategoryMeta(metaMap)

                // Only show categories that are in the metaMap (DB) or have options later
                const allIDs = Array.from(new Set(Object.keys(metaMap)))
                const merged = allIDs.map(id => {
                    const base = CATEGORIES.find(c => c.id === id)
                    const meta = metaMap[id]
                    return {
                        id,
                        label: meta?.label || base?.label || id.toUpperCase(),
                        priority: meta?.priority || 0
                    }
                }).sort((a, b) => {
                    if (a.priority !== b.priority) return a.priority - b.priority
                    return a.label.localeCompare(b.label)
                })
                setSidebarCategories(merged)
            }
        } catch (err) {
            console.error('Error loading category meta:', err)
        }
    }

    const restoreScrollPosition = () => {
        if (typeof window === 'undefined') return
        if (scrollRestoreRef.current == null) return

        const targetScroll = scrollRestoreRef.current
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
        const nextScroll = Math.min(targetScroll, maxScroll)

        window.scrollTo({ top: nextScroll, behavior: 'auto' })

        const needsAnotherPass = Math.abs(window.scrollY - nextScroll) > 4 && scrollRestoreAttemptsRef.current < 6
        if (needsAnotherPass) {
            scrollRestoreAttemptsRef.current += 1
            window.setTimeout(() => restoreScrollPosition(), 40)
            return
        }

        scrollRestoreRef.current = null
        scrollRestoreAttemptsRef.current = 0
    }

    const fetchOptions = async (preserveScroll: boolean = false) => {
        if (preserveScroll && typeof window !== 'undefined') {
            scrollRestoreRef.current = window.scrollY
            scrollRestoreAttemptsRef.current = 0
        }

        setLoading(true)
        try {
            if (selectedCategory === 'service_components') {
                const res = await fetch('/api/admin/service-components')
                const data = await res.json()
                if (data.success) {
                    setHierarchy(data.components || [])
                }
            } else {
                const res = await fetch('/api/admin/catalog')
                const data = await res.json()
                if (data.success) {
                    const opts = data.options || []
                    setOptions(opts)

                    const dbCats = [...new Set(opts.map((o: any) => o.category))].filter(Boolean) as string[]
                    setSidebarCategories(prev => {
                        const existingNames = new Set(prev.map(p => p.id))
                        const newOnes = dbCats
                            .filter(id => !existingNames.has(id))
                            .map(id => ({ id, label: id.toUpperCase() }))
                        return [...prev, ...newOnes].sort((a, b) => a.label.localeCompare(b.label))
                    })
                }
            }
        } catch (err) {
            console.error(err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (loading) return
        if (scrollRestoreRef.current == null) return

        const timeoutId = window.setTimeout(() => {
            restoreScrollPosition()
        }, 0)

        return () => window.clearTimeout(timeoutId)
    }, [loading, hierarchy, options])

    useEffect(() => {
        if (loading) return
        if (typeof window === 'undefined') return
        if (!focusComponentIdRef.current) return

        const targetId = focusComponentIdRef.current
        const timeoutId = window.setTimeout(() => {
            const target = document.querySelector(`[data-component-id="${targetId}"]`)
            if (!(target instanceof HTMLElement)) return

            target.scrollIntoView({ block: 'center', behavior: 'auto' })
            focusComponentIdRef.current = null
        }, 0)

        return () => window.clearTimeout(timeoutId)
    }, [loading, hierarchy])

    const toggleSubcategorySingleSelect = async (funcName: string, catName: string, subName: string, currentVal: boolean) => {
        try {
            const res = await fetch('/api/admin/service-components', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    target: 'subcategory',
                    function_name: funcName,
                    category_name: catName,
                    subcategory_name: subName,
                    is_single_select: !currentVal
                })
            })
            const data = await res.json()
            if (data.success) {
                toast.success(t('messages.updateSuccess') || "Configuración de subcategoría actualizada")
                fetchOptions(true)
            }
        } catch (e) { toast.error(t('messages.updateError') || "Error al actualizar subcategoría") }
    }

    const toggleComponentActive = async (id: string, currentActive: boolean) => {
        try {
            const res = await fetch('/api/admin/service-components', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, active: !currentActive })
            })
            const data = await res.json()
            if (res.ok) {
                toast.success(currentActive ? t('messages.deactivated') : t('messages.activated'))
                fetchOptions(true)
            } else {
                toast.error(data.error || t('messages.statusError'))
            }
        } catch (e) { toast.error(t('messages.connectionError')) }
    }

    const toggleOptionActive = async (opt: any) => {
        try {
            const res = await fetch('/api/admin/catalog', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: opt.id,
                    name: opt.name,
                    category: opt.category,
                    priority: opt.priority,
                    active: !opt.active
                })
            })
            const data = await res.json()
            if (data.success) {
                toast.success(opt.active ? t('messages.deactivated') : t('messages.activated'))
                fetchOptions(true)
            } else {
                toast.error(data.error || t('messages.statusError'))
            }
        } catch (e) { toast.error(t('messages.networkError')) }
    }

    const openEditComponent = async (comp: any, funcName: string, catName: string, subName: string, isSingle: boolean) => {
        focusComponentIdRef.current = comp.id

        // Fetch current assignments for this component
        try {
            const res = await fetch('/api/admin/role-components')
            const data = await res.json()
            if (data.success) {
                const componentRoles = Object.entries(data.assignments || {})
                    .filter(([roleId, compIds]: [string, any]) => compIds.includes(comp.id))
                    .map(([roleId]) => roleId)
                setSelectedRoleIds(componentRoles)
            }
        } catch (e) {
            console.error("Error fetching component roles:", e)
            setSelectedRoleIds([])
        }

        // Fetch latest component detail to avoid stale/missing KPI data from hierarchy snapshot
        let freshComp = comp
        try {
            const detailRes = await fetch(`/api/admin/service-components?component_id=${encodeURIComponent(comp.id)}`)
            const detailData = await detailRes.json()
            if (detailRes.ok && detailData?.success && detailData?.component) {
                freshComp = detailData.component
            } else if (!detailRes.ok) {
                toast.error(t('messages.loadError'))
            }
        } catch (e) {
            console.error("Error fetching component detail:", e)
        }

        setCompForm({
            function_name: funcName,
            category_name: catName,
            subcategory_name: subName,
            component_name: freshComp.name || comp.name,
            is_single_select: isSingle,
            priority: freshComp.priority || comp.priority || 0,
            description: freshComp.description || comp.description || '',
            parent_manager: freshComp.parent_manager || comp.parent_manager || '',
            support_use_cases: freshComp.support_use_cases || comp.support_use_cases || '',
            kpi_indicators: Array.isArray(freshComp.kpi_indicators) ? freshComp.kpi_indicators.map((k: any) => ({
                metric: k.metric,
                kpi_class: k.kpi_class,
                data_type: k.data_type,
                impact: k.impact,
                source: k.source
            })) : []
        })
        setModalTargetCategory({ id: 'service_components', label: `${funcName} > ${catName} > ${subName}`, step: undefined })
        setEditingId(comp.id)
        setModalStep(1)
        setIsAdding(true)
    }

    const handleAddMotif = () => {
        if (!newMotif.trim()) return;
        const currentMotifs = normalizeMotifsList(compForm.support_use_cases)

        if (editingMotifIndex === null && currentMotifs.some((m: any) => m.label.toLowerCase() === newMotif.trim().toLowerCase())) {
            return toast.error(t('messages.motifExists') || "Este caso de soporte ya existe");
        }

        if (newMotifPriorities.length === 0) {
            return toast.error(t('messages.selectPriority') || "Selecciona al menos una prioridad");
        }

        let updated;
        if (editingMotifIndex !== null) {
            const motifToSave = { label: newMotif.trim(), priorities: sortPriorities(newMotifPriorities) };
            const withoutCurrent = currentMotifs.filter((_: any, idx: number) => idx !== editingMotifIndex)
            updated = insertMotifAtOrder(withoutCurrent, motifToSave, newMotifOrder)
            setEditingMotifIndex(null);
        } else {
            updated = insertMotifAtOrder(currentMotifs, { label: newMotif.trim(), priorities: sortPriorities(newMotifPriorities) }, newMotifOrder)
        }

        updateSupportUseCases(updated);
        setNewMotif('');
        setNewMotifOrder(String(updated.length + 1));
        setNewMotifPriorities([]);
    };

    const handleEditMotif = (index: number) => {
        const currentMotifs = normalizeMotifsList(compForm.support_use_cases)
        const motif = currentMotifs[index];
        setNewMotif(motif.label);
        setNewMotifOrder(String(index + 1));
        setNewMotifPriorities(sortPriorities(motif.priorities || [motif.priority]));
        setEditingMotifIndex(index);
        setTimeout(() => motifInputRef.current?.focus(), 100);
    };

    const handleRemoveMotif = (index: number) => {
        const currentMotifs = normalizeMotifsList(compForm.support_use_cases)
        const updated = currentMotifs.filter((_: any, i: number) => i !== index);
        updateSupportUseCases(updated);
        setNewMotifOrder(String(Math.max(1, updated.length + 1)));
    };

    const renderMotifs = () => {
        return normalizeMotifsList(compForm.support_use_cases);
    };

    const handleSaveComponent = async (shouldExit: boolean = true) => {
        if (!compForm.function_name || !compForm.category_name || !compForm.subcategory_name) {
            return toast.error("La macro-categoría, categoría y subcategoría son obligatorias")
        }

        try {
            const normalizedSupportUseCases = JSON.stringify(renderMotifs())
            let res;
            if (editingId) {
                res = await fetch('/api/admin/service-components', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: editingId,
                        component_name: compForm.component_name,
                        priority: compForm.priority,
                        function_area: compForm.function_name,
                        category: compForm.category_name,
                        subcategory: compForm.subcategory_name,
                        description: compForm.description,
                        parent_manager: compForm.parent_manager,
                        support_use_cases: normalizedSupportUseCases,
                        kpi_indicators: compForm.kpi_indicators
                    })
                })
            } else {
                res = await fetch('/api/admin/service-components', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        ...compForm,
                        support_use_cases: normalizedSupportUseCases
                    })
                })
            }

            const data = await res.json()
            if (data.success) {
                const componentId = editingId || (data.data && data.data[0]?.id)
                if (componentId) focusComponentIdRef.current = componentId
                if (!editingId && componentId) setEditingId(componentId)

                // Update roles for this component
                if (componentId) {
                    await fetch('/api/admin/role-components', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            componentId,
                            roleIds: selectedRoleIds
                        })
                    })
                }

                toast.success(editingId ? t('messages.saveSuccess') : t('messages.createSuccess'))
                if (shouldExit) {
                    setIsAdding(false)
                    setEditingId(null)
                }
                fetchOptions(true)
                if (!shouldExit && modalStep < 6) {
                    setModalStep(prev => prev + 1)
                }
            } else {
                toast.error(data.error || t('messages.saveError'))
            }
        } catch (e) { toast.error(t('messages.connectionError')) }
    }

    const handleDelete = async (id: string) => {
        if (!confirm(t('messages.confirmDelete'))) return
        try {
            let url = `/api/admin/catalog?id=${id}`
            if (selectedCategory === 'service_components') url = `/api/admin/service-components?id=${id}`

            const res = await fetch(url, { method: 'DELETE' })
            const data = await res.json()
            if (res.ok) {
                toast.success(t('messages.deleteSuccess'))
                fetchOptions(true)
            } else {
                toast.error(data.error || t('messages.saveError'))
            }
        } catch (err) { toast.error(t('messages.networkError')) }
    }

    const handleDeleteGroup = async (funcName: string, catName: string) => {
        if (!confirm(t('messages.confirmDeleteGroup', { name: catName }))) return
        try {
            const res = await fetch(`/api/admin/service-components?function=${encodeURIComponent(funcName)}&category=${encodeURIComponent(catName)}`, { method: 'DELETE' })
            const data = await res.json()
            if (res.ok) {
                toast.success(t('messages.categoryDeleted'))
                fetchOptions(true)
            } else {
                toast.error(data.error || t('messages.categoryDeleteError'))
            }
        } catch (err) { toast.error(t('messages.categoryDeleteError')) }
    }

    const handleDeleteSubcategory = async (funcName: string, catName: string, subName: string) => {
        if (!confirm(t('messages.confirmDeleteSubcategory', { name: subName }))) return
        try {
            const res = await fetch(`/api/admin/service-components?function=${encodeURIComponent(funcName)}&category=${encodeURIComponent(catName)}&subcategory=${encodeURIComponent(subName)}`, { method: 'DELETE' })
            const data = await res.json()
            if (res.ok) {
                toast.success(t('messages.deleteSuccess'))
                fetchOptions(true)
            } else {
                toast.error(data.error || t('messages.saveError'))
            }
        } catch (err) { toast.error(t('messages.networkError')) }
    }

    const handleEditEntity = (target: 'function' | 'category' | 'subcategory', oldName: string, currentPriority: number, context: { function_name?: string, category_name?: string, kpi_indicators?: any[] } = {}) => {
        const currentKpis = target === 'subcategory' && Array.isArray(context.kpi_indicators)
            ? context.kpi_indicators.map((k: any) => normalizeKpi(k))
            : []

        setEditEntityKpi({ metric: '', kpi_class: '', data_type: '', type_custom: '', impact: '', source: '', source_custom: '' })
        setEditEntityKpiIndex(null)
        setEditEntityModal({
            open: true,
            title: t('modals.editEntity', { entity: t(target === 'function' ? 'modals.macroCategory' : target === 'category' ? 'modals.category' : 'modals.subcategory') }),
            target,
            currentName: oldName,
            currentPriority: currentPriority || 0,
            kpi_indicators: currentKpis,
            context,
            onConfirm: async (newName, newPriority, kpiIndicators = []) => {
                try {
                    toast.loading(t('messages.loading'), { id: 'edit-entity' })
                    const res = await fetch('/api/admin/service-components', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            target,
                            old_name: oldName,
                            new_name: newName.toUpperCase(),
                            priority: newPriority,
                            function_name: context.function_name,
                            category_name: context.category_name,
                            kpi_indicators: target === 'subcategory' ? kpiIndicators : undefined
                        })
                    })

                    const d = await res.json()
                    if (res.ok) {
                        if (target === 'subcategory' && d?.kpi_sync) {
                            const s = d.kpi_sync
                            const repeated = (s.skipped_duplicates || 0) + (s.skipped_payload_duplicates || 0)
                            toast.success(
                                t('messages.bulkKpiSyncSummary', { created: s.created || 0, deleted: s.deleted || 0, repeated }),
                                { id: 'edit-entity' }
                            )

                            if (Array.isArray(s.components_without_new) && s.components_without_new.length > 0) {
                                const preview = s.components_without_new.slice(0, 4).join(', ')
                                const extra = s.components_without_new.length > 4 ? ` +${s.components_without_new.length - 4}` : ''
                                toast(t('messages.bulkKpiSyncNoNew', { components: `${preview}${extra}` }), { id: 'edit-entity-skipped' })
                            }
                        } else {
                            toast.success(t('messages.saved'), { id: 'edit-entity' })
                        }
                        fetchOptions(true)
                        setEditEntityModal(prev => ({ ...prev, open: false }))
                    } else {
                        toast.error(d.error || t('messages.updateError'), { id: 'edit-entity' })
                    }
                } catch (e) { toast.error(t('messages.connectionError'), { id: 'edit-entity' }) }
            }
        })
    }

    const handleSaveCatalog = async () => {
        if (!form.name.trim()) return toast.error(t('fields.name') + ' es obligatorio')
        try {
            const isEditing = !!editingId
            const body = isEditing ? { id: editingId, ...form, category: modalTargetCategory.id || selectedCategory } : { ...form, category: modalTargetCategory.id || selectedCategory }
            const res = await fetch('/api/admin/catalog', {
                method: isEditing ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            })
            if (res.ok) {
                toast.success(t('messages.saveSuccess') || "Guardado")
                setEditingId(null); setIsAdding(false); setForm({ name: '', priority: 0, active: true, wizard_step: 1 }); fetchOptions(true)
            }
        } catch (err) { toast.error('Error') }
    }

    const renderServiceComponents = () => {
        if (loading) return <div className="p-12 text-center text-slate-400">{t('messages.loadingComponents')}</div>

        const totalComponents = hierarchy.reduce((acc, func) => {
            return acc + (func.categories || []).reduce((cAcc: number, cat: any) => {
                return cAcc + (cat.subcategories || []).reduce((sAcc: number, sub: any) => {
                    return sAcc + (sub.components || []).length;
                }, 0);
            }, 0);
        }, 0);

        return (
            <div className="space-y-6">
                <div className="flex justify-start items-center gap-12 mb-10 bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/40">
                    <div className="flex items-center gap-10">
                        <div>
                            <h2 className="text-2xl font-black text-slate-900 tracking-tight">{t('sections.serviceArchitecture')}</h2>
                            <p className="text-slate-400 font-bold text-[10px] uppercase tracking-[0.2em] mt-1">{t('sections.globalStructure')}</p>
                        </div>

                        <div className="bg-blue-50/50 px-5 py-2.5 rounded-2xl border border-blue-100 flex flex-col items-center justify-center min-w-[100px] group transition-all duration-500 hover:bg-blue-600 hover:border-blue-600 shadow-sm">
                            <span className="text-xl font-black text-blue-600 group-hover:text-white transition-colors duration-500">{totalComponents}</span>
                            <span className="text-[8px] font-black text-blue-400 group-hover:text-blue-100 uppercase tracking-[0.15em] mt-0.5 transition-colors duration-500">Componentes</span>
                        </div>
                    </div>
                    <button
                        onClick={() => {
                            setCompForm({
                                function_name: '',
                                category_name: '',
                                subcategory_name: '',
                                component_name: '',
                                is_single_select: false,
                                priority: 0,
                                description: '',
                                parent_manager: '',
                                support_use_cases: '',
                                kpi_indicators: []
                            })
                            setNewKpi({ metric: '', kpi_class: '', data_type: '', type_custom: '', impact: '', source: '', source_custom: '' })
                            setEditingKpiIndex(null)
                            setModalStep(1)
                            setModalTargetCategory({ id: 'service_components', label: 'Componentes de Servicio', step: undefined })
                            setEditingId(null)
                            setSelectedRoleIds([])
                            setIsAdding(true)
                        }}
                        className="flex items-center gap-2.5 px-6 py-3.5 bg-blue-600 text-white rounded-2xl font-black text-xs hover:bg-blue-700 hover:shadow-2xl shadow-blue-200 transition-all active:scale-[0.95]"
                    >
                        <Plus size={16} /> {t('buttons.addComponent')}
                    </button>
                </div>

                {hierarchy && hierarchy.length > 0 ? hierarchy.map((func: any, fIdx: number) => (
                    <div key={fIdx} className="bg-white border border-slate-200 rounded-[2rem] overflow-hidden shadow-sm hover:shadow-md transition-all">
                        <div className="bg-slate-50 p-6 border-b border-slate-100 font-black text-slate-700 tracking-wider uppercase text-sm flex items-center justify-between group/func">
                            <div className="flex items-center gap-3">
                                <span className="w-5 h-5 flex items-center justify-center bg-blue-100 text-[10px] font-black text-blue-600 rounded-lg" title="Prioridad de Función">{func.priority || 0}</span>
                                <span
                                    className="cursor-pointer hover:text-blue-600 transition-colors"
                                    onClick={() => handleEditEntity('function', func.function, func.priority || 0)}
                                >
                                    {func.function}
                                </span>
                            </div>
                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => handleEditEntity('function', func.function, func.priority || 0)}
                                    className="opacity-0 group-hover/func:opacity-100 p-2 text-slate-400 hover:text-blue-500 hover:bg-white rounded-xl transition-all"
                                    title="Editar función"
                                >
                                    <Settings size={14} />
                                </button>
                                <button
                                    onClick={() => {
                                        if (!confirm(`¿Estás seguro de eliminar TODA la función "${func.function}"? Esto eliminará todas sus categorías y componentes.`)) return
                                        fetch(`/api/admin/service-components?function=${encodeURIComponent(func.function)}&category=ALL`, { method: 'DELETE' })
                                            .then(res => res.json())
                                            .then(data => { if (data.success) { toast.success("Función eliminada"); fetchOptions(true) } })
                                    }}
                                    className="opacity-0 group-hover/func:opacity-100 p-2 text-slate-400 hover:text-red-500 hover:bg-white rounded-xl transition-all"
                                    title="Eliminar función completa"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        </div>
                        <div className="p-8 space-y-10">
                            {func.categories.map((cat: any, cIdx: number) => (
                                <div key={cIdx} className="space-y-6">
                                    <div className="flex items-center justify-between border-b border-slate-100 pb-2 group/cat">
                                        <div className="flex items-center gap-2">
                                            <div className="w-1.5 h-1.5 bg-slate-300 rounded-full"></div>
                                            <h4
                                                className="font-bold text-xs text-slate-400 uppercase tracking-[0.2em] cursor-pointer hover:text-blue-500 transition-colors"
                                                onClick={() => handleEditEntity('category', cat.name, cat.priority || 0, { function_name: func.function })}
                                            >
                                                {cat.name}
                                            </h4>
                                            <span className="text-[9px] bg-slate-100 text-slate-400 px-1.5 py-0.5 rounded-md font-black" title="Prioridad de Categoría">{cat.priority || 0}</span>
                                        </div>
                                        <div className="flex items-center gap-1 opacity-0 group-hover/cat:opacity-100 transition-all">
                                            <button
                                                onClick={() => {
                                                    setCompForm({
                                                        function_name: func.function,
                                                        category_name: cat.name,
                                                        subcategory_name: '',
                                                        component_name: '',
                                                        is_single_select: false,
                                                        priority: 0,
                                                        description: '',
                                                        parent_manager: '',
                                                        support_use_cases: '',
                                                        kpi_indicators: []
                                                    })
                                                    setNewKpi({ metric: '', kpi_class: '', data_type: '', type_custom: '', impact: '', source: '', source_custom: '' })
                                                    setEditingKpiIndex(null)
                                                    setModalStep(1)
                                                    setEditingId(null)
                                                    setSelectedRoleIds([])
                                                    setIsAdding(true)
                                                }}
                                                className="p-1.5 text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                                                title="Añadir subcategoría"
                                            >
                                                <Plus size={14} />
                                            </button>
                                            <button
                                                onClick={() => handleEditEntity('category', cat.name, cat.priority || 0, { function_name: func.function })}
                                                className="p-1.5 text-slate-300 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                                                title="Editar categoría"
                                            >
                                                <Settings size={12} />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteGroup(func.function, cat.name)}
                                                className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                                title="Eliminar categoría completa"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 gap-6">
                                        {cat.subcategories.map((sub: any, sIdx: number) => (
                                            <div key={sIdx} className="bg-slate-50/30 rounded-2xl p-5 border border-slate-100 group hover:border-blue-200 transition-colors relative">
                                                <div className="flex justify-between items-start mb-4">
                                                    <div className="flex items-center gap-2 pr-32">
                                                        <h5
                                                            className="font-bold text-[11px] text-slate-600 uppercase tracking-wide cursor-pointer hover:text-blue-500 transition-colors"
                                                            onClick={() => handleEditEntity('subcategory', sub.name, sub.priority || 0, {
                                                                function_name: func.function,
                                                                category_name: cat.name,
                                                                kpi_indicators: getSubcategoryBulkKpis(sub)
                                                            })}
                                                        >
                                                            {sub.name}
                                                        </h5>
                                                        <span className="text-[9px] font-black text-slate-400 bg-white px-1.5 py-0.5 rounded border border-slate-100 shadow-sm" title="Prioridad de Subcategoría">{sub.priority || 0}</span>
                                                    </div>
                                                    <div className="absolute top-4 right-4 flex items-center gap-2">
                                                        <button
                                                            onClick={() => {
                                                                setCompForm({
                                                                    function_name: func.function,
                                                                    category_name: cat.name,
                                                                    subcategory_name: sub.name,
                                                                    component_name: '',
                                                                    is_single_select: sub.singleSelect,
                                                                    priority: 0,
                                                                    description: '',
                                                                    parent_manager: '',
                                                                    support_use_cases: '',
                                                                    kpi_indicators: []
                                                                })
                                                                setNewKpi({ metric: '', kpi_class: '', data_type: '', type_custom: '', impact: '', source: '', source_custom: '' })
                                                                setEditingKpiIndex(null)
                                                                setModalStep(1)
                                                                setEditingId(null)
                                                                setSelectedRoleIds([])
                                                                setIsAdding(true)
                                                            }}
                                                            className="p-1.5 text-blue-600 bg-white border border-blue-50 hover:bg-blue-600 hover:text-white rounded-lg transition-all shadow-sm"
                                                            title="Añadir componente a este grupo"
                                                        >
                                                            <Plus size={12} />
                                                        </button>
                                                        <button
                                                            onClick={() => toggleSubcategorySingleSelect(func.function, cat.name, sub.name, sub.singleSelect)}
                                                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border transition-all ${sub.singleSelect ? 'bg-blue-100 border-blue-200 text-blue-700' : 'bg-white border-slate-200 text-slate-400'}`}
                                                            title={sub.singleSelect ? t('modals.selectionModeSingleTitle') : t('modals.selectionModeMultipleTitle')}
                                                        >
                                                            {sub.singleSelect ? <CheckCircle2 size={12} /> : <Circle size={12} />}
                                                            <span className="text-[9px] font-black uppercase">{sub.singleSelect ? t('modals.singleModeExclusive') : t('modals.singleModeMultiple')}</span>
                                                        </button>
                                                        <button
                                                            onClick={() => handleEditEntity('subcategory', sub.name, sub.priority || 0, {
                                                                function_name: func.function,
                                                                category_name: cat.name,
                                                                kpi_indicators: getSubcategoryBulkKpis(sub)
                                                            })}
                                                            className="p-1.5 text-slate-300 hover:text-blue-500 hover:bg-white rounded-lg transition-all"
                                                            title="Editar caso de soporte"
                                                        >
                                                            <Settings size={12} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDeleteSubcategory(func.function, cat.name, sub.name)}
                                                            className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-white rounded-lg transition-all"
                                                            title="Eliminar caso de soporte"
                                                        >
                                                            <Trash2 size={12} />
                                                        </button>
                                                    </div>
                                                </div>
                                                <div className="space-y-2 mt-6">
                                                    {sub.components.map((comp: any, compIdx: number) => (
                                                        <div
                                                            key={compIdx}
                                                            data-component-id={comp.id}
                                                            className={`flex items-center justify-between text-xs p-3 rounded-xl border transition-all ${comp.active ? 'bg-white border-slate-200/60 shadow-sm' : 'bg-slate-50 border-dashed border-slate-200 opacity-60'}`}
                                                        >
                                                            <div className="flex items-center gap-3">
                                                                <span className="w-5 h-5 flex items-center justify-center bg-slate-100 text-[9px] font-black text-slate-400 rounded-lg" title="Prioridad / Orden">{comp.priority || 0}</span>
                                                                <span
                                                                    className={`font-bold cursor-pointer hover:text-blue-500 transition-colors ${comp.active ? 'text-slate-700' : 'text-slate-400'}`}
                                                                    onClick={() => openEditComponent(comp, func.function, cat.name, sub.name, sub.singleSelect)}
                                                                >
                                                                    {comp.name}
                                                                </span>
                                                                {comp.support_use_cases && (
                                                                    <span className="ml-2 text-[9px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-full font-black flex items-center gap-1 shadow-sm border border-blue-100/50">
                                                                        <ClipboardList size={10} />
                                                                        {(() => {
                                                                            let count = 0;
                                                                            try {
                                                                                const parsed = JSON.parse(comp.support_use_cases || '[]');
                                                                                count = Array.isArray(parsed) ? parsed.length : 1;
                                                                            } catch (e) {
                                                                                count = (comp.support_use_cases || '').split(',').filter((s: string) => s.trim()).length || 0;
                                                                            }
                                                                            return `${count} ${count === 1 ? 'caso de soporte' : 'casos de soporte'}`;
                                                                        })()}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-1">
                                                                <button onClick={() => toggleComponentActive(comp.id, comp.active)} className={`p-1.5 rounded-lg transition-colors ${comp.active ? 'text-emerald-500 hover:bg-emerald-50' : 'text-slate-300 hover:bg-slate-200'}`}><Power size={14} /></button>
                                                                <button onClick={() => openEditComponent(comp, func.function, cat.name, sub.name, sub.singleSelect)} className="p-1.5 text-slate-400 hover:text-blue-500 rounded-lg"><Edit2 size={14} /></button>
                                                                <button onClick={() => { setSelectedCategory('service_components'); handleDelete(comp.id) }} className="p-1.5 text-slate-300 hover:text-red-500 rounded-lg"><Trash2 size={14} /></button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )) : (
                    <div className="p-12 text-center text-slate-400 font-medium">{t('messages.noComponents')}</div>
                )}
            </div>
        )
    }

    const toggleCategoryActive = async (catId: string, current: boolean) => {
        const oldState = { ...categoryMeta }
        const newState = { ...oldState, [catId]: { ...oldState[catId], active: !current } }
        setCategoryMeta(newState)

        try {
            const res = await fetch('/api/admin/catalog-categories', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ category_id: catId, active: !current, label: categoryMeta[catId]?.label, wizard_step: categoryMeta[catId]?.wizard_step })
            })
            if (!res.ok) throw new Error()
            toast.success(!current ? "Categoría activada" : "Categoría desactivada")
        } catch (e) {
            setCategoryMeta(oldState)
            toast.error(t('messages.statusError'))
        }
    }

    const renderMasterDataModule = (stepNumber: number) => {
        const getCategoryLabel = (catId: string, defaultLabel: string) => {
            try {
                if (!catId) return defaultLabel;
                const translated = t(`categoryLabels.${catId}`);
                if (translated === `categoryLabels.${catId}` ||
                    translated.includes('MISSING_MESSAGE') ||
                    translated.startsWith('catalogAdmin.')) {
                    return defaultLabel || catId.toUpperCase();
                }
                return translated;
            } catch (e) {
                return defaultLabel || catId.toUpperCase();
            }
        };

        const categoriesInStep = sidebarCategories
            .filter(c => {
                const isService = c.id === 'service_components';
                const isCharge = c.id === 'external_charge';
                const meta = categoryMeta[c.id];
                if ((c.id === 'client_type' || c.id === 'tipo_persona' || c.id === 'contact_type') && !meta) {
                    if (c.id === 'contact_type') return stepNumber === 1;
                    return stepNumber === 2;
                }
                return !isService && !isCharge && (meta?.wizard_step === stepNumber || (!meta && stepNumber === 1));
            })
            .sort((a, b) => {
                if (a.priority !== b.priority) return a.priority - b.priority
                return getCategoryLabel(a.id, a.label).localeCompare(getCategoryLabel(b.id, b.label))
            })

        const filteredCategories = categoriesInStep.filter(c => {
            if (!searchTerm) return true;
            const catLabel = getCategoryLabel(c.id, c.label).toLowerCase();
            const catMatch = catLabel.includes(searchTerm.toLowerCase());
            const optMatch = options.filter(o => o.category === c.id).some(o => o.name.toLowerCase().includes(searchTerm.toLowerCase()));
            return catMatch || optMatch;
        });

        return (
            <div className="space-y-8">
                <div className="flex justify-between items-center bg-white p-6 rounded-3xl border border-slate-100 shadow-xl shadow-slate-200/50">
                    <div>
                        <h2 className="text-2xl font-black text-slate-800 tracking-tight">
                            {stepNumber === 1 && t('modules.general')}
                            {stepNumber === 2 && t('modules.commercial')}
                            {stepNumber === 3 && t('modules.contractual')}
                            {stepNumber === 5 && t('modules.documentation')}
                        </h2>
                        <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.2em] mt-2">
                            {t('sections.moduleConfig')}
                        </p>
                    </div>

                    <div className="relative w-80">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder={t('searchPlaceholder')}
                            className="pl-10 h-12 rounded-2xl border-slate-100 bg-slate-50/50 focus:bg-white transition-all shadow-inner font-bold text-slate-600"
                        />
                        {searchTerm && (
                            <button onClick={() => setSearchTerm('')} className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-200 rounded-full transition-colors">
                                <X size={14} className="text-slate-400" />
                            </button>
                        )}
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-6">
                    {!searchTerm && !isCatalogReadOnly && (
                        <button
                            onClick={() => {
                                setCategoryForm({ id: '', name: '', step: stepNumber, priority: 0 })
                                setIsCategoryModalOpen(true)
                            }}
                            className="group min-h-[300px] rounded-3xl border-2 border-dashed border-slate-200 hover:border-blue-500 hover:bg-blue-50/10 flex flex-col items-center justify-center gap-4 transition-all duration-300"
                        >
                            <div className="w-16 h-16 rounded-full bg-slate-50 group-hover:bg-blue-100 group-hover:text-blue-600 text-slate-300 flex items-center justify-center transition-colors">
                                <Plus size={32} />
                            </div>
                            <span className="text-sm font-black text-slate-400 group-hover:text-blue-600 uppercase tracking-widest">{t('buttons.newCategory')}</span>
                        </button>
                    )}

                    {isCatalogReadOnly && filteredCategories.length === 0 && (
                        <div className="min-h-[220px] rounded-3xl border-2 border-dashed border-slate-200 bg-white flex items-center justify-center">
                            <p className="text-xs font-black uppercase tracking-widest text-slate-400">
                                {t('messages.empty')}
                            </p>
                        </div>
                    )}

                    {filteredCategories.map((cat) => {
                        const isActive = categoryMeta[cat.id]?.active !== false
                        const catOptions = options
                            .filter(o => o.category === cat.id)
                            .sort((a, b) => {
                                // If both have priority, sort by priority
                                if ((a.priority || 0) > 0 && (b.priority || 0) > 0) {
                                    if (a.priority !== b.priority) return (a.priority || 0) - (b.priority || 0)
                                    return a.name.localeCompare(b.name)
                                }

                                // If only 'a' has priority, 'a' comes first
                                if ((a.priority || 0) > 0) return -1

                                // If only 'b' has priority, 'b' comes first
                                if ((b.priority || 0) > 0) return 1

                                // If neither has priority (both 0), sort alphabetically
                                return a.name.localeCompare(b.name)
                            })

                        return (
                            <div key={cat.id} className={`group bg-white rounded-3xl border p-6 shadow-sm hover:shadow-xl transition-all duration-300 ${isActive ? 'border-slate-100 hover:shadow-blue-100/50' : 'border-slate-100 opacity-60 hover:opacity-100 grayscale-[0.5] hover:grayscale-0'}`}>
                                <div className="flex justify-between items-start mb-6">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${isActive ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-400'}`}>
                                            <Database size={18} />
                                        </div>
                                        <div>
                                            <h3
                                                className="font-extrabold text-sm text-slate-700 uppercase tracking-wide cursor-pointer hover:text-blue-600 transition-colors"
                                                onClick={() => {
                                                    setCategoryForm({
                                                        id: cat.id,
                                                        name: cat.label,
                                                        step: stepNumber,
                                                        priority: categoryMeta[cat.id]?.priority || 0
                                                    })
                                                    setIsCategoryModalOpen(true)
                                                }}
                                            >
                                                {getCategoryLabel(cat.id, cat.label)}
                                            </h3>
                                        </div>
                                    </div>
                                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button
                                            onClick={() => toggleCategoryActive(cat.id, isActive)}
                                            className={`p-2 rounded-xl transition-colors ${isActive ? 'text-emerald-500 hover:bg-emerald-50' : 'text-slate-300 hover:bg-slate-200'}`}
                                            title={isActive ? "Desactivar Categoría" : "Activar Categoría"}
                                        >
                                            <Power size={14} />
                                        </button>
                                        <button
                                            onClick={() => {
                                                setCategoryForm({
                                                    id: cat.id,
                                                    name: cat.label,
                                                    step: stepNumber,
                                                    priority: categoryMeta[cat.id]?.priority || 0
                                                })
                                                setIsCategoryModalOpen(true)
                                            }}
                                            className="p-2 hover:bg-blue-50 text-slate-300 hover:text-blue-600 rounded-xl transition-colors"
                                        >
                                            <Edit2 size={14} />
                                        </button>
                                        <button
                                            onClick={async () => {
                                                if (!confirm(`¿Estás seguro de eliminar "${cat.label}"? Esto eliminará todas sus opciones y la categoría del sistema.`)) return
                                                try {
                                                    toast.loading("Eliminando...", { id: 'del-cat' })
                                                    const res1 = await fetch(`/api/admin/catalog?category=${cat.id}`, { method: 'DELETE' })
                                                    if (res1.ok) {
                                                        const res2 = await fetch(`/api/admin/catalog-categories?category_id=${cat.id}`, { method: 'DELETE' })
                                                        if (res2.ok) {
                                                            toast.success("Categoría eliminada", { id: 'del-cat' })
                                                            fetchCategoryMeta()
                                                            fetchOptions(true)
                                                        }
                                                    }
                                                } catch (e) { toast.error("Error al eliminar", { id: 'del-cat' }) }
                                            }}
                                            className="p-2 hover:bg-red-50 text-slate-300 hover:text-red-500 rounded-xl transition-colors"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <div className="max-h-[240px] overflow-y-auto custom-scrollbar pr-2 space-y-2">
                                        {catOptions.map((opt) => (
                                            <div key={opt.id} className={`flex items-center justify-between p-3 rounded-2xl border transition-all group/opt ${opt.active ? 'bg-slate-50 border-slate-100 hover:border-blue-200' : 'bg-slate-100/50 border-slate-200/50 opacity-60 grayscale'}`}>
                                                <div className="flex items-center gap-3"
                                                    onClick={() => {
                                                        setEditingId(opt.id);
                                                        setForm({ name: opt.name, priority: opt.priority, active: opt.active, wizard_step: stepNumber });
                                                        setModalTargetCategory({ id: cat.id, label: getCategoryLabel(cat.id, cat.label), step: stepNumber });
                                                        setIsAdding(true);
                                                    }}
                                                >
                                                    {(opt.priority || 0) > 0 && (
                                                        <div className="w-6 h-6 min-w-[1.5rem] rounded-full bg-slate-100 flex items-center justify-center font-black text-[10px] text-slate-400">
                                                            {opt.priority}
                                                        </div>
                                                    )}
                                                    <span className={`text-xs font-bold cursor-pointer hover:text-blue-600 transition-colors ${opt.active ? 'text-slate-600' : 'text-slate-400'}`}>
                                                        {opt.name}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-1 opacity-0 group-hover/opt:opacity-100 transition-opacity">
                                                    <button onClick={() => toggleOptionActive(opt)} className={`p-1.5 rounded-lg transition-colors ${opt.active ? 'hover:bg-white text-emerald-500' : 'hover:bg-slate-200 text-slate-400'}`}><Power size={12} /></button>
                                                    <button onClick={() => { setEditingId(opt.id); setForm({ name: opt.name, priority: opt.priority, active: opt.active, wizard_step: stepNumber }); setModalTargetCategory({ id: cat.id, label: getCategoryLabel(cat.id, cat.label), step: stepNumber }); setIsAdding(true); }} className="p-1.5 hover:bg-white text-slate-400 hover:text-blue-600 rounded-lg"><Edit2 size={12} /></button>
                                                    <button onClick={() => handleDelete(opt.id)} className="p-1.5 hover:bg-white text-slate-400 hover:text-red-600 rounded-lg"><Trash2 size={12} /></button>
                                                </div>
                                            </div>
                                        ))}
                                        {catOptions.length === 0 && (
                                            <div className="text-center py-6 border-2 border-dashed border-slate-100 rounded-2xl">
                                                <p className="text-[10px] text-slate-300 font-bold uppercase tracking-widest">{t('messages.empty')}</p>
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        onClick={() => {
                                            setForm({ name: '', priority: 0, active: true, wizard_step: stepNumber });
                                            setModalTargetCategory({ id: cat.id, label: getCategoryLabel(cat.id, cat.label), step: stepNumber });
                                            setIsAdding(true);
                                            setEditingId(null)
                                        }}
                                        className="w-full py-3 rounded-2xl border border-dashed border-slate-200 text-slate-400 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50/50 transition-all text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2"
                                    >
                                        <Plus size={14} /> {t('buttons.addOption')}
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
        )
    }

    return (
        <DashboardLayout>
            <div className={`min-h-screen bg-[#F8FAFC]/50 p-4 md:p-8 font-sans ${isCatalogReadOnly ? 'catalog-readonly' : ''}`}>
                {/* Edit Entity Modal */}
                <AnimatePresence>
                    {!isCatalogReadOnly && editEntityModal.open && (
                        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
                            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className={`bg-white w-full ${editEntityModal.target === 'subcategory' ? 'max-w-5xl' : 'max-w-sm'} rounded-[2.5rem] shadow-2xl p-8`}>
                                <h3 className="text-xl font-black text-slate-800 mb-6">{editEntityModal.title}</h3>
                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] uppercase font-bold text-slate-400">Nombre</Label>
                                        <Input
                                            value={editEntityModal.currentName}
                                            onChange={(e) => setEditEntityModal(prev => ({ ...prev, currentName: e.target.value.toUpperCase() }))}
                                            className="font-black text-slate-700 h-11 rounded-xl"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] uppercase font-bold text-slate-400">Prioridad</Label>
                                        <Input
                                            type="number"
                                            value={editEntityModal.currentPriority}
                                            onChange={(e) => setEditEntityModal(prev => ({ ...prev, currentPriority: parseInt(e.target.value) || 0 }))}
                                            className="font-black text-slate-700 h-11 rounded-xl"
                                        />
                                    </div>
                                    {editEntityModal.target === 'subcategory' && (
                                        <div className="space-y-4 pt-4">
                                            <div className="rounded-[1.75rem] border border-violet-100 bg-gradient-to-br from-violet-50 via-white to-blue-50 p-5 shadow-sm">
                                                <div className="flex items-center justify-between mb-4">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-6 h-6 rounded-full bg-violet-100 text-violet-700 text-[10px] font-black flex items-center justify-center">M</div>
                                                        <Label className="text-[10px] uppercase font-black text-violet-700 tracking-widest">{t('modals.bulkMetricsTitle')}</Label>
                                                    </div>
                                                    <span className="text-[10px] font-black text-violet-600 bg-violet-100 px-2 py-1 rounded-full uppercase tracking-wider">
                                                        {editEntityModal.kpi_indicators.length} {t('modals.metricsCountLabel')}
                                                    </span>
                                                </div>
                                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-end">
                                                    <div className="xl:col-span-4 space-y-1">
                                                        <Label className="text-[9px] uppercase font-black text-slate-400 tracking-wider">{t('modals.metricLabel')}</Label>
                                                        <Input
                                                            value={editEntityKpi.metric}
                                                            onChange={(e) => setEditEntityKpi(prev => ({ ...prev, metric: e.target.value }))}
                                                            placeholder={t('modals.metricPlaceholder')}
                                                            className="h-11 rounded-2xl text-xs font-bold bg-white border-slate-200 shadow-sm focus:ring-4 focus:ring-violet-500/10 focus:border-violet-400"
                                                        />
                                                    </div>
                                                    <div className="xl:col-span-2 space-y-1">
                                                        <Label className="text-[9px] uppercase font-black text-slate-400 tracking-wider">{t('modals.classLabel')}</Label>
                                                        <select
                                                            value={editEntityKpi.kpi_class}
                                                            onChange={(e) => setEditEntityKpi(prev => ({ ...prev, kpi_class: e.target.value }))}
                                                            className="w-full h-11 px-3 text-xs font-bold border border-slate-200 rounded-2xl bg-white shadow-sm"
                                                        >
                                                            <option value="">{t('modals.selectPlaceholder')}</option>
                                                            <option value="GROWTH">GROWTH</option>
                                                            <option value="BRAND">BRAND</option>
                                                        </select>
                                                    </div>
                                                    <div className="xl:col-span-2 space-y-1">
                                                        <Label className="text-[9px] uppercase font-black text-slate-400 tracking-wider">{t('modals.typeLabel')}</Label>
                                                        <select
                                                            value={editEntityKpi.data_type}
                                                            onChange={(e) => setEditEntityKpi(prev => ({ ...prev, data_type: e.target.value }))}
                                                            className="w-full h-11 px-3 text-xs font-bold border border-slate-200 rounded-2xl bg-white shadow-sm"
                                                        >
                                                            <option value="">{t('modals.selectPlaceholder')}</option>
                                                            {KPI_TIPOS.map(tipo => <option key={tipo} value={tipo}>{tipo}</option>)}
                                                        </select>
                                                        {editEntityKpi.data_type === 'OTRO' && (
                                                            <Input
                                                                value={editEntityKpi.type_custom}
                                                                onChange={(e) => setEditEntityKpi(prev => ({ ...prev, type_custom: e.target.value }))}
                                                                placeholder={t('modals.specifyTypePlaceholder')}
                                                                className="h-9 rounded-xl text-[10px] font-bold bg-white border-violet-200"
                                                            />
                                                        )}
                                                    </div>
                                                    <div className="xl:col-span-3 space-y-1">
                                                        <Label className="text-[9px] uppercase font-black text-slate-400 tracking-wider">{t('modals.sourceLabel')}</Label>
                                                        <select
                                                            value={editEntityKpi.source}
                                                            onChange={(e) => setEditEntityKpi(prev => ({ ...prev, source: e.target.value }))}
                                                            className="w-full h-11 px-3 text-xs font-bold border border-slate-200 rounded-2xl bg-white shadow-sm"
                                                        >
                                                            <option value="">{t('modals.selectPlaceholder')}</option>
                                                            {KPI_SOURCES.map(source => <option key={source} value={source}>{source}</option>)}
                                                        </select>
                                                        {editEntityKpi.source === 'OTRO' && (
                                                            <Input
                                                                value={editEntityKpi.source_custom}
                                                                onChange={(e) => setEditEntityKpi(prev => ({ ...prev, source_custom: e.target.value }))}
                                                                placeholder={t('modals.specifySourcePlaceholder')}
                                                                className="h-9 rounded-xl text-[10px] font-bold bg-white border-violet-200"
                                                            />
                                                        )}
                                                    </div>
                                                    <div className="xl:col-span-1">
                                                        <Button
                                                            type="button"
                                                            className={`w-full h-11 rounded-2xl text-white font-black shadow-lg transition-all ${
                                                                editEntityKpiIndex !== null
                                                                    ? 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-100'
                                                                    : 'bg-violet-600 hover:bg-violet-700 shadow-violet-100'
                                                            }`}
                                                            onClick={() => {
                                                                if (!editEntityKpi.metric.trim()) return toast.error(t('messages.metricRequired'))
                                                                if (!editEntityKpi.kpi_class) return toast.error(t('messages.classRequired'))
                                                                const kpiToSave = normalizeKpi({
                                                                    ...editEntityKpi,
                                                                    data_type: editEntityKpi.data_type === 'OTRO' ? (editEntityKpi.type_custom || 'OTRO') : editEntityKpi.data_type,
                                                                    source: editEntityKpi.source === 'OTRO' ? (editEntityKpi.source_custom || 'OTRO') : editEntityKpi.source
                                                                })
                                                                setEditEntityModal(prev => {
                                                                    const updated = [...prev.kpi_indicators]
                                                                    if (editEntityKpiIndex !== null) {
                                                                        updated[editEntityKpiIndex] = kpiToSave
                                                                    } else {
                                                                        updated.push(kpiToSave)
                                                                    }
                                                                    return { ...prev, kpi_indicators: updated }
                                                                })
                                                                setEditEntityKpi({ metric: '', kpi_class: '', data_type: '', type_custom: '', impact: '', source: '', source_custom: '' })
                                                                setEditEntityKpiIndex(null)
                                                            }}
                                                        >
                                                            {editEntityKpiIndex !== null ? <Check size={15} /> : <Plus size={15} />}
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="max-h-52 overflow-y-auto border border-slate-100 rounded-2xl p-3 space-y-2 bg-white">
                                                {editEntityModal.kpi_indicators.length === 0 && (
                                                    <div className="text-[10px] text-slate-300 font-black uppercase tracking-widest py-6 text-center">{t('modals.noMetricsRegistered')}</div>
                                                )}
                                                {editEntityModal.kpi_indicators.map((kpi: any, idx: number) => (
                                                    <div key={`${kpi.metric}-${idx}`} className="grid grid-cols-12 gap-2 items-center bg-slate-50 border border-slate-100 rounded-2xl p-3 hover:border-violet-200 hover:bg-violet-50/30 transition-all group">
                                                        <span className="col-span-5 text-[11px] font-bold text-slate-700 truncate">{kpi.metric}</span>
                                                        <span className={`col-span-2 text-[9px] font-black uppercase px-2 py-0.5 rounded-full inline-flex w-fit ${
                                                            kpi.kpi_class === 'GROWTH' ? 'bg-emerald-100 text-emerald-700' : 'bg-violet-100 text-violet-700'
                                                        }`}>
                                                            {kpi.kpi_class || '-'}
                                                        </span>
                                                        <span className="col-span-2 text-[10px] font-bold text-slate-500 truncate">{kpi.data_type || '-'}</span>
                                                        <span className="col-span-2 text-[10px] font-bold text-slate-500 truncate">{kpi.source || '-'}</span>
                                                        <div className="col-span-1 flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const isCustomType = kpi.data_type && !KPI_TIPOS.includes(kpi.data_type)
                                                                    const isCustomSource = kpi.source && !KPI_SOURCES.includes(kpi.source)
                                                                    setEditEntityKpi({
                                                                        metric: kpi.metric || '',
                                                                        kpi_class: kpi.kpi_class || '',
                                                                        data_type: isCustomType ? 'OTRO' : (kpi.data_type || ''),
                                                                        type_custom: isCustomType ? kpi.data_type : '',
                                                                        impact: kpi.impact || '',
                                                                        source: isCustomSource ? 'OTRO' : (kpi.source || ''),
                                                                        source_custom: isCustomSource ? kpi.source : ''
                                                                    })
                                                                    setEditEntityKpiIndex(idx)
                                                                }}
                                                                className="p-1 text-slate-300 hover:text-violet-600"
                                                            >
                                                                <Edit2 size={12} />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditEntityModal(prev => ({ ...prev, kpi_indicators: prev.kpi_indicators.filter((_: any, i: number) => i !== idx) }))}
                                                                className="p-1 text-slate-300 hover:text-red-600"
                                                            >
                                                                <Trash2 size={12} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                            <p className="text-[10px] text-slate-400 font-semibold">{t('modals.bulkMetricsHint')}</p>
                                        </div>
                                    )}
                                    <div className="flex gap-3 pt-4">
                                        <Button variant="ghost" className="flex-1 rounded-xl" onClick={() => setEditEntityModal(prev => ({ ...prev, open: false }))}>Cancelar</Button>
                                        <Button
                                            className="flex-1 rounded-xl bg-slate-900 text-white font-bold"
                                            onClick={() => editEntityModal.onConfirm(editEntityModal.currentName, editEntityModal.currentPriority, editEntityModal.kpi_indicators)}
                                        >
                                            Guardar
                                        </Button>
                                    </div>
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>

                {/* Global Modals */}
                <AnimatePresence>
                    {!isCatalogReadOnly && isAdding && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
                            <motion.div
                                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 20, scale: 0.95 }}
                                className="bg-white w-full max-w-5xl rounded-[2.5rem] shadow-2xl relative overflow-hidden max-h-[92vh] flex flex-col"
                            >
                                <button
                                    onClick={() => setIsAdding(false)}
                                    className="absolute top-6 right-6 p-2 hover:bg-slate-100 rounded-full transition-all z-10"
                                >
                                    <X size={18} className="text-slate-400" />
                                </button>

                                <div className="p-8 overflow-y-auto flex-1">
                                    <div className="mb-6 flex justify-between items-end">
                                        <div>
                                            <h3 className="font-black text-slate-900 text-2xl tracking-tight">
                                                {editingId ? t('modals.editDetail') : t('modals.newRecord')}
                                            </h3>
                                            <div className="text-[10px] uppercase font-black text-blue-600 tracking-[0.2em] mt-2 flex items-center gap-2">
                                                <div className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                                                {selectedCategory === 'service_components' ? t('modals.serviceManagement') : `${modalTargetCategory.label || t('modals.masterCatalog')}`}
                                            </div>
                                        </div>
                                        {selectedCategory === 'service_components' && (
                                            <div className="flex gap-1.5 mb-1 px-2">
                                                {[1, 2, 3, 4, 5, 6].map(step => (
                                                    <div
                                                        key={step}
                                                        onClick={() => setModalStep(step)}
                                                        title={step === 1 ? 'Jerarquia' : step === 2 ? 'Identidad' : step === 3 ? 'Responsable' : step === 4 ? 'Roles de equipo' : step === 5 ? 'Casos de soporte' : t('modals.kpiStepTitle')}
                                                        className={`h-1.5 w-8 rounded-full transition-all duration-300 cursor-pointer hover:bg-blue-400 ${modalStep >= step ? 'bg-blue-600 shadow-sm shadow-blue-200' : 'bg-slate-100'}`}
                                                    />
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {selectedCategory === 'service_components' ? (
                                        <div className="space-y-6">
                                            {modalStep === 1 && (
                                                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                                                    <div className="bg-slate-50/50 p-6 rounded-[2rem] border border-slate-100 space-y-6">
                                                        <div className="flex items-center gap-2 mb-2">
                                                            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-black text-xs">1</div>
                                                            <h4 className="font-black text-slate-800 text-sm tracking-tight uppercase">{t('modals.hierarchy')}</h4>
                                                        </div>
                                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                                            <div className="space-y-2">
                                                                <Label className="text-[10px] uppercase font-black text-slate-400 ml-1 tracking-widest">{t('modals.macroCategory')}</Label>
                                                                <Input
                                                                    placeholder={t('modals.macroPlaceholder')}
                                                                    value={compForm.function_name}
                                                                    onChange={e => setCompForm({ ...compForm, function_name: e.target.value.toUpperCase() })}
                                                                    className="h-12 uppercase font-black text-slate-700 bg-white border-slate-200 rounded-2xl text-xs shadow-sm focus:ring-4 focus:ring-blue-500/5 transition-all"
                                                                />
                                                                <div className="flex flex-wrap gap-1 px-1 mt-2">
                                                                    {Array.from(new Set(hierarchy.map(f => f.function))).slice(0, 5).map(func => (
                                                                        <button key={func} type="button" onClick={() => setCompForm(prev => ({ ...prev, function_name: func }))} className="text-[9px] font-bold px-2 py-1 bg-slate-100 text-slate-500 rounded-lg hover:bg-blue-600 hover:text-white transition-all uppercase">{func}</button>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                            <div className="space-y-2">
                                                                <Label className="text-[10px] uppercase font-black text-slate-400 ml-1 tracking-widest">{t('modals.category')}</Label>
                                                                <Input
                                                                    placeholder={t('modals.categoryPlaceholder')}
                                                                    value={compForm.category_name}
                                                                    onChange={e => setCompForm({ ...compForm, category_name: e.target.value.toUpperCase() })}
                                                                    className="h-12 uppercase font-black text-slate-700 bg-white border-slate-200 rounded-2xl text-xs shadow-sm focus:ring-4 focus:ring-blue-500/5 transition-all"
                                                                />
                                                            </div>
                                                            <div className="space-y-2">
                                                                <Label className="text-[10px] uppercase font-black text-slate-400 ml-1 tracking-widest">{t('modals.subcategory')}</Label>
                                                                <Input
                                                                    placeholder={t('modals.subcategoryPlaceholder')}
                                                                    value={compForm.subcategory_name}
                                                                    onChange={e => setCompForm({ ...compForm, subcategory_name: e.target.value.toUpperCase() })}
                                                                    className="h-12 uppercase font-black text-slate-700 bg-white border-slate-200 rounded-2xl text-xs shadow-sm focus:ring-4 focus:ring-blue-500/5 transition-all"
                                                                />
                                                            </div>
                                                        </div>
                                                        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                                            <div className="space-y-2">
                                                                <Label className="text-[10px] uppercase font-black text-slate-400 ml-1 tracking-widest">{t('modals.priority')}</Label>
                                                                <div className="flex items-center gap-4">
                                                                    <Input
                                                                        type="number"
                                                                        value={compForm.priority}
                                                                        onChange={e => setCompForm({ ...compForm, priority: parseInt(e.target.value) || 0 })}
                                                                        className="h-12 w-24 font-black text-center bg-white border-slate-200 rounded-2xl shadow-sm"
                                                                    />
                                                                    <span className="text-[9px] font-bold text-slate-400 uppercase italic"></span>
                                                                </div>
                                                            </div>
                                                            {!editingId && (
                                                                <div className="flex items-center gap-3 px-4 py-2 bg-white rounded-2xl border border-slate-100 shadow-sm cursor-pointer hover:bg-slate-50 transition-all" onClick={() => setCompForm({ ...compForm, is_single_select: !compForm.is_single_select })}>
                                                                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${compForm.is_single_select ? 'bg-blue-600 border-blue-600' : 'border-slate-300'}`}>
                                                                        {compForm.is_single_select && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                                                    </div>
                                                                    <div className="text-[10px] font-black text-slate-600 uppercase tracking-tighter">{t('modals.singleSelect')}</div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-4 pt-4">
                                                        <Button onClick={() => handleSaveComponent(true)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-[1.5rem] h-14 font-black text-sm transition-all border border-slate-200 uppercase tracking-widest">
                                                            GUARDAR Y SALIR
                                                        </Button>
                                                        <Button onClick={() => {
                                                            if (!compForm.function_name || !compForm.category_name || !compForm.subcategory_name) {
                                                                toast.error("Completa la macro-categoría, categoría y subcategoría");
                                                                return;
                                                            }
                                                            setModalStep(2);
                                                        }} className="flex-[2] bg-blue-600 hover:bg-blue-700 text-white rounded-[1.5rem] h-14 font-black text-sm shadow-xl shadow-blue-100 transition-all flex items-center justify-center gap-3">
                                                            SIGUIENTE <ChevronRight size={18} />
                                                        </Button>
                                                    </div>
                                                </motion.div>
                                            )}

                                            {modalStep === 2 && (
                                                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                                                    <div className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
                                                        <div className="flex items-center gap-2 mb-2">
                                                            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-black text-xs">2</div>
                                                            <h4 className="font-black text-slate-800 text-sm tracking-tight uppercase">{t('modals.identity')}</h4>
                                                        </div>
                                                        <div className="space-y-2">
                                                            <Label className="text-[10px] uppercase font-black text-slate-400 ml-1 tracking-widest">{t('modals.componentName')}</Label>
                                                            <Input
                                                                placeholder={t('modals.componentNamePlaceholder')}
                                                                value={compForm.component_name}
                                                                onChange={e => setCompForm({ ...compForm, component_name: e.target.value.toUpperCase() })}
                                                                className="h-14 uppercase font-black text-slate-900 bg-slate-50/50 border-slate-200 rounded-[1.2rem] text-sm px-6 shadow-inner focus:bg-white transition-all"
                                                                autoFocus
                                                            />
                                                        </div>
                                                        <div className="space-y-2">
                                                            <Label className="text-[10px] uppercase font-black text-slate-400 ml-1 tracking-widest">{t('modals.detailedDescription')}</Label>
                                                            <textarea
                                                                placeholder={t('modals.descriptionPlaceholder')}
                                                                value={compForm.description}
                                                                onChange={e => setCompForm({ ...compForm, description: e.target.value })}
                                                                className="w-full h-40 p-6 text-xs font-bold text-slate-600 bg-slate-50/50 border border-slate-200 rounded-[1.5rem] focus:ring-4 focus:ring-blue-500/5 focus:border-blue-400 transition-all resize-none shadow-inner focus:bg-white"
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-4">
                                                        <Button onClick={() => setModalStep(1)} className="bg-white hover:bg-slate-50 text-slate-400 border border-slate-200 rounded-[1.5rem] h-14 w-14 flex items-center justify-center transition-all"><ChevronRight size={18} className="rotate-180" /></Button>
                                                        <Button onClick={() => handleSaveComponent(true)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-[1.5rem] h-14 font-black text-xs transition-all border border-slate-200 uppercase tracking-widest">GUARDAR Y SALIR</Button>
                                                        <Button onClick={() => handleSaveComponent(false)} className="flex-[2] bg-blue-600 hover:bg-blue-700 text-white rounded-[1.5rem] h-14 font-black text-sm shadow-xl shadow-blue-100 transition-all flex items-center justify-center gap-3">
                                                            GUARDAR Y SEGUIR <ChevronRight size={18} />
                                                        </Button>
                                                    </div>
                                                </motion.div>
                                            )}

                                            {modalStep === 3 && (
                                                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                                                    <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-6">
                                                        <div className="flex flex-col items-center gap-2 mb-4">
                                                            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-black text-xs mb-2">3</div>
                                                            <h4 className="font-black text-slate-900 text-lg tracking-tight uppercase">{t('modals.manager')}</h4>
                                                            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">{t('modals.selectManager')}</p>
                                                        </div>

                                                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 max-h-[300px] overflow-y-auto p-2 custom-scrollbar">
                                                            {roles.sort((a, b) => a.name.localeCompare(b.name)).map((role: any) => (
                                                                <div
                                                                    key={role.id}
                                                                    onClick={() => setCompForm({ ...compForm, parent_manager: role.name })}
                                                                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col items-center text-center gap-3 group relative ${compForm.parent_manager === role.name ? 'bg-slate-900 border-slate-900 text-white shadow-xl scale-[1.02]' : 'bg-slate-50 border-slate-100 text-slate-500 hover:border-blue-300 hover:bg-white'}`}
                                                                >
                                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${compForm.parent_manager === role.name ? 'bg-white/10' : 'bg-white'}`}>
                                                                        <Briefcase size={18} className={compForm.parent_manager === role.name ? 'text-white' : 'text-slate-400'} />
                                                                    </div>
                                                                    <span className="text-[10px] font-black uppercase tracking-tight leading-[1.1]">{role.name}</span>
                                                                    {compForm.parent_manager === role.name && (
                                                                        <div className="absolute -top-1 -right-1 w-5 h-5 bg-blue-600 rounded-full border-2 border-white flex items-center justify-center shadow-lg">
                                                                            <Check size={10} className="text-white font-black" />
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ))}


                                                        </div>

                                                        <div className="p-4 bg-slate-900/5 rounded-2xl border border-slate-100 flex gap-3">
                                                            <AlertCircle size={16} className="text-blue-500 mt-0.5 shrink-0" />
                                                            <p className="text-[10px] font-bold text-slate-500 leading-normal text-left">
                                                                {t('modals.managerTooltip')}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-4">
                                                        <Button onClick={() => setModalStep(2)} className="bg-white hover:bg-slate-50 text-slate-400 border border-slate-200 rounded-[1.5rem] h-14 w-14 flex items-center justify-center transition-all"><ChevronRight size={18} className="rotate-180" /></Button>
                                                        <Button onClick={() => handleSaveComponent(true)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-[1.5rem] h-14 font-black text-xs transition-all border border-slate-200 uppercase tracking-widest">GUARDAR Y SALIR</Button>
                                                        <Button onClick={() => handleSaveComponent(false)} className="flex-[2] bg-blue-600 hover:bg-blue-700 text-white rounded-[1.5rem] h-14 font-black text-sm shadow-xl shadow-blue-100 transition-all flex items-center justify-center gap-3">
                                                            GUARDAR Y SEGUIR <ChevronRight size={18} />
                                                        </Button>
                                                    </div>
                                                </motion.div>
                                            )}

                                            {modalStep === 4 && (
                                                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
                                                    <div className="bg-slate-50/30 p-8 rounded-[2.5rem] border border-slate-100 space-y-4">
                                                        <div className="flex items-center justify-between mb-4">
                                                            <div className="flex items-center gap-3">
                                                                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-black text-xs">4</div>
                                                                <h4 className="font-black text-slate-800 text-sm tracking-tight uppercase">{t('modals.teamRolesTitle')}</h4>
                                                            </div>
                                                            <span className="text-[9px] bg-blue-50 text-blue-600 font-black px-3 py-1 rounded-full uppercase tracking-widest">{t('modals.selectedCount', { count: selectedRoleIds.length })}</span>
                                                        </div>
                                                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 max-h-[350px] overflow-y-auto p-2 custom-scrollbar">
                                                            {roles.sort((a, b) => a.name.localeCompare(b.name)).map((role: any) => (
                                                                <div
                                                                    key={role.id}
                                                                    onClick={() => {
                                                                        setSelectedRoleIds(prev => prev.includes(role.id) ? prev.filter(id => id !== role.id) : [...prev, role.id])
                                                                    }}
                                                                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col items-center text-center gap-3 group relative ${selectedRoleIds.includes(role.id) ? 'bg-blue-600 border-blue-600 text-white shadow-lg' : 'bg-white border-slate-100 text-slate-600 hover:border-blue-300'}`}
                                                                >
                                                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${selectedRoleIds.includes(role.id) ? 'bg-white/20' : 'bg-slate-50 group-hover:bg-blue-50'}`}>
                                                                        <Users size={18} className={selectedRoleIds.includes(role.id) ? 'text-white' : 'text-slate-400 group-hover:text-blue-500'} />
                                                                    </div>
                                                                    <span className="text-[10px] font-black uppercase tracking-tight leading-[1.1]">{role.name}</span>
                                                                    {selectedRoleIds.includes(role.id) && (
                                                                        <div className="absolute -top-1 -right-1 w-5 h-5 bg-white rounded-full border-2 border-blue-600 flex items-center justify-center">
                                                                            <Check size={10} className="text-blue-600 font-black" />
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-4">
                                                        <Button onClick={() => setModalStep(3)} className="bg-white hover:bg-slate-50 text-slate-400 border border-slate-200 rounded-[1.5rem] h-14 w-14 flex items-center justify-center transition-all"><ChevronRight size={18} className="rotate-180" /></Button>
                                                        <Button onClick={() => handleSaveComponent(true)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-[1.5rem] h-14 font-black text-xs transition-all border border-slate-200 uppercase tracking-widest">GUARDAR Y SALIR</Button>
                                                        <Button onClick={() => handleSaveComponent(false)} className="flex-[2] bg-blue-600 hover:bg-blue-700 text-white rounded-[1.5rem] h-14 font-black text-sm shadow-xl shadow-blue-100 transition-all flex items-center justify-center gap-3">
                                                            GUARDAR Y SEGUIR <ChevronRight size={18} />
                                                        </Button>
                                                    </div>
                                                </motion.div>
                                            )}

                                            {modalStep === 5 && (
                                                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
                                                    <div className="bg-white p-10 rounded-[2.5rem] border border-slate-100 shadow-xl space-y-6">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white font-black text-xs">5</div>
                                                            <h4 className="font-black text-slate-800 text-sm tracking-tight uppercase">{t('modals.support')}</h4>
                                                        </div>
                                                        <div className="space-y-6">
                                                            <div className="space-y-3">
                                                                <Label className="text-[10px] uppercase font-black text-slate-400 ml-1 tracking-widest">{t('modals.addMotif')}</Label>
                                                                <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                                                                    <div className="md:col-span-6">
                                                                        <Input
                                                                            ref={motifInputRef}
                                                                            placeholder={t('modals.motifPlaceholder')}
                                                                            value={newMotif}
                                                                            onChange={e => setNewMotif(e.target.value)}
                                                                            onKeyDown={e => {
                                                                                if (e.key === 'Enter') {
                                                                                    e.preventDefault();
                                                                                    handleAddMotif();
                                                                                }
                                                                            }}
                                                                            className="h-12 bg-slate-50 border-slate-200 text-slate-700 rounded-xl text-xs font-bold focus:ring-blue-500/10 font-sans"
                                                                        />
                                                                    </div>
                                                                    <div className="md:col-span-2">
                                                                        <Input
                                                                            type="number"
                                                                            min={1}
                                                                            value={newMotifOrder}
                                                                            onChange={e => setNewMotifOrder(e.target.value)}
                                                                            placeholder="Orden"
                                                                            className="h-12 bg-slate-50 border-slate-200 text-slate-700 rounded-xl text-xs font-black text-center focus:ring-blue-500/10"
                                                                        />
                                                                    </div>
                                                                    <div className="md:col-span-4">
                                                                        <div className="flex gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200 h-12">
                                                                            {MOTIF_PRIORITY_ORDER.map(p => (
                                                                                <button
                                                                                    key={p}
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        setNewMotifPriorities(prev =>
                                                                                            prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]
                                                                                        )
                                                                                    }}
                                                                                    className={`flex-1 rounded-lg text-[8px] font-black transition-all uppercase tracking-tighter ${newMotifPriorities.includes(p)
                                                                                        ? 'bg-blue-600 text-white shadow-sm'
                                                                                        : 'text-slate-400 hover:bg-slate-100'}`}
                                                                                >
                                                                                    {p === 'CRITICA' ? 'CRÍT' : p}
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                    <div className="md:col-span-1 flex gap-2">
                                                                        <Button
                                                                            type="button"
                                                                            onClick={handleAddMotif}
                                                                            className={`h-12 w-full ${editingMotifIndex !== null ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'} text-white rounded-xl shadow-lg shadow-blue-500/20`}
                                                                        >
                                                                            {editingMotifIndex !== null ? <Check size={20} /> : <Plus size={20} />}
                                                                        </Button>
                                                                        {editingMotifIndex !== null && (
                                                                            <Button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    setEditingMotifIndex(null);
                                                                                    setNewMotif('');
                                                                                    setNewMotifOrder(String(renderMotifs().length + 1));
                                                                                    setNewMotifPriorities([]);
                                                                                }}
                                                                                className="h-12 w-12 bg-slate-200 hover:bg-slate-300 text-slate-600 rounded-xl"
                                                                            >
                                                                                <X size={20} />
                                                                            </Button>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <div className="space-y-3">
                                                                <Label className="text-[10px] uppercase font-black text-slate-400 ml-1 tracking-widest">{t('modals.registeredMotifs', { count: renderMotifs().length })}</Label>
                                                                <div className="bg-slate-50/50 border border-slate-100 rounded-[2rem] p-6 min-h-[150px] flex flex-wrap gap-2 content-start">
                                                                    {renderMotifs().length > 0 ? renderMotifs().map((motifObj: any, idx: number) => (
                                                                        <motion.div
                                                                            initial={{ opacity: 0, scale: 0.8 }}
                                                                            animate={{ opacity: 1, scale: 1 }}
                                                                            key={idx}
                                                                            onClick={() => handleEditMotif(idx)}
                                                                            className={`group flex flex-col gap-1 bg-white text-slate-700 px-4 py-3 rounded-2xl border transition-all shadow-sm w-[calc(50%-4px)] md:w-[calc(33.33%-6px)] cursor-pointer ${editingMotifIndex === idx ? 'border-blue-500 ring-1 ring-blue-500/20' : 'border-slate-100 hover:border-blue-500'}`}
                                                                        >
                                                                            <div className="flex justify-between items-start">
                                                                                <div className="pr-4">
                                                                                    <div className="mb-1 text-[9px] font-black uppercase tracking-[0.2em] text-slate-300">
                                                                                        {String(motifObj.order || idx + 1).padStart(2, '0')}
                                                                                    </div>
                                                                                    <span className={`text-[11px] font-black uppercase tracking-tight leading-tight line-clamp-2 ${editingMotifIndex === idx ? 'text-blue-600' : ''}`}>{motifObj.label}</span>
                                                                                </div>
                                                                                <div className="flex gap-1 shrink-0">
                                                                                    <button
                                                                                        onClick={(e) => { e.stopPropagation(); moveMotif(idx, 'up'); }}
                                                                                        disabled={idx === 0}
                                                                                        className="text-slate-300 hover:text-blue-500 transition-colors p-1 disabled:opacity-30 disabled:hover:text-slate-300"
                                                                                        title="Subir en el orden"
                                                                                    >
                                                                                        <ChevronUp size={12} />
                                                                                    </button>
                                                                                    <button
                                                                                        onClick={(e) => { e.stopPropagation(); moveMotif(idx, 'down'); }}
                                                                                        disabled={idx === renderMotifs().length - 1}
                                                                                        className="text-slate-300 hover:text-blue-500 transition-colors p-1 disabled:opacity-30 disabled:hover:text-slate-300"
                                                                                        title="Bajar en el orden"
                                                                                    >
                                                                                        <ChevronDown size={12} />
                                                                                    </button>
                                                                                    <button
                                                                                        onClick={(e) => { e.stopPropagation(); handleEditMotif(idx); }}
                                                                                        className={`transition-colors p-1 ${editingMotifIndex === idx ? 'text-blue-600' : 'text-slate-300 hover:text-blue-500'}`}
                                                                                    >
                                                                                        <Edit2 size={12} />
                                                                                    </button>
                                                                                    <button
                                                                                        onClick={(e) => { e.stopPropagation(); handleRemoveMotif(idx); }}
                                                                                        className="text-slate-300 hover:text-red-500 transition-colors p-1"
                                                                                    >
                                                                                        <X size={14} />
                                                                                    </button>
                                                                                </div>
                                                                            </div>
                                                                            <div className="flex flex-wrap gap-2 mt-1">
                                                                                {sortPriorities((motifObj.priorities || [motifObj.priority]) as string[]).map((p: string, pIdx: number) => (
                                                                                    <div key={pIdx} className="flex items-center gap-1">
                                                                                        <div className={`w-1.5 h-1.5 rounded-full ${p === 'CRITICA' ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]' : p === 'ALTA' ? 'bg-orange-500' : p === 'MEDIA' ? 'bg-blue-500' : 'bg-slate-400'}`} />
                                                                                        <span className={`text-[9px] font-black uppercase tracking-widest ${p === 'CRITICA' ? 'text-red-600' : p === 'ALTA' ? 'text-orange-600' : p === 'MEDIA' ? 'text-blue-600' : 'text-slate-400'}`}>
                                                                                            {p === 'CRITICA' ? 'CRÍT' : p}
                                                                                        </span>
                                                                                    </div>
                                                                                ))}
                                                                            </div>
                                                                        </motion.div>
                                                                    )) : (
                                                                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 py-8">
                                                                            <AlertCircle size={32} className="mb-2 opacity-20" />
                                                                            <p className="text-[10px] uppercase font-black tracking-widest opacity-40">{t('modals.noMotifs')}</p>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 flex gap-3">
                                                                <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                                                                    <AlertCircle size={14} className="text-blue-600" />
                                                                </div>
                                                                <p className="text-[10px] font-bold text-slate-400 leading-relaxed italic">
                                                                    {t('modals.motifTooltip')} {t('modals.motifOrderTooltip')}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="flex gap-4">
                                                        <Button onClick={() => setModalStep(4)} className="bg-white hover:bg-slate-50 text-slate-400 border border-slate-200 rounded-[1.5rem] h-14 w-14 flex items-center justify-center transition-all"><ChevronRight size={18} className="rotate-180" /></Button>
                                                        <Button onClick={() => handleSaveComponent(true)} className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-[1.5rem] h-14 font-black text-xs transition-all border border-slate-200 uppercase tracking-widest">GUARDAR Y SALIR</Button>
                                                        <Button onClick={() => handleSaveComponent(false)} className="flex-[2] bg-blue-600 hover:bg-blue-700 text-white rounded-[1.5rem] h-14 font-black text-sm shadow-xl shadow-blue-100 transition-all flex items-center justify-center gap-3">
                                                            GUARDAR Y SEGUIR <ChevronRight size={18} />
                                                        </Button>
                                                    </div>
                                                </motion.div>
                                            )}

                                            {modalStep === 6 && (
                                                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                                                    <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-6">
                                                        <div className="flex items-center gap-3 mb-2">
                                                            <div className="w-8 h-8 rounded-full bg-violet-100 flex items-center justify-center text-violet-600 font-black text-xs">6</div>
                                                            <div>
                                                                <h4 className="font-black text-slate-800 text-sm tracking-tight uppercase">{t('modals.kpiStepTitle')}</h4>
                                                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">{t('modals.kpiStepDescription')}</p>
                                                            </div>
                                                        </div>

                                                        {/* KPI Form - Refactored for Horizontal Layout */}
                                                        <div className="bg-slate-50/50 rounded-[2rem] p-7 border border-slate-100 shadow-inner space-y-6">
                                                            <div className="flex items-center justify-between px-1">
                                                                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                                                    <div className="w-2 h-2 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(139,92,246,0.4)]" />
                                                                    {editingKpiIndex !== null ? t('modals.kpiEditingIndicator') : t('modals.kpiAddIndicator')}
                                                                </div>
                                                            </div>

                                                            <div className="space-y-5">
                                                                {/* Row 1: Métrica & Clase */}
                                                                <div className="flex flex-col xl:flex-row gap-5">
                                                                    <div className="flex-[3] space-y-2">
                                                                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('modals.metricLabel')}</label>
                                                                        <div className="relative group">
                                                                            <TrendingUp size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-violet-500 transition-colors" />
                                                                            <input
                                                                                type="text"
                                                                                placeholder={t('modals.metricPlaceholder')}
                                                                                value={newKpi.metric}
                                                                                onChange={e => setNewKpi({ ...newKpi, metric: e.target.value })}
                                                                                className="w-full h-12 pl-12 pr-4 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-violet-500/10 focus:border-violet-400 transition-all placeholder:text-slate-300 shadow-sm"
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex-[1.2] space-y-2 min-w-[220px]">
                                                                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1 text-center block">{t('modals.classLabel')}</label>
                                                                        <div className="flex h-12 p-1.5 bg-white border border-slate-200 rounded-2xl shadow-sm">
                                                                            {['GROWTH', 'BRAND'].map(c => (
                                                                                <button
                                                                                    key={c}
                                                                                    type="button"
                                                                                    onClick={() => setNewKpi({ ...newKpi, kpi_class: c })}
                                                                                    className={`flex-1 rounded-xl text-[9px] font-black uppercase transition-all duration-500 ${newKpi.kpi_class === c
                                                                                        ? c === 'GROWTH' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' : 'bg-violet-600 text-white shadow-lg shadow-violet-200'
                                                                                        : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'
                                                                                        }`}
                                                                                >
                                                                                    {c}
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                {/* Row 2: Tipo, Fuente & Boton */}
                                                                <div className="grid grid-cols-1 md:grid-cols-4 xl:grid-cols-12 gap-5 items-end">
                                                                    <div className="md:col-span-1 xl:col-span-3 space-y-2">
                                                                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('modals.typeLabel')}</label>
                                                                        <select
                                                                            value={newKpi.data_type}
                                                                            onChange={e => setNewKpi({ ...newKpi, data_type: e.target.value })}
                                                                            className="w-full h-12 px-4 text-[11px] font-bold text-slate-700 bg-white border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-violet-500/10 focus:border-violet-400 transition-all shadow-sm appearance-none cursor-pointer"
                                                                        >
                                                                            <option value="">{t('modals.selectPlaceholder')}</option>
                                                                            {KPI_TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
                                                                        </select>
                                                                        {newKpi.data_type === 'OTRO' && (
                                                                            <input
                                                                                type="text"
                                                                                placeholder={t('modals.specifyTypePlaceholder')}
                                                                                value={newKpi.type_custom}
                                                                                onChange={e => setNewKpi({ ...newKpi, type_custom: e.target.value })}
                                                                                className="w-full h-10 px-3 mt-1 text-[10px] font-bold text-slate-600 bg-white border border-violet-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500/20 transition-all shadow-sm"
                                                                            />
                                                                        )}
                                                                    </div>
                                                                    <div className="md:col-span-2 xl:col-span-6 space-y-2">
                                                                        <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">{t('modals.sourceLabel')}</label>
                                                                        <select
                                                                            value={newKpi.source}
                                                                            onChange={e => setNewKpi({ ...newKpi, source: e.target.value })}
                                                                            className="w-full h-12 px-4 text-[11px] font-bold text-slate-700 bg-white border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-violet-500/10 focus:border-violet-400 transition-all shadow-sm appearance-none cursor-pointer"
                                                                        >
                                                                            <option value="">{t('modals.selectPlaceholder')}</option>
                                                                            {KPI_SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                                                                        </select>
                                                                        {newKpi.source === 'OTRO' && (
                                                                            <input
                                                                                type="text"
                                                                                placeholder={t('modals.specifySourcePlaceholder')}
                                                                                value={newKpi.source_custom}
                                                                                onChange={e => setNewKpi({ ...newKpi, source_custom: e.target.value })}
                                                                                className="w-full h-10 px-3 mt-1 text-[10px] font-bold text-slate-600 bg-white border border-violet-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500/20 transition-all shadow-sm"
                                                                            />
                                                                        )}
                                                                    </div>
                                                                    <div className="xl:col-span-3 flex gap-2">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                if (!newKpi.metric.trim()) return toast.error(t('messages.metricRequired'))
                                                                                if (!newKpi.kpi_class) return toast.error(t('messages.classRequired'))
                                                                                const kpiToAdd = {
                                                                                    ...newKpi,
                                                                                    data_type: newKpi.data_type === 'OTRO' ? newKpi.type_custom || 'OTRO' : newKpi.data_type,
                                                                                    source: newKpi.source === 'OTRO' ? newKpi.source_custom || 'OTRO' : newKpi.source
                                                                                }
                                                                                const updated = [...compForm.kpi_indicators]
                                                                                if (editingKpiIndex !== null) {
                                                                                    updated[editingKpiIndex] = kpiToAdd
                                                                                    setEditingKpiIndex(null)
                                                                                } else {
                                                                                    updated.push(kpiToAdd)
                                                                                }
                                                                                setCompForm({ ...compForm, kpi_indicators: updated })
                                                                                setNewKpi({ metric: '', kpi_class: '', data_type: '', type_custom: '', impact: '', source: '', source_custom: '' })
                                                                            }}
                                                                            className={`flex-1 h-12 rounded-2xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-[0.97] ${editingKpiIndex !== null
                                                                                ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-xl shadow-emerald-100'
                                                                                : 'bg-violet-600 hover:bg-violet-700 text-white shadow-xl shadow-violet-100'
                                                                                }`}
                                                                        >
                                                                            {editingKpiIndex !== null ? <Check size={16} /> : <Plus size={16} />}
                                                                            {editingKpiIndex !== null ? t('modals.kpiUpdateButton') : t('modals.kpiAddMetricButton')}
                                                                        </button>
                                                                        {editingKpiIndex !== null && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => { setEditingKpiIndex(null); setNewKpi({ metric: '', kpi_class: '', data_type: '', type_custom: '', impact: '', source: '', source_custom: '' }) }}
                                                                                className="h-12 w-12 rounded-2xl bg-white border border-slate-200 text-slate-400 hover:text-slate-600 hover:bg-slate-50 flex items-center justify-center transition-all shadow-sm"
                                                                            >
                                                                                <X size={20} />
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* KPI List */}
                                                        <div className="space-y-2">
                                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                                                                {t('modals.kpiRegisteredIndicators', { count: compForm.kpi_indicators.length })}
                                                            </label>

                                                            {compForm.kpi_indicators.length === 0 ? (
                                                                <div className="flex flex-col items-center justify-center py-10 border-2 border-dashed border-slate-100 rounded-2xl text-slate-300">
                                                                    <BarChart2 size={32} className="mb-2 opacity-30" />
                                                                    <p className="text-[10px] font-black uppercase tracking-widest opacity-50">{t('modals.kpiNoIndicatorsYet')}</p>
                                                                </div>
                                                            ) : (
                                                                <div className="max-h-[34vh] md:max-h-[38vh] overflow-y-auto custom-scrollbar pr-1">
                                                                    <div className="space-y-2 md:hidden">
                                                                        {compForm.kpi_indicators.map((kpi: any, idx: number) => (
                                                                            <motion.div
                                                                                key={idx}
                                                                                initial={{ opacity: 0, y: -6 }}
                                                                                animate={{ opacity: 1, y: 0 }}
                                                                                className={`p-3 rounded-2xl border transition-all ${editingKpiIndex === idx
                                                                                    ? 'border-violet-400 bg-violet-50 ring-1 ring-violet-400/20'
                                                                                    : 'border-slate-100 bg-white'
                                                                                    }`}
                                                                            >
                                                                                <div className="flex items-start justify-between gap-3">
                                                                                    <div className="min-w-0">
                                                                                        <div className="flex items-center gap-2">
                                                                                            <TrendingUp size={12} className="text-violet-400 shrink-0" />
                                                                                            <span className="text-[11px] font-bold text-slate-700 break-words">{kpi.metric}</span>
                                                                                        </div>
                                                                                        <div className="mt-2 flex flex-wrap gap-2">
                                                                                            <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${kpi.kpi_class === 'GROWTH'
                                                                                                ? 'bg-emerald-100 text-emerald-700'
                                                                                                : 'bg-violet-100 text-violet-700'
                                                                                                }`}>
                                                                                                {kpi.kpi_class}
                                                                                            </span>
                                                                                            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{kpi.data_type || '-'}</span>
                                                                                        </div>
                                                                                        <p className="mt-2 text-[10px] font-bold text-slate-400 break-all">{kpi.source || '-'}</p>
                                                                                    </div>
                                                                                    <div className="flex items-center gap-1 shrink-0">
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => {
                                                                                                const isCustomType = kpi.data_type && !KPI_TIPOS.includes(kpi.data_type)
                                                                                                const isCustomSource = kpi.source && !KPI_SOURCES.includes(kpi.source)
                                                                                                setNewKpi({
                                                                                                    ...kpi,
                                                                                                    data_type: isCustomType ? 'OTRO' : kpi.data_type,
                                                                                                    type_custom: isCustomType ? kpi.data_type : '',
                                                                                                    source: isCustomSource ? 'OTRO' : kpi.source,
                                                                                                    source_custom: isCustomSource ? kpi.source : ''
                                                                                                })
                                                                                                setEditingKpiIndex(idx)
                                                                                            }}
                                                                                            className="p-1.5 text-slate-300 hover:text-violet-500 transition-colors"
                                                                                        ><Edit2 size={12} /></button>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => {
                                                                                                const updated = compForm.kpi_indicators.filter((_: any, i: number) => i !== idx)
                                                                                                setCompForm({ ...compForm, kpi_indicators: updated })
                                                                                                if (editingKpiIndex === idx) { setEditingKpiIndex(null); setNewKpi({ metric: '', kpi_class: '', data_type: '', type_custom: '', impact: '', source: '', source_custom: '' }) }
                                                                                            }}
                                                                                            className="p-1.5 text-slate-300 hover:text-red-500 transition-colors"
                                                                                        ><Trash2 size={12} /></button>
                                                                                    </div>
                                                                                </div>
                                                                            </motion.div>
                                                                        ))}
                                                                    </div>

                                                                    <div className="hidden md:block space-y-2">
                                                                        <div className="sticky top-0 z-10 grid grid-cols-12 gap-2 px-3 py-2 bg-white/90 backdrop-blur rounded-xl border border-slate-100">
                                                                            <span className="col-span-4 text-[9px] font-black text-slate-300 uppercase tracking-widest">{t('modals.metricLabel')}</span>
                                                                            <span className="col-span-2 text-[9px] font-black text-slate-300 uppercase tracking-widest">{t('modals.classLabel')}</span>
                                                                            <span className="col-span-2 text-[9px] font-black text-slate-300 uppercase tracking-widest">{t('modals.typeLabel')}</span>
                                                                            <span className="col-span-3 text-[9px] font-black text-slate-300 uppercase tracking-widest">{t('modals.sourceLabel')}</span>
                                                                            <span className="col-span-1 text-[9px] font-black text-slate-300 uppercase tracking-widest text-right">{t('modals.actionsLabel')}</span>
                                                                        </div>
                                                                        {compForm.kpi_indicators.map((kpi: any, idx: number) => (
                                                                            <motion.div
                                                                                key={idx}
                                                                                initial={{ opacity: 0, y: -6 }}
                                                                                animate={{ opacity: 1, y: 0 }}
                                                                                className={`grid grid-cols-12 gap-2 items-center p-3 rounded-2xl border transition-all group/kpi ${editingKpiIndex === idx
                                                                                    ? 'border-violet-400 bg-violet-50 ring-1 ring-violet-400/20'
                                                                                    : 'border-slate-100 bg-white hover:border-violet-200 hover:bg-violet-50/30'
                                                                                    }`}
                                                                            >
                                                                                <div className="col-span-4 flex items-center gap-2 min-w-0">
                                                                                    <TrendingUp size={12} className="text-violet-400 shrink-0" />
                                                                                    <span className="text-[11px] font-bold text-slate-700 truncate">{kpi.metric}</span>
                                                                                </div>
                                                                                <div className="col-span-2">
                                                                                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${kpi.kpi_class === 'GROWTH'
                                                                                        ? 'bg-emerald-100 text-emerald-700'
                                                                                        : 'bg-violet-100 text-violet-700'
                                                                                        }`}>
                                                                                        {kpi.kpi_class}
                                                                                    </span>
                                                                                </div>
                                                                                <div className="col-span-2">
                                                                                    <span className="text-[10px] font-bold text-slate-500 truncate">{kpi.data_type || '-'}</span>
                                                                                </div>
                                                                                <div className="col-span-3">
                                                                                    <span className="text-[9px] font-bold text-slate-400 truncate block" title={kpi.source}>{kpi.source ? kpi.source.split(' ')[0] + '...' : '-'}</span>
                                                                                </div>
                                                                                <div className="col-span-1 flex items-center justify-end gap-1 opacity-100 md:opacity-0 md:group-hover/kpi:opacity-100 transition-opacity">
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => {
                                                                                            const isCustomType = kpi.data_type && !KPI_TIPOS.includes(kpi.data_type)
                                                                                            const isCustomSource = kpi.source && !KPI_SOURCES.includes(kpi.source)
                                                                                            setNewKpi({
                                                                                                ...kpi,
                                                                                                data_type: isCustomType ? 'OTRO' : kpi.data_type,
                                                                                                type_custom: isCustomType ? kpi.data_type : '',
                                                                                                source: isCustomSource ? 'OTRO' : kpi.source,
                                                                                                source_custom: isCustomSource ? kpi.source : ''
                                                                                            })
                                                                                            setEditingKpiIndex(idx)
                                                                                        }}
                                                                                        className="p-1 text-slate-300 hover:text-violet-500 transition-colors"
                                                                                    ><Edit2 size={12} /></button>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => {
                                                                                            const updated = compForm.kpi_indicators.filter((_: any, i: number) => i !== idx)
                                                                                            setCompForm({ ...compForm, kpi_indicators: updated })
                                                                                            if (editingKpiIndex === idx) { setEditingKpiIndex(null); setNewKpi({ metric: '', kpi_class: '', data_type: '', type_custom: '', impact: '', source: '', source_custom: '' }) }
                                                                                        }}
                                                                                        className="p-1 text-slate-300 hover:text-red-500 transition-colors"
                                                                                    ><Trash2 size={12} /></button>
                                                                                </div>
                                                                            </motion.div>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Navigation */}
                                                    <div className="flex gap-4 sticky bottom-0 bg-white pt-3">
                                                        <Button onClick={() => setModalStep(5)} className="bg-white hover:bg-slate-50 text-slate-400 border border-slate-200 rounded-[1.5rem] h-14 w-14 flex items-center justify-center transition-all"><ChevronRight size={18} className="rotate-180" /></Button>
                                                        <Button
                                                            onClick={() => handleSaveComponent(true)}
                                                            className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[1.5rem] h-14 font-black text-sm shadow-xl shadow-emerald-200 transition-all flex items-center justify-center gap-3"
                                                        >
                                                            <Save size={18} /> {editingId ? t('buttons.saveAll') : t('buttons.finish')}
                                                        </Button>
                                                    </div>
                                                </motion.div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <div className="space-y-2">
                                                <Label className="text-[10px] uppercase font-black text-slate-400 ml-1 tracking-wider">{t('modals.componentName')}</Label>
                                                <Input
                                                    placeholder={t('modals.optionPlaceholder')}
                                                    value={form.name}
                                                    onChange={e => setForm({ ...form, name: e.target.value })}
                                                    className="h-11 font-black text-slate-700 rounded-xl border-slate-100 text-sm"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-[10px] uppercase font-black text-slate-400 ml-1 tracking-wider">{t('modals.priority')}</Label>
                                                <Input
                                                    type="number"
                                                    value={form.priority}
                                                    onChange={e => setForm({ ...form, priority: parseInt(e.target.value) || 0 })}
                                                    className="h-11 font-black rounded-xl border-slate-100 text-sm"
                                                />
                                            </div>
                                            <div
                                                className="flex items-center gap-3 p-4 bg-slate-50/50 border border-slate-100 rounded-2xl cursor-pointer hover:bg-blue-50/50 hover:border-blue-100 transition-all"
                                                onClick={() => setForm({ ...form, active: !form.active })}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={form.active}
                                                    onChange={e => e.stopPropagation()}
                                                    className="w-5 h-5 text-blue-600 rounded border-slate-300"
                                                />
                                                <Label className="text-xs font-black text-slate-600 uppercase tracking-widest cursor-pointer">{t('modals.singleSelect')}</Label>
                                            </div>
                                            <div className="pt-6">
                                                <Button
                                                    onClick={handleSaveCatalog}
                                                    className="w-full bg-slate-900 hover:bg-black text-white rounded-2xl h-14 font-black text-base shadow-xl transition-all active:scale-[0.98]"
                                                >
                                                    {editingId ? t('buttons.save') : t('buttons.create')}
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>

                <AnimatePresence>
                    {!isCatalogReadOnly && isCategoryModalOpen && (
                        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="bg-white w-full max-w-md p-8 rounded-[2.5rem] shadow-2xl">
                                <h3 className="text-xl font-black text-slate-800 mb-6">{categoryForm.id ? t('modals.renameCategory') : t('modals.newCategory')}</h3>
                                <div className="space-y-4">
                                    <div className="space-y-2">
                                        <Label className="text-xs uppercase font-bold text-slate-400">{t('modals.componentName')}</Label>
                                        <Input autoFocus value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} className="h-12 rounded-xl text-lg font-bold" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-xs uppercase font-bold text-slate-400">{t('modals.priority')}</Label>
                                        <Input type="number" value={categoryForm.priority} onChange={(e) => setCategoryForm({ ...categoryForm, priority: parseInt(e.target.value) || 0 })} className="h-12 rounded-xl text-lg font-bold" />
                                    </div>
                                    <div className="flex justify-end gap-3 mt-6">
                                        <Button variant="ghost" className="rounded-xl" onClick={() => setIsCategoryModalOpen(false)}>{t('buttons.cancel')}</Button>
                                        <Button className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold" onClick={() => {
                                            const id = categoryForm.id || categoryForm.name.toLowerCase().replace(/\s+/g, '_');
                                            fetch('/api/admin/catalog-categories', {
                                                method: categoryForm.id ? 'PUT' : 'POST',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify({
                                                    category_id: id,
                                                    label: categoryForm.name.toUpperCase(),
                                                    wizard_step: categoryForm.step,
                                                    priority: categoryForm.priority
                                                })
                                            }).then(() => { fetchCategoryMeta(); fetchOptions(true); setIsCategoryModalOpen(false); toast.success(t('messages.saved')); });
                                        }}>{t('buttons.save')}</Button>
                                    </div>
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>

                <div className="max-w-7xl mx-auto space-y-8">
                    {isCatalogReadOnly && (
                        <div className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] font-black uppercase tracking-wider text-blue-700">
                            <Eye className="h-4 w-4" />
                            Visualización
                        </div>
                    )}
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg"><Database className="text-white w-8 h-8" /></div>
                        <div>
                            <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">{t('title')}</h1>
                            <p className="text-slate-500 font-bold uppercase text-[10px] tracking-widest mt-1">{t('subtitle')}</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                        <div className="lg:col-span-1 space-y-4">
                            <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-xl">
                                <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-4 px-3">{t('sections.configModules')}</p>
                                {[1, 2, 3, 'service', 5].map(id => {
                                    let label = '';
                                    if (id === 1) label = t('modules.general');
                                    if (id === 2) label = t('modules.commercial');
                                    if (id === 3) label = t('modules.contractual');
                                    if (id === 'service') label = t('modules.serviceComponents');
                                    if (id === 5) label = t('modules.documentation');

                                    const isSelected = id === 'service' ? selectedCategory === 'service_components' : selectedCategory === `step_${id}`;
                                    const clickHandler = id === 'service' ? () => setSelectedCategory('service_components') : () => setSelectedCategory(`step_${id}`);

                                    return (
                                        <button
                                            key={id}
                                            onClick={clickHandler}
                                            className={`w-full text-left px-4 py-4 rounded-2xl text-[11px] font-black transition-all flex items-center justify-between mb-2 ${isSelected ? 'bg-slate-900 text-white shadow-lg' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                                        >
                                            <span className="uppercase tracking-wider">{label}</span>
                                            <ChevronRight size={14} className={isSelected ? 'rotate-90' : ''} />
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="lg:col-span-3">
                            {selectedCategory === 'service_components' ? renderServiceComponents() : (
                                selectedCategory.startsWith('step_') ? renderMasterDataModule(parseInt(selectedCategory.split('_')[1])) : null
                            )}
                        </div>
                    </div>
                </div>
                <style jsx global>{`
                    .catalog-readonly [title*="Editar"],
                    .catalog-readonly [title*="Eliminar"],
                    .catalog-readonly [title*="Añadir"],
                    .catalog-readonly [title*="Activar"],
                    .catalog-readonly [title*="Desactivar"] {
                        display: none !important;
                    }
                    .catalog-readonly button:has(svg.lucide-plus),
                    .catalog-readonly button:has(svg.lucide-edit-2),
                    .catalog-readonly button:has(svg.lucide-pencil),
                    .catalog-readonly button:has(svg.lucide-pencil-line),
                    .catalog-readonly button:has(svg.lucide-pen),
                    .catalog-readonly button:has(svg.lucide-pen-line),
                    .catalog-readonly button:has(svg.lucide-square-pen),
                    .catalog-readonly button:has(svg.lucide-file-pen-line),
                    .catalog-readonly button:has(svg.lucide-trash-2),
                    .catalog-readonly button:has(svg.lucide-power),
                    .catalog-readonly button:has(svg.lucide-settings),
                    .catalog-readonly button:has(svg.lucide-save),
                    .catalog-readonly button:has(svg.lucide-check),
                    .catalog-readonly button:has(svg.lucide-x) {
                        display: none !important;
                    }
                    .catalog-readonly div[class*="opacity-0 group-hover/opt:opacity-100"],
                    .catalog-readonly div[class*="opacity-0 group-hover/cat:opacity-100"],
                    .catalog-readonly div[class*="opacity-0 group-hover/func:opacity-100"] {
                        display: none !important;
                    }
                `}</style>
            </div>
        </DashboardLayout>
    )
}

