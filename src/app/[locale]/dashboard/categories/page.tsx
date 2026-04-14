'use client'

import React, { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { DataTable } from '@/components/DataTable'
import { toast } from 'react-hot-toast'
import { Plus, Loader2, Edit, Trash, Settings2, ShieldCheck, UserCheck, AlertTriangle, Info, Clock, CheckCircle2, X } from 'lucide-react'
import Select from 'react-select'
import CreatableSelect from 'react-select/creatable'
import DashboardLayout from '@/components/DashboardLayout'
import { useTranslations } from 'next-intl'
import { motion, AnimatePresence } from 'framer-motion'

interface Categoria {
  id: number
  category: string
  subcategory: string
  agent_ids?: string[]
  component_ids?: string[]
  all_priorities?: { id: number; name: string; color: string; active: boolean }[]
}

interface Agente {
  id: string
  name: string
  email: string
  role?: string
  user_type?: string
}

interface Prioridad {
  id: number
  name: string
  color: string
}

interface Componente {
  id: string
  name: string
  category: string
  subcategory: string
}

export default function CategoriesAdminPage() {
  const t = useTranslations('categoriesPage')
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [agentes, setAgentes] = useState<Agente[]>([])
  const [prioridades, setPrioridades] = useState<Prioridad[]>([])
  const [componentes, setComponentes] = useState<Componente[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [modalVisible, setModalVisible] = useState(false)
  const [editando, setEditando] = useState<Categoria | null>(null)

  const [form, setForm] = useState({
    category: '',
    subcategory: '',
    agent_ids: [] as string[],
    component_ids: [] as string[],
    active_priorities: [] as number[],
  })

  const customSelectStyles = {
    control: (base: any, state: any) => ({
      ...base,
      backgroundColor: 'rgba(255, 255, 255, 0.8)',
      borderColor: state.isFocused ? '#0ea5e9' : '#e2e8f0',
      boxShadow: state.isFocused ? '0 0 0 4px rgba(14, 165, 233, 0.1)' : 'none',
      borderRadius: '0.5rem',
      cursor: 'pointer',
      '&:hover': { borderColor: '#0ea5e9' },
      transition: 'all 0.2s ease',
    }),
    valueContainer: (base: any) => ({
      ...base,
      padding: '0.2rem 0.75rem',
    }),
    multiValue: (base: any) => ({
      ...base,
      backgroundColor: '#f0f9ff',
      borderRadius: '0.375rem',
      color: '#0369a1',
    }),
    multiValueLabel: (base: any) => ({
      ...base,
      color: '#0369a1',
      fontWeight: '500',
    }),
    menuPortal: (base: any) => ({
      ...base,
      zIndex: 10001,
    }),
  }

  const onMenuOpen = () => {
    ; (document.body as any).dataset.rsOpen = '1'
  }
  const onMenuClose = () => {
    if ((document.body as any).dataset?.rsOpen) {
      delete (document.body as any).dataset.rsOpen
    }
  }

  useEffect(() => {
    cargarDatos()
  }, [])

  const cargarDatos = async () => {
    setLoading(true)
    try {
      const [catsRes, agentsRes] = await Promise.all([
        fetch('/api/categories').then((r) => r.json()),
        fetch('/api/admin/users?role=agente').then((r) => r.json()),
      ])

      if (catsRes.success) {
        setCategorias(catsRes.data || [])
        setPrioridades(catsRes.priorities || [])
        setComponentes(catsRes.components || [])
      } else toast.error(t('messages.loadCategoriesError'))

      const agentesFiltrados = (agentsRes.users || []).filter(
        (u: Agente) =>
          ['agente', 'administrador'].includes(u.user_type || '') ||
          ['agente', 'administrador', 'admin'].includes(u.role || '')
      )
      setAgentes(agentesFiltrados)
    } catch {
      toast.error(t('messages.loadError'))
    } finally {
      setLoading(false)
    }
  }

  const abrirModal = (cat?: Categoria) => {
    if (cat) {
      setEditando(cat)
      setForm({
        category: cat.category,
        subcategory: cat.subcategory,
        agent_ids: cat.agent_ids || [],
        component_ids: cat.component_ids || [],
        active_priorities: cat.all_priorities?.filter((p) => p.active).map((p) => p.id) || [],
      })
    } else {
      setEditando(null)
      setForm({ category: '', subcategory: '', agent_ids: [], component_ids: [], active_priorities: [] })
    }
    setModalVisible(true)
  }

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const url = editando ? `/api/categories/${editando.id}` : '/api/categories'
      const method = editando ? 'PUT' : 'POST'

      // Include ID for PUT in the body if needed by the general route
      const payload = editando ? { ...form, id: editando.id } : form

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      })

      if (!res.ok) throw new Error()

      toast.success(editando ? t('messages.updateSuccess') : t('messages.createSuccess'))
      setModalVisible(false)
      cargarDatos()
    } catch {
      toast.error(t('messages.saveError'))
    } finally {
      setSaving(false)
    }
  }

  const eliminarCategoria = async (id: number) => {
    if (!confirm(t('messages.deleteConfirm'))) return
    try {
      const res = await fetch(`/api/categories/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      if (!res.ok) throw new Error()
      toast.success(t('messages.deleteSuccess'))
      cargarDatos()
    } catch {
      toast.error(t('messages.deleteError'))
    }
  }

  const getPriorityBadgeStyle = (name: string, color: string) => {
    const isCritical = name.toUpperCase() === 'CRÍTICA'
    const isHigh = name.toUpperCase() === 'ALTA'
    const isMedium = name.toUpperCase() === 'MEDIA'

    return {
      background: isCritical ? '#fee2e2' : isHigh ? '#ffedd5' : isMedium ? '#fef9c3' : '#dbeafe',
      color: isCritical ? '#991b1b' : isHigh ? '#9a3412' : isMedium ? '#854d0e' : '#1e40af',
      border: isCritical ? '1px solid #fecaca' : isHigh ? '1px solid #fed7aa' : isMedium ? '1px solid #fef08a' : '1px solid #bfdbfe',
    }
  }

  const columnas = [
    {
      accessorKey: 'category',
      header: t('table.category'),
      cell: ({ row }: any) => (
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-sky-50 flex items-center justify-center text-sky-600 shadow-sm border border-sky-100">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <span className="font-semibold text-gray-900">{row.original.category}</span>
        </div>
      )
    },
    {
      accessorKey: 'subcategory',
      header: t('table.subcategory'),
      cell: ({ row }: any) => (
        <span className="text-gray-600 font-medium">{row.original.subcategory}</span>
      )
    },
    {
      accessorKey: 'prioridades',
      header: t('table.activePriorities'),
      cell: ({ row }: any) => {
        const activas = row.original.all_priorities?.filter((p: any) => p.active) || []
        return activas.length ? (
          <div className="flex flex-wrap gap-1.5">
            {activas.map((p: any) => {
              const styles = getPriorityBadgeStyle(p.name, p.color)
              return (
                <span
                  key={p.id}
                  className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all hover:scale-105"
                  style={styles}
                >
                  <Clock className="w-3 h-3 opacity-70" />
                  {p.name}
                </span>
              )
            })}
          </div>
        ) : (
          <span className="text-gray-400 italic text-sm">{t('table.noPriorities')}</span>
        )
      },
    },
    {
      accessorKey: 'componentes',
      header: 'Componentes Vinculados',
      cell: ({ row }: any) => {
        const count = row.original.component_ids?.length || 0
        return count > 0 ? (
          <div className="flex items-center gap-1.5">
            <div className="px-2 py-1 bg-amber-50 border border-amber-100 rounded-md text-[11px] font-bold text-amber-700">
              {count} COMPONENTES
            </div>
            <Info className="w-3.5 h-3.5 text-gray-400 cursor-help" />
          </div>
        ) : (
          <span className="text-gray-400 italic text-xs">Sin componentes</span>
        )
      }
    },
    {
      accessorKey: 'agentes',
      header: t('table.responsibleAgents'),
      cell: ({ row }: any) => {
        const ids = row.original.agent_ids || []
        const counts = ids.length
        return counts > 0 ? (
          <div className="flex items-center gap-2">
            <div className="flex -space-x-2">
              {ids.slice(0, 3).map((_id: string, i: number) => (
                <div key={i} className="w-7 h-7 rounded-full bg-sky-100 border-2 border-white flex items-center justify-center text-sky-700 text-[10px] font-bold">
                  <UserCheck className="w-3.5 h-3.5" />
                </div>
              ))}
              {counts > 3 && (
                <div className="w-7 h-7 rounded-full bg-gray-100 border-2 border-white flex items-center justify-center text-gray-600 text-[10px] font-bold">
                  +{counts - 3}
                </div>
              )}
            </div>
            <span className="text-gray-500 text-sm">{counts} {counts === 1 ? 'agente' : 'agentes'}</span>
          </div>
        ) : (
          <span className="text-gray-400 italic text-sm">{t('table.notAssigned')}</span>
        )
      },
    },
    {
      accessorKey: 'acciones',
      header: t('table.actions'),
      cell: ({ row }: any) => (
        <div className="flex gap-1 justify-end">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => abrirModal(row.original)}
            className="h-8 w-8 text-sky-500 hover:text-sky-700 hover:bg-sky-50 rounded-lg transition-colors"
          >
            <Edit className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => eliminarCategoria(row.original.id)}
            className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
          >
            <Trash className="w-4 h-4" />
          </Button>
        </div>
      ),
    },
  ]

  if (loading)
    return (
      <DashboardLayout>
        <div className="flex flex-col justify-center items-center h-[60vh] text-gray-500 gap-4">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
          >
            <Loader2 className="w-10 h-10 text-sky-500" />
          </motion.div>
          <span className="animate-pulse font-medium">{t('loading')}</span>
        </div>
      </DashboardLayout>
    )

  return (
    <DashboardLayout>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6 bg-[#f8fafc]/50 backdrop-blur-sm min-h-[calc(100vh-120px)] p-6 rounded-3xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
      >
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-sky-500 rounded-xl shadow-lg shadow-sky-500/20 text-white">
                <Settings2 className="w-6 h-6" />
              </div>
              <h1 className="text-3xl font-extrabold text-[#1a2b3b] tracking-tight">{t('title')}</h1>
            </div>
            <p className="text-gray-500 font-medium pl-11">
              {t('subtitle')}
            </p>
          </div>
          <Button
            onClick={() => abrirModal()}
            className="bg-sky-500 hover:bg-sky-600 text-white font-bold px-6 h-11 rounded-xl shadow-lg shadow-sky-500/20 active:scale-95 transition-all flex items-center gap-2"
          >
            <Plus className="w-5 h-5" /> {t('createButton')}
          </Button>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="md:col-span-3 overflow-hidden bg-white/80 backdrop-blur-md border-white/50 shadow-xl rounded-2xl">
            <CardHeader className="border-b border-gray-100 bg-white/50 px-6 py-4">
              <CardTitle className="text-gray-800 text-lg font-bold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-sky-500" />
                {t('cardTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <DataTable
                columns={columnas as any}
                data={categorias}
                searchPlaceholder={t('searchPlaceholder')}
                className="rounded-none border-none"
              />
            </CardContent>
          </Card>
        </section>
      </motion.div>

      <AnimatePresence>
        {modalVisible && (
          <div className="fixed inset-0 flex items-center justify-center bg-slate-900/40 backdrop-blur-md z-[10000] p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="w-full max-w-[650px]"
            >
              <Card className="overflow-hidden bg-white border-0 shadow-[0_20px_50px_rgba(0,0,0,0.15)] rounded-2xl">
                <div className="bg-sky-500 px-6 py-5 flex items-center justify-between text-white">
                  <div>
                    <h2 className="text-xl font-bold">
                      {editando ? t('modal.editTitle') : t('modal.createTitle')}
                    </h2>
                    <p className="text-sky-100 text-sm mt-0.5">Relacione componentes para habilitar tickets</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setModalVisible(false)}
                    className="text-white hover:bg-sky-400 rounded-lg h-9 w-9"
                  >
                    <X className="w-5 h-5" />
                  </Button>
                </div>

                <form onSubmit={handleGuardar} className="p-6 space-y-6 bg-white overflow-y-auto max-h-[80vh]">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                        <Settings2 className="w-4 h-4 text-sky-500" />
                        {t('modal.category')}
                      </Label>
                      <CreatableSelect
                        classNamePrefix="react-select"
                        menuPortalTarget={document.body}
                        styles={customSelectStyles}
                        placeholder={t('modal.categoryPlaceholder')}
                        options={[...new Set(categorias.map((c) => c.category))].map((cat) => ({
                          label: cat,
                          value: cat,
                        }))}
                        value={form.category ? { label: form.category, value: form.category } : null}
                        onChange={(v) => setForm({ ...form, category: v?.value || '', subcategory: '' })}
                        onCreateOption={(v) => setForm({ ...form, category: v, subcategory: '' })}
                        onMenuOpen={onMenuOpen}
                        onMenuClose={onMenuClose}
                        isClearable
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-sky-500" />
                        {t('modal.subcategory')}
                      </Label>
                      <CreatableSelect
                        classNamePrefix="react-select"
                        menuPortalTarget={document.body}
                        styles={customSelectStyles}
                        placeholder={t('modal.subcategoryPlaceholder')}
                        isDisabled={!form.category}
                        options={categorias
                          .filter((c) => c.category === form.category)
                          .map((c) => ({ label: c.subcategory, value: c.subcategory }))}
                        value={form.subcategory ? { label: form.subcategory, value: form.subcategory } : null}
                        onChange={(v) => setForm({ ...form, subcategory: v?.value || '' })}
                        onCreateOption={(v) => setForm({ ...form, subcategory: v })}
                        onMenuOpen={onMenuOpen}
                        onMenuClose={onMenuClose}
                        isClearable
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                      <Plus className="w-4 h-4 text-amber-500" />
                      Componentes de Servicio Relacionados
                    </Label>
                    <Select
                      classNamePrefix="react-select"
                      menuPortalTarget={document.body}
                      isMulti
                      styles={customSelectStyles}
                      options={componentes.map((c) => ({ value: c.id, label: `${c.name} (${c.category})` }))}
                      value={componentes
                        .filter((c) => form.component_ids.includes(c.id))
                        .map((c) => ({ value: c.id, label: `${c.name} (${c.category})` }))}
                      onChange={(v) => setForm({ ...form, component_ids: v ? v.map((x) => x.value) : [] })}
                      onMenuOpen={onMenuOpen}
                      onMenuClose={onMenuClose}
                      placeholder="Seleccione los componentes que activan esta categoría..."
                    />
                    <p className="text-[11px] text-gray-500 pl-1 italic">
                      <Info className="w-3 h-3 inline mr-1" />
                      Si un cliente tiene contratado cualquiera de estos componentes, podrá usar esta categoría.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-500" />
                        {t('modal.activePriorities')}
                      </Label>
                      <Select
                        classNamePrefix="react-select"
                        menuPortalTarget={document.body}
                        isMulti
                        styles={customSelectStyles}
                        options={prioridades.map((p) => ({ value: p.id, label: p.name }))}
                        value={prioridades
                          .filter((p) => form.active_priorities.includes(p.id))
                          .map((p) => ({ value: p.id, label: p.name }))}
                        onChange={(v) => setForm({ ...form, active_priorities: v ? v.map((x) => x.value) : [] })}
                        onMenuOpen={onMenuOpen}
                        onMenuClose={onMenuClose}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-sky-500" />
                        {t('modal.responsibleAgents')}
                      </Label>
                      <Select
                        classNamePrefix="react-select"
                        menuPortalTarget={document.body}
                        isMulti
                        styles={customSelectStyles}
                        options={agentes.map((a) => ({ value: a.id, label: a.name }))}
                        value={agentes
                          .filter((a) => form.agent_ids.includes(a.id))
                          .map((a) => ({ value: a.id, label: a.name }))}
                        onChange={(v) => setForm({ ...form, agent_ids: v ? v.map((x) => x.value) : [] })}
                        onMenuOpen={onMenuOpen}
                        onMenuClose={onMenuClose}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setModalVisible(false)}
                      className="px-6 rounded-xl border-gray-200 text-gray-600 hover:bg-gray-50 font-bold"
                    >
                      {t('modal.cancel')}
                    </Button>
                    <Button
                      type="submit"
                      disabled={saving || !form.category || !form.subcategory}
                      className="px-8 rounded-xl bg-sky-500 hover:bg-sky-600 text-white font-bold shadow-lg shadow-sky-500/20 active:scale-95 transition-all"
                    >
                      {saving ? <Loader2 className="animate-spin w-4 h-4 mr-2" /> : null}
                      {t('modal.save')}
                    </Button>
                  </div>
                </form>
              </Card>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  )
}
