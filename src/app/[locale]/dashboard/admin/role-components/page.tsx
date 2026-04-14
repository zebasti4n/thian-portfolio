'use client'

import React, { useState, useEffect } from 'react'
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
    Users,
    Layers,
    Search,
    Check,
    ChevronDown,
    Link2
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslations } from 'next-intl'

interface Role {
    id: string
    name: string
    description: string | null
    active: boolean
}

interface Component {
    id: string
    name: string
    function_area: string
    category: string
    subcategory: string
    active: boolean
    priority: number
    category_priority: number
    subcategory_priority: number
}

export default function RoleComponentsPage() {
    const t = useTranslations('roleComponents')
    const [roles, setRoles] = useState<Role[]>([])
    const [components, setComponents] = useState<Component[]>([])
    const [componentsByFunction, setComponentsByFunction] = useState<Record<string, Component[]>>({})
    const [assignments, setAssignments] = useState<Record<string, string[]>>({})
    const [rolePriorities, setRolePriorities] = useState<Record<string, Record<string, number>>>({})
    const [currentPriorities, setCurrentPriorities] = useState<Record<string, number>>({})
    const [categoryPriorities, setCategoryPriorities] = useState<Record<string, number>>({})
    const [subcategoryPriorities, setSubcategoryPriorities] = useState<Record<string, number>>({})
    const [loading, setLoading] = useState(true)

    const [selectedRole, setSelectedRole] = useState<Role | null>(null)
    const [selectedComponentIds, setSelectedComponentIds] = useState<string[]>([])
    const [expandedFunctions, setExpandedFunctions] = useState<Record<string, boolean>>({})

    const [isModalOpen, setIsModalOpen] = useState(false)
    const [editingRole, setEditingRole] = useState<Role | null>(null)
    const [formData, setFormData] = useState({ name: '', description: '' })

    const [searchRoles, setSearchRoles] = useState('')
    const [searchComponents, setSearchComponents] = useState('')

    useEffect(() => {
        fetchData()
    }, [])

    const fetchData = async () => {
        setLoading(true)
        try {
            const res = await fetch('/api/admin/role-components')
            const data = await res.json()

            if (data.success) {
                setRoles(data.roles || [])
                setComponents(data.components || [])
                setComponentsByFunction(data.componentsByFunction || {})
                setAssignments(data.assignments || {})
                setRolePriorities(data.priorities || {})

                // Expand all functions by default
                const expanded: Record<string, boolean> = {}
                Object.keys(data.componentsByFunction || {}).forEach(fn => {
                    expanded[fn] = true
                })
                setExpandedFunctions(expanded)
            } else {
                toast.error(t('messages.loadError'))
            }
        } catch (err) {
            toast.error(t('messages.connectionError'))
        } finally {
            setLoading(false)
        }
    }

    const handleSelectRole = (role: Role) => {
        setSelectedRole(role)
        setSelectedComponentIds(assignments[role.id] || [])
        setCurrentPriorities(rolePriorities[role.id] || {})
    }

    const toggleComponent = (componentId: string) => {
        setSelectedComponentIds(prev => {
            if (prev.includes(componentId)) {
                return prev.filter(id => id !== componentId)
            } else {
                return [...prev, componentId]
            }
        })
    }

    const toggleFunction = (functionName: string) => {
        setExpandedFunctions(prev => ({
            ...prev,
            [functionName]: !prev[functionName]
        }))
    }

    const selectAllInFunction = (functionName: string) => {
        const functionComponents = componentsByFunction[functionName] || []
        const allIds = functionComponents.map(c => c.id)
        setSelectedComponentIds(prev => {
            const existing = new Set(prev)
            allIds.forEach(id => existing.add(id))
            return Array.from(existing)
        })
    }

    const toggleSubcategory = (comps: Component[]) => {
        // Toggle ALL components in this subcategory (roles assigned at subcategory level)
        const ids = comps.map(c => c.id)
        const allSelected = ids.every(id => selectedComponentIds.includes(id))

        setSelectedComponentIds(prev => {
            if (allSelected) {
                return prev.filter(id => !ids.includes(id))
            } else {
                const missingIds = ids.filter(id => !prev.includes(id))
                return [...prev, ...missingIds]
            }
        })
    }

    const clearAllInFunction = (functionName: string) => {
        const functionComponents = componentsByFunction[functionName] || []
        const idsToRemove = new Set(functionComponents.map(c => c.id))
        setSelectedComponentIds(prev => prev.filter(id => !idsToRemove.has(id)))
    }

    const handleSaveAssignments = async () => {
        if (!selectedRole) return

        try {
            toast.loading(t('messages.savingAssignments'), { id: 'save-assignments' })

            const res = await fetch('/api/admin/role-components', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    roleId: selectedRole.id,
                    assignments: selectedComponentIds.map(id => ({
                        id,
                        priority: currentPriorities[id] || 0
                    })),
                    // Also send all priorities to update global values
                    globalPriorities: Object.entries(currentPriorities).map(([id, p]) => ({ id, priority: p })),
                    categoryPriorities: Object.entries(categoryPriorities).map(([name, p]) => ({ name, priority: p })),
                    subcategoryPriorities: Object.entries(subcategoryPriorities).map(([name, p]) => ({ name, priority: p }))
                })
            })

            const data = await res.json()

            if (data.success) {
                toast.success(t('messages.assignmentsSaved'), { id: 'save-assignments' })
                setRolePriorities(prev => ({
                    ...prev,
                    [selectedRole.id]: currentPriorities
                }))
            } else {
                toast.error(data.error || t('messages.saveError'), { id: 'save-assignments' })
            }
        } catch (err) {
            toast.error(t('messages.connectionError'), { id: 'save-assignments' })
        }
    }

    const openCreateModal = () => {
        setEditingRole(null)
        setFormData({ name: '', description: '' })
        setIsModalOpen(true)
    }

    const openEditModal = (role: Role) => {
        setEditingRole(role)
        setFormData({ name: role.name, description: role.description || '' })
        setIsModalOpen(true)
    }

    const handleSaveRole = async () => {
        if (!formData.name.trim()) {
            toast.error(t('messages.nameRequired'))
            return
        }

        try {
            toast.loading(t('messages.savingRole'), { id: 'save-role' })

            const method = editingRole ? 'PUT' : 'POST'
            const body = editingRole
                ? { roleId: editingRole.id, name: formData.name, description: formData.description }
                : { name: formData.name, description: formData.description }

            const res = await fetch('/api/admin/role-components', {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            })

            const data = await res.json()

            if (data.success) {
                toast.success(editingRole ? t('messages.roleUpdated') : t('messages.roleCreated'), { id: 'save-role' })
                setIsModalOpen(false)
                fetchData()
            } else {
                toast.error(data.error || t('messages.saveError'), { id: 'save-role' })
            }
        } catch (err) {
            toast.error(t('messages.connectionError'), { id: 'save-role' })
        }
    }

    const handleDeleteRole = async (role: Role) => {
        if (!confirm(t('messages.confirmDelete', { name: role.name }))) {
            return
        }

        try {
            toast.loading(t('messages.deletingRole'), { id: 'delete-role' })

            const res = await fetch(`/api/admin/role-components?roleId=${role.id}`, {
                method: 'DELETE'
            })

            const data = await res.json()

            if (data.success) {
                toast.success(t('messages.roleDeleted'), { id: 'delete-role' })
                if (selectedRole?.id === role.id) {
                    setSelectedRole(null)
                    setSelectedComponentIds([])
                }
                fetchData()
            } else {
                toast.error(data.error || t('messages.deleteError'), { id: 'delete-role' })
            }
        } catch (err) {
            toast.error(t('messages.connectionError'), { id: 'delete-role' })
        }
    }

    const filteredRoles = roles.filter(r =>
        r.name.toLowerCase().includes(searchRoles.toLowerCase())
    )

    const getFilteredComponentsByFunction = () => {
        if (!searchComponents.trim()) return componentsByFunction

        const filtered: Record<string, Component[]> = {}
        Object.entries(componentsByFunction).forEach(([fn, comps]) => {
            const matchingComps = comps.filter(c =>
                c.name.toLowerCase().includes(searchComponents.toLowerCase()) ||
                c.category.toLowerCase().includes(searchComponents.toLowerCase())
            )
            if (matchingComps.length > 0) {
                filtered[fn] = matchingComps
            }
        })
        return filtered
    }

    const filteredComponentsByFunction = getFilteredComponentsByFunction()

    if (loading) {
        return (
            <DashboardLayout>
                <div className="min-h-screen flex items-center justify-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
                </div>
            </DashboardLayout>
        )
    }

    return (
        <DashboardLayout>
            <div className="min-h-screen bg-[#F8FAFC]/50 p-4 md:p-8 font-sans">
                <div className="max-w-7xl mx-auto space-y-8">

                    {/* Header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-200">
                                <Link2 className="text-white w-8 h-8" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">
                                    {t('title')}
                                </h1>
                                <p className="text-slate-500 font-bold uppercase text-[10px] tracking-[0.2em] mt-1">
                                    {t('subtitle')}
                                </p>
                            </div>
                        </div>
                        <Button
                            onClick={openCreateModal}
                            className="bg-slate-900 hover:bg-slate-800 text-white rounded-2xl px-8 h-12 shadow-xl shadow-slate-200 transition-all font-bold"
                        >
                            <Plus className="mr-2 w-5 h-5" /> {t('newRole')}
                        </Button>
                    </div>

                    {/* Main Content */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                        {/* Left Panel: Roles List */}
                        <div className="lg:col-span-1 space-y-4">
                            <div className="bg-white p-4 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50">
                                <div className="flex items-center gap-2 mb-4 px-3">
                                    <Users className="w-4 h-4 text-slate-400" />
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                        {t('internalRoles', { count: roles.length })}
                                    </span>
                                </div>

                                <div className="relative mb-4 px-2">
                                    <Search className="absolute left-5 top-3 w-4 h-4 text-slate-300" />
                                    <Input
                                        placeholder={t('searchRole')}
                                        value={searchRoles}
                                        onChange={e => setSearchRoles(e.target.value)}
                                        className="pl-10 h-10 border-slate-200 rounded-xl text-sm"
                                    />
                                </div>

                                <div className="space-y-2 max-h-[60vh] overflow-y-auto custom-scrollbar pr-2">
                                    {filteredRoles.length === 0 ? (
                                        <div className="text-center py-8 text-slate-400 text-sm">
                                            {t('noRoles')}
                                        </div>
                                    ) : (
                                        filteredRoles.map(role => (
                                            <div
                                                key={role.id}
                                                onClick={() => handleSelectRole(role)}
                                                className={`p-4 rounded-2xl cursor-pointer transition-all group ${selectedRole?.id === role.id
                                                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200'
                                                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700'
                                                    }`}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-bold text-sm truncate">{role.name}</p>
                                                        {role.description && (
                                                            <p className={`text-[10px] line-clamp-1 mt-0.5 leading-tight ${selectedRole?.id === role.id ? 'text-indigo-100 opacity-90' : 'text-slate-500'}`}>
                                                                {role.description}
                                                            </p>
                                                        )}
                                                        <p className={`text-[10px] mt-1.5 font-medium ${selectedRole?.id === role.id ? 'text-indigo-200' : 'text-slate-400'}`}>
                                                            {t('assignedComponents', { count: assignments[role.id]?.length || 0 })}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); openEditModal(role) }}
                                                            className={`p-1.5 rounded-lg ${selectedRole?.id === role.id ? 'hover:bg-indigo-500' : 'hover:bg-slate-200'}`}
                                                        >
                                                            <Edit2 size={14} />
                                                        </button>
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); handleDeleteRole(role) }}
                                                            className={`p-1.5 rounded-lg ${selectedRole?.id === role.id ? 'hover:bg-red-500' : 'hover:bg-red-100 text-red-500'}`}
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Right Panel: Component Selection */}
                        <div className="lg:col-span-2 space-y-4">
                            {!selectedRole ? (
                                <div className="bg-white rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 p-12 text-center">
                                    <div className="w-20 h-20 bg-slate-100 rounded-3xl flex items-center justify-center mx-auto mb-6">
                                        <Layers className="w-10 h-10 text-slate-300" />
                                    </div>
                                    <h3 className="text-lg font-bold text-slate-600 mb-2">{t('selectRole')}</h3>
                                    <p className="text-slate-400 text-sm max-w-md mx-auto">
                                        {t('selectRoleDesc')}
                                    </p>
                                </div>
                            ) : (
                                <div className="bg-white rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 overflow-hidden">
                                    {/* Header */}
                                    <div className="p-6 border-b border-slate-100 bg-gradient-to-r from-indigo-50/50 to-purple-50/50">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h3 className="text-xl font-black text-slate-800">{selectedRole.name}</h3>
                                                {selectedRole.description && (
                                                    <p className="text-xs text-slate-500 mt-1 font-medium italic">
                                                        {selectedRole.description}
                                                    </p>
                                                )}
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-2">
                                                    {t('selectedComponents', { selected: selectedComponentIds.length, total: components.length })}
                                                </p>
                                            </div>
                                            <Button
                                                onClick={handleSaveAssignments}
                                                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-6 shadow-lg shadow-indigo-200"
                                            >
                                                <Save className="mr-2 w-4 h-4" /> {t('saveChanges')}
                                            </Button>
                                        </div>
                                    </div>

                                    {/* Search */}
                                    <div className="p-4 border-b border-slate-50">
                                        <div className="relative">
                                            <Search className="absolute left-4 top-3 w-4 h-4 text-slate-300" />
                                            <Input
                                                placeholder={t('searchComponent')}
                                                value={searchComponents}
                                                onChange={e => setSearchComponents(e.target.value)}
                                                className="pl-10 h-10 border-slate-200 rounded-xl text-sm"
                                            />
                                        </div>
                                    </div>

                                    {/* Component List by Function */}
                                    <div className="max-h-[55vh] overflow-y-auto custom-scrollbar">
                                        {Object.entries(filteredComponentsByFunction).sort((a, b) => a[0].localeCompare(b[0])).map(([functionName, comps]) => {
                                            // Further group by category and subcategory
                                            const categories: Record<string, {
                                                priority: number,
                                                subcategories: Record<string, {
                                                    priority: number,
                                                    components: Component[]
                                                }>
                                            }> = {}

                                            comps.forEach(c => {
                                                if (!categories[c.category]) {
                                                    categories[c.category] = {
                                                        priority: (c as any).category_priority || 0,
                                                        subcategories: {}
                                                    }
                                                }
                                                if (!categories[c.category].subcategories[c.subcategory]) {
                                                    categories[c.category].subcategories[c.subcategory] = {
                                                        priority: (c as any).subcategory_priority || 0,
                                                        components: []
                                                    }
                                                }
                                                categories[c.category].subcategories[c.subcategory].components.push(c)
                                            })

                                            return (
                                                <div key={functionName} className="border-b border-slate-50 last:border-0">
                                                    {/* Function Header */}
                                                    <div
                                                        className="flex items-center justify-between p-4 bg-slate-50/50 cursor-pointer hover:bg-slate-50 transition-colors"
                                                        onClick={() => toggleFunction(functionName)}
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <ChevronDown
                                                                className={`w-4 h-4 text-slate-400 transition-transform ${expandedFunctions[functionName] ? '' : '-rotate-90'}`}
                                                            />
                                                            <div className="w-2 h-2 rounded-full bg-indigo-500"></div>
                                                            <span className="font-bold text-sm text-slate-700 uppercase tracking-wide">{functionName}</span>
                                                            <span className="text-[10px] bg-slate-200 text-slate-500 px-2 py-0.5 rounded-full font-bold">
                                                                {comps.filter(c => selectedComponentIds.includes(c.id)).length}/{comps.length}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                                                            <button
                                                                onClick={() => selectAllInFunction(functionName)}
                                                                className="text-[9px] font-bold text-indigo-600 hover:text-indigo-800 px-2 py-1 bg-indigo-50 rounded-lg"
                                                            >
                                                                {t('selectAll')}
                                                            </button>
                                                            <button
                                                                onClick={() => clearAllInFunction(functionName)}
                                                                className="text-[9px] font-bold text-slate-400 hover:text-red-500 px-2 py-1 bg-slate-100 rounded-lg"
                                                            >
                                                                {t('clear')}
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* Categories */}
                                                    <AnimatePresence>
                                                        {expandedFunctions[functionName] && (
                                                            <motion.div
                                                                initial={{ height: 0, opacity: 0 }}
                                                                animate={{ height: 'auto', opacity: 1 }}
                                                                exit={{ height: 0, opacity: 0 }}
                                                                className="overflow-hidden"
                                                            >
                                                                {Object.entries(categories)
                                                                    .sort((a, b) => {
                                                                        const pA = categoryPriorities[a[0]] ?? a[1].priority;
                                                                        const pB = categoryPriorities[b[0]] ?? b[1].priority;
                                                                        if (pA !== pB) return pA - pB;
                                                                        return a[0].localeCompare(b[0]);
                                                                    })
                                                                    .map(([catName, catData]) => (
                                                                        <div key={catName} className="ml-4 border-l-2 border-slate-100 mb-2">
                                                                            {/* Category Title with Priority */}
                                                                            <div className="flex items-center justify-between p-2 pl-4 group/cat">
                                                                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{catName}</span>
                                                                                <div className="flex items-center gap-1 bg-slate-50 rounded-md border border-slate-100 p-0.5 opacity-0 group-hover/cat:opacity-100 transition-opacity">
                                                                                    <span className="text-[7px] font-bold text-slate-400 px-1 uppercase leading-none">Cat Prio</span>
                                                                                    <input
                                                                                        type="number"
                                                                                        value={categoryPriorities[catName] ?? catData.priority}
                                                                                        onChange={(e) => {
                                                                                            const val = parseInt(e.target.value) || 0;
                                                                                            setCategoryPriorities(prev => ({ ...prev, [catName]: val }));
                                                                                        }}
                                                                                        onClick={e => e.stopPropagation()}
                                                                                        className="w-8 h-4 text-center text-[9px] font-bold text-slate-600 bg-transparent border-none focus:ring-0 p-0"
                                                                                    />
                                                                                </div>
                                                                            </div>

                                                                            {/* Subcategories */}
                                                                            {Object.entries(catData.subcategories)
                                                                                .sort((a, b) => {
                                                                                    const pA = subcategoryPriorities[a[0]] ?? a[1].priority;
                                                                                    const pB = subcategoryPriorities[b[0]] ?? b[1].priority;
                                                                                    if (pA !== pB) return pA - pB;
                                                                                    return a[0].localeCompare(b[0]);
                                                                                })
                                                                                .map(([subName, subData]) => (
                                                                                    <div key={subName} className="ml-4 mb-3">
                                                                                        {/* Subcategory Title with Priority and Toggle */}
                                                                                        <div className="flex items-center justify-between mb-2 group/sub pr-4">
                                                                                            <div className="flex items-center gap-2 cursor-pointer" onClick={() => toggleSubcategory(subData.components)}>
                                                                                                <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${subData.components.every(c => selectedComponentIds.includes(c.id)) ? 'bg-indigo-600 border-indigo-600' : 'border-slate-300 bg-white'}`}>
                                                                                                    {subData.components.every(c => selectedComponentIds.includes(c.id)) && <Check size={10} className="text-white" />}
                                                                                                </div>
                                                                                                <span className={`text-[9px] font-bold ${subData.components.every(c => selectedComponentIds.includes(c.id)) ? 'text-indigo-600' : 'text-slate-500'}`}>{subName}</span>
                                                                                            </div>
                                                                                            <div className="flex items-center gap-1 bg-slate-50 rounded-md border border-slate-100 p-0.5 opacity-0 group-hover/sub:opacity-100 transition-opacity">
                                                                                                <span className="text-[7px] font-bold text-slate-400 px-1 uppercase leading-none">Sub Prio</span>
                                                                                                <input
                                                                                                    type="number"
                                                                                                    value={subcategoryPriorities[subName] ?? subData.priority}
                                                                                                    onChange={(e) => {
                                                                                                        const val = parseInt(e.target.value) || 0;
                                                                                                        setSubcategoryPriorities(prev => ({ ...prev, [subName]: val }));
                                                                                                    }}
                                                                                                    onClick={e => e.stopPropagation()}
                                                                                                    className="w-8 h-4 text-center text-[9px] font-bold text-slate-600 bg-transparent border-none focus:ring-0 p-0"
                                                                                                />
                                                                                            </div>
                                                                                        </div>

                                                                                        {/* Components */}
                                                                                        {/* Components */}
                                                                                        <div className="grid grid-cols-1 gap-2 pr-4 pl-6">
                                                                                            {subData.components.sort((a, b) => {
                                                                                                // Sort by Priority (Parents first), then Name
                                                                                                const pA = currentPriorities[a.id] ?? (a as any).priority ?? 999;
                                                                                                const pB = currentPriorities[b.id] ?? (b as any).priority ?? 999;
                                                                                                if (pA !== pB) return pA - pB;
                                                                                                return a.name.localeCompare(b.name);
                                                                                            }).map(comp => {
                                                                                                const isSelected = selectedComponentIds.includes(comp.id)


                                                                                                return (
                                                                                                    <div key={comp.id} className={`flex items-center gap-3 p-2 rounded-lg border border-transparent transition-all ${isSelected ? 'bg-indigo-50/30' : 'bg-transparent text-slate-400'}`}>
                                                                                                        <div className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-indigo-300' : 'bg-slate-200'}`} />
                                                                                                        <div className="flex-1 min-w-0">
                                                                                                            <p className={`text-[10px] font-medium truncate ${isSelected ? 'text-indigo-600' : 'text-slate-500'}`}>{comp.name}</p>
                                                                                                        </div>
                                                                                                    </div>
                                                                                                )
                                                                                            })}
                                                                                        </div>
                                                                                    </div>
                                                                                ))}
                                                                        </div>
                                                                    ))}
                                                            </motion.div>
                                                        )}
                                                    </AnimatePresence>
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Modal for Create/Edit Role */}
                <AnimatePresence>
                    {isModalOpen && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className="bg-white w-full max-w-lg rounded-[2rem] shadow-2xl overflow-hidden"
                            >
                                <div className="p-8 border-b border-slate-100 bg-gradient-to-br from-slate-50 to-white">
                                    <div className="flex justify-between items-start">
                                        <div className="flex items-center gap-4">
                                            <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200/50">
                                                <Users className="text-white w-6 h-6" />
                                            </div>
                                            <div>
                                                <h3 className="font-black text-slate-800 text-2xl">
                                                    {editingRole ? t('editRole') : t('createRole')}
                                                </h3>
                                                <p className="text-[11px] uppercase font-bold text-slate-400 tracking-[0.15em] mt-1">
                                                    {t('roleConfig')}
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={() => setIsModalOpen(false)}
                                            className="p-2.5 hover:bg-slate-200 rounded-xl transition-colors group"
                                        >
                                            <X size={22} className="text-slate-400 group-hover:text-slate-600" />
                                        </button>
                                    </div>
                                </div>
                                <div className="p-8 space-y-6">
                                    <div className="space-y-2.5">
                                        <Label className="text-xs uppercase font-bold text-slate-600 ml-1 flex items-center gap-2">
                                            <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                                            {t('roleName')}
                                        </Label>
                                        <Input
                                            placeholder={t('roleNamePlaceholder')}
                                            value={formData.name}
                                            onChange={e => setFormData({ ...formData, name: e.target.value.toUpperCase() })}
                                            className="uppercase font-bold text-base h-14 rounded-xl border-2 border-slate-200 focus:border-indigo-500 transition-colors px-5"
                                            autoFocus
                                        />
                                        <p className="text-[10px] text-slate-400 ml-1 font-medium">
                                            El nombre del rol será visible para todos los usuarios del sistema
                                        </p>
                                    </div>
                                    <div className="space-y-2.5">
                                        <Label className="text-xs uppercase font-bold text-slate-600 ml-1 flex items-center gap-2">
                                            <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                                            {t('description')}
                                        </Label>
                                        <textarea
                                            placeholder={t('descriptionPlaceholder')}
                                            value={formData.description}
                                            onChange={e => setFormData({ ...formData, description: e.target.value })}
                                            className="w-full min-h-[120px] text-sm rounded-xl border-2 border-slate-200 focus:border-purple-500 transition-colors px-5 py-4 resize-none focus:outline-none focus:ring-0"
                                            rows={4}
                                        />
                                        <p className="text-[10px] text-slate-400 ml-1 font-medium">
                                            Describe las responsabilidades y alcance de este rol
                                        </p>
                                    </div>
                                </div>
                                <div className="p-8 pt-4 bg-slate-50 border-t border-slate-100">
                                    <div className="flex gap-3">
                                        <Button
                                            onClick={() => setIsModalOpen(false)}
                                            className="flex-1 bg-white hover:bg-slate-100 text-slate-700 border-2 border-slate-200 rounded-xl h-14 font-bold shadow-sm transition-all"
                                        >
                                            Cancelar
                                        </Button>
                                        <Button
                                            onClick={handleSaveRole}
                                            className="flex-1 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl h-14 font-bold shadow-lg shadow-indigo-200 transition-all"
                                        >
                                            {editingRole ? t('saveChanges') : t('createRole')}
                                        </Button>
                                    </div>
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>
            </div>
        </DashboardLayout>
    )
}
