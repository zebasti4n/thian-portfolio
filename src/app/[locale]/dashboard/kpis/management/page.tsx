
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
    ChevronRight,
    Search,
    Target,
    Activity,
    Layers,
    Settings,
    TrendingUp,
    Zap,
    Cpu,
    BarChart3,
    Hash,
    Percent,
    DollarSign,
    ToggleLeft
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { motion, AnimatePresence } from 'framer-motion'

const TABS = [
    { id: 'definitions', label: 'Indicadores (KPIs)', icon: Target },
    { id: 'categories', label: 'Categorías', icon: Layers },
    { id: 'units', label: 'Unidades de Medida', icon: Settings },
]

export default function KPIManagementPage() {
    const [activeTab, setActiveTab] = useState('definitions')
    const [loading, setLoading] = useState(true)

    // Data states
    const [definitions, setDefinitions] = useState<any[]>([])
    const [categories, setCategories] = useState<any[]>([])
    const [units, setUnits] = useState<any[]>([])

    // UI states
    const [isAdding, setIsAdding] = useState(false)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [searchTerm, setSearchTerm] = useState('')

    // Form states
    const [defForm, setDefForm] = useState({
        name: '',
        description: '',
        category_id: '',
        unit_id: '',
        data_source: '',
        is_automated: false,
        calculation_logic: ''
    })

    const [catForm, setCatForm] = useState({
        name: '',
        color: '#3b82f6',
        icon: 'Activity',
        priority: 0
    })

    const [unitForm, setUnitForm] = useState({
        name: '',
        symbol: '',
        precision: 2
    })

    useEffect(() => {
        fetchAllData()
    }, [])

    const fetchAllData = async () => {
        setLoading(true)
        try {
            const [resDef, resCat, resUnit] = await Promise.all([
                fetch('/api/admin/kpis/definitions'),
                fetch('/api/admin/kpis/categories'),
                fetch('/api/admin/kpis/units')
            ])
            const [dataDef, dataCat, dataUnit] = await Promise.all([
                resDef.json(),
                resCat.json(),
                resUnit.json()
            ])

            if (dataDef.success) setDefinitions(dataDef.data)
            if (dataCat.success) setCategories(dataCat.data)
            if (dataUnit.success) setUnits(dataUnit.data)
        } catch (e) {
            toast.error("Error al cargar datos")
        } finally {
            setLoading(false)
        }
    }

    const handleSaveDefinition = async () => {
        if (!defForm.name || !defForm.category_id || !defForm.unit_id) {
            return toast.error("Nombre, Categoría y Unidad son obligatorios")
        }
        try {
            const url = '/api/admin/kpis/definitions'
            const method = editingId ? 'PUT' : 'POST'
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(editingId ? { id: editingId, ...defForm } : defForm)
            })
            const data = await res.json()
            if (data.success) {
                toast.success("Indicador guardado")
                setIsAdding(false); setEditingId(null); fetchAllData()
            } else throw new Error(data.error)
        } catch (e: any) { toast.error(e.message) }
    }

    const handleSaveCategory = async () => {
        if (!catForm.name) return toast.error("El nombre es obligatorio")
        try {
            const url = '/api/admin/kpis/categories'
            const method = editingId ? 'PUT' : 'POST'
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(editingId ? { id: editingId, ...catForm } : catForm)
            })
            const data = await res.json()
            if (data.success) {
                toast.success("Categoría guardada")
                setIsAdding(false); setEditingId(null); fetchAllData()
            } else throw new Error(data.error)
        } catch (e: any) { toast.error(e.message) }
    }

    const handleDelete = async (id: string, endpoint: string) => {
        if (!confirm("¿Estás seguro de eliminar este registro?")) return
        try {
            const res = await fetch(`/api/admin/kpis/${endpoint}?id=${id}`, { method: 'DELETE' })
            if (res.ok) {
                toast.success("Eliminado correctamente")
                fetchAllData()
            }
        } catch (e) { toast.error("Error al eliminar") }
    }

    const renderDefinitions = () => {
        const filtered = definitions.filter(d => d.name.toLowerCase().includes(searchTerm.toLowerCase()))

        // Group by category
        const grouped: Record<string, any[]> = {}
        filtered.forEach(d => {
            const catName = d.category?.name || 'SIN CATEGORÍA'
            if (!grouped[catName]) grouped[catName] = []
            grouped[catName].push(d)
        })

        return (
            <div className="space-y-8 pb-20">
                <div className="bg-white p-2 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 flex flex-col md:flex-row items-center">
                    <div className="relative flex-1 w-full">
                        <Search className="absolute left-6 top-4 w-5 h-5 text-slate-300" />
                        <Input placeholder="Buscar indicadores..." className="pl-14 h-14 border-0 bg-transparent focus-visible:ring-0 text-slate-600 font-medium" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                    </div>
                    <Button onClick={() => {
                        setDefForm({ name: '', description: '', category_id: '', unit_id: '', data_source: '', is_automated: false, calculation_logic: '' })
                        setEditingId(null); setIsAdding(true)
                    }} className="m-1.5 h-11 px-6 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-bold transition-all shadow-lg shadow-slate-200">
                        <Plus className="mr-2 w-4 h-4" /> Nuevo KPI
                    </Button>
                </div>

                {Object.entries(grouped).map(([catName, list], idx) => (
                    <div key={idx} className="space-y-4">
                        <div className="flex items-center gap-3 px-4">
                            <div className="w-2 h-2 rounded-full bg-blue-500 shadow-lg shadow-blue-200"></div>
                            <h3 className="font-black text-slate-800 uppercase tracking-widest text-xs">{catName}</h3>
                            <div className="flex-1 h-px bg-slate-100"></div>
                            <span className="text-[10px] font-bold text-slate-400">{list.length} INDICADORES</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {list.map((def, dIdx) => (
                                <div key={dIdx} className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl hover:border-blue-200 transition-all group relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                        <button onClick={() => {
                                            setDefForm({
                                                name: def.name,
                                                description: def.description || '',
                                                category_id: def.category_id,
                                                unit_id: def.unit_id,
                                                data_source: def.data_source || '',
                                                is_automated: def.is_automated,
                                                calculation_logic: def.calculation_logic || ''
                                            })
                                            setEditingId(def.id)
                                            setIsAdding(true)
                                        }} className="p-2 text-slate-400 hover:text-blue-600 rounded-xl hover:bg-blue-50">
                                            <Edit2 size={16} />
                                        </button>
                                        <button onClick={() => handleDelete(def.id, 'definitions')} className="p-2 text-slate-300 hover:text-red-500 rounded-xl hover:bg-red-50">
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                    <div className="space-y-4">
                                        <div className="flex items-start gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-slate-50 flex items-center justify-center text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                                                {def.unit?.symbol === '%' ? <Percent size={20} /> : (def.unit?.symbol === '$' ? <DollarSign size={20} /> : <Hash size={20} />)}
                                            </div>
                                            <div className="flex-1">
                                                <h4 className="font-bold text-slate-800 leading-tight group-hover:text-blue-700 transition-colors uppercase text-sm">{def.name}</h4>
                                                <p className="text-[10px] font-bold text-slate-400 uppercase mt-1">{def.unit?.name}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${def.is_automated ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                                                {def.is_automated ? 'Automático' : 'Manual'}
                                            </span>
                                            {def.data_source && (
                                                <span className="text-[9px] font-black bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full uppercase">
                                                    {def.data_source}
                                                </span>
                                            )}
                                        </div>
                                        {def.description && (
                                            <p className="text-xs text-slate-500 line-clamp-2">{def.description}</p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        )
    }

    const renderCategories = () => (
        <div className="space-y-6">
            <div className="flex justify-between items-center bg-white p-6 rounded-[2rem] border border-slate-100">
                <div>
                    <h3 className="font-black text-slate-800 uppercase tracking-widest text-sm">Categorías de KPIs</h3>
                    <p className="text-xs text-slate-400 font-bold uppercase mt-1">Organización lógica de indicadores</p>
                </div>
                <Button onClick={() => {
                    setCatForm({ name: '', color: '#3b82f6', icon: 'Activity', priority: 0 })
                    setEditingId(null); setIsAdding(true)
                }} className="bg-blue-600 hover:bg-blue-500 text-white rounded-2xl font-bold h-12 px-8 shadow-xl shadow-blue-200">
                    <Plus className="mr-2 w-5 h-5" /> Nueva Categoría
                </Button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {categories.map((cat, idx) => (
                    <div key={idx} className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-2xl transition-all group relative">
                        <div className="absolute top-6 right-6 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => {
                                setCatForm({ name: cat.name, color: cat.color, icon: cat.icon, priority: cat.priority })
                                setEditingId(cat.id)
                                setIsAdding(true)
                            }} className="p-2 text-slate-400 hover:text-blue-600 rounded-xl hover:bg-blue-50"><Edit2 size={16} /></button>
                            <button onClick={() => handleDelete(cat.id, 'categories')} className="p-2 text-slate-300 hover:text-red-500 rounded-xl hover:bg-red-50"><Trash2 size={16} /></button>
                        </div>
                        <div className="space-y-6">
                            <div className="w-16 h-16 rounded-3xl flex items-center justify-center text-white text-2xl shadow-lg" style={{ backgroundColor: cat.color, boxShadow: `0 10px 20px -5px ${cat.color}44` }}>
                                <Layers size={28} />
                            </div>
                            <div>
                                <h4 className="font-extrabold text-slate-800 text-lg uppercase">{cat.name}</h4>
                                <div className="flex items-center gap-3 mt-2">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ORDEN: {cat.priority}</span>
                                    <div className="w-1 h-1 rounded-full bg-slate-200"></div>
                                    <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">{definitions.filter(d => d.category_id === cat.id).length} INDICADORES</span>
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )

    return (
        <DashboardLayout>
            <div className="min-h-screen bg-[#F8FAFC]/50 p-4 md:p-8 font-sans">
                <div className="max-w-7xl mx-auto space-y-10">
                    {/* Header */}
                    <div className="relative overflow-hidden bg-slate-900 rounded-[3rem] p-10 md:p-16 text-white shadow-3xl">
                        <div className="absolute top-0 right-0 w-1/3 h-full bg-gradient-to-l from-blue-600/20 to-transparent"></div>
                        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8">
                            <div className="space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20">
                                        <TrendingUp className="w-6 h-6 text-white" />
                                    </div>
                                    <span className="text-[11px] font-black uppercase tracking-[0.4em] text-blue-400">KPI Performance Engine</span>
                                </div>
                                <h1 className="text-4xl md:text-5xl font-black tracking-tight">Gestión de Indicadores</h1>
                                <p className="text-slate-400 font-medium max-w-xl text-sm md:text-base">
                                    Configura los indicadores clave de rendimiento (KPIs) para medir el éxito de tus clientes de manera objetiva y automatizada.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Tabs */}
                    <div className="flex items-center gap-2 bg-white p-2 rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 w-fit mx-auto md:mx-0">
                        {TABS.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`flex items-center gap-3 px-6 py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === tab.id ? 'bg-slate-900 text-white shadow-xl shadow-slate-200 scale-105' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
                            >
                                <tab.icon size={16} />
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Content */}
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeTab}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            transition={{ duration: 0.2 }}
                        >
                            {loading ? (
                                <div className="py-20 text-center space-y-4">
                                    <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
                                    <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest">Cargando Sistema...</p>
                                </div>
                            ) : (
                                activeTab === 'definitions' ? renderDefinitions() : (activeTab === 'categories' ? renderCategories() : <div className="p-12 text-slate-400 text-center font-bold">Módulo de Unidades en Construcción...</div>)
                            )}
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>

            {/* Modals */}
            <AnimatePresence>
                {isAdding && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md">
                        <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} className="bg-white w-full max-w-2xl rounded-[3rem] shadow-3xl overflow-hidden">
                            <div className="p-8 border-b border-slate-50 flex justify-between items-center bg-slate-50/50">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center text-white shadow-lg">
                                        {activeTab === 'definitions' ? <Target size={24} /> : <Layers size={24} />}
                                    </div>
                                    <div>
                                        <h3 className="font-black text-slate-800 text-xl uppercase tracking-tight">{editingId ? 'Editar' : 'Crear'} {activeTab === 'definitions' ? 'Indicador' : 'Categoría'}</h3>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">KPI Management Studio</p>
                                    </div>
                                </div>
                                <button onClick={() => setIsAdding(false)} className="p-3 hover:bg-slate-200 rounded-2xl transition-all text-slate-400 hover:text-slate-600"><X size={20} /></button>
                            </div>

                            <div className="p-10 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
                                {activeTab === 'definitions' ? (
                                    <div className="space-y-6 text-xs">
                                        <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label className="uppercase font-black text-slate-400 ml-1 tracking-widest">Categoría</Label>
                                                <select value={defForm.category_id} onChange={e => setDefForm({ ...defForm, category_id: e.target.value })} className="w-full h-12 px-4 rounded-xl border border-slate-200 font-bold focus:ring-2 focus:ring-blue-500 outline-none">
                                                    <option value="">Seleccionar...</option>
                                                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                                </select>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="uppercase font-black text-slate-400 ml-1 tracking-widest">Unidad</Label>
                                                <select value={defForm.unit_id} onChange={e => setDefForm({ ...defForm, unit_id: e.target.value })} className="w-full h-12 px-4 rounded-xl border border-slate-200 font-bold focus:ring-2 focus:ring-blue-500 outline-none">
                                                    <option value="">Seleccionar...</option>
                                                    {units.map(u => <option key={u.id} value={u.id}>{u.name} ({u.symbol})</option>)}
                                                </select>
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="uppercase font-black text-slate-400 ml-1 tracking-widest">Nombre del Indicador</Label>
                                            <Input placeholder="Ej. ROAS Global" value={defForm.name} onChange={e => setDefForm({ ...defForm, name: e.target.value.toUpperCase() })} className="h-12 rounded-xl font-bold uppercase border-slate-200" />
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="uppercase font-black text-slate-400 ml-1 tracking-widest">Descripción / Propósito</Label>
                                            <textarea value={defForm.description} onChange={e => setDefForm({ ...defForm, description: e.target.value })} className="w-full h-24 p-4 rounded-xl border border-slate-200 font-bold focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Breve descripción del KPI..." />
                                        </div>

                                        <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label className="uppercase font-black text-slate-400 ml-1 tracking-widest">Fuente de Datos</Label>
                                                <Input placeholder="Ej. Google Ads" value={defForm.data_source} onChange={e => setDefForm({ ...defForm, data_source: e.target.value.toUpperCase() })} className="h-12 rounded-xl font-bold uppercase border-slate-200" />
                                            </div>
                                            <div className="flex items-center gap-4 h-full pt-6">
                                                <input type="checkbox" id="is_automated" checked={defForm.is_automated} onChange={e => setDefForm({ ...defForm, is_automated: e.target.checked })} className="w-6 h-6 rounded-lg text-blue-600 focus:ring-blue-500 border-slate-200" />
                                                <Label htmlFor="is_automated" className="font-black text-slate-600 uppercase tracking-widest cursor-pointer">Cálculo Automático</Label>
                                            </div>
                                        </div>

                                        {defForm.is_automated && (
                                            <div className="space-y-2 bg-blue-50/50 p-6 rounded-2xl border border-blue-100">
                                                <Label className="uppercase font-black text-blue-600 ml-1 tracking-widest flex items-center gap-2"><Cpu size={14} /> Lógica de Cálculo / Script</Label>
                                                <textarea value={defForm.calculation_logic} onChange={e => setDefForm({ ...defForm, calculation_logic: e.target.value })} className="w-full h-32 p-4 rounded-xl border border-blue-100 font-mono text-blue-800 bg-white focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ingresa la fórmula o descripción del script..." />
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-6 text-xs">
                                        <div className="space-y-2">
                                            <Label className="uppercase font-black text-slate-400 ml-1 tracking-widest">Nombre de Categoría</Label>
                                            <Input placeholder="Ej. PERFORMANCE" value={catForm.name} onChange={e => setCatForm({ ...catForm, name: e.target.value.toUpperCase() })} className="h-12 rounded-xl font-bold uppercase border-slate-200" />
                                        </div>
                                        <div className="grid grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <Label className="uppercase font-black text-slate-400 ml-1 tracking-widest">Color Representativo</Label>
                                                <div className="flex gap-4">
                                                    <input type="color" value={catForm.color} onChange={e => setCatForm({ ...catForm, color: e.target.value })} className="w-12 h-12 rounded-xl border-0 cursor-pointer p-0 overflow-hidden" />
                                                    <Input value={catForm.color} onChange={e => setCatForm({ ...catForm, color: e.target.value })} className="h-12 rounded-xl font-mono border-slate-200" />
                                                </div>
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="uppercase font-black text-slate-400 ml-1 tracking-widest">Prioridad (Orden)</Label>
                                                <Input type="number" value={catForm.priority} onChange={e => setCatForm({ ...catForm, priority: parseInt(e.target.value) || 0 })} className="h-12 rounded-xl font-bold border-slate-200" />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="p-8 border-t border-slate-50 bg-slate-50/30">
                                <Button onClick={activeTab === 'definitions' ? handleSaveDefinition : handleSaveCategory} className="w-full h-14 bg-slate-900 hover:bg-slate-800 text-white rounded-[1.5rem] font-black text-sm uppercase tracking-[0.2em] shadow-2xl shadow-slate-200">
                                    <Save className="mr-3 w-5 h-5" /> {editingId ? 'Actualizar Registro' : 'Guardar Nuevo Registro'}
                                </Button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <style jsx global>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #cbd5e1;
                    border-radius: 10px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: #94a3b8;
                }
            `}</style>
        </DashboardLayout>
    )
}
