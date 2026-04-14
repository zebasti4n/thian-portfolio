'use client'

import React, { useState, useEffect } from 'react'
import DashboardLayout from '@/components/DashboardLayout'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
    MessageSquare, Plus, Edit3, Save, XCircle, Trash2,
    Loader2, Phone, Mail, Eye, EyeOff, CheckCircle
} from 'lucide-react'
import { toast } from 'react-hot-toast'
import { motion, AnimatePresence } from 'framer-motion'

interface SystemMessage {
    id: string
    key: string
    title: string
    message: string
    contact_whatsapp: string | null
    contact_email: string | null
    show_whatsapp: boolean
    show_email: boolean
    is_active: boolean
    created_at: string
    updated_at: string
}

export default function SystemMessagesPage() {
    const [messages, setMessages] = useState<SystemMessage[]>([])
    const [loading, setLoading] = useState(true)
    const [editingId, setEditingId] = useState<string | null>(null)
    const [showNewForm, setShowNewForm] = useState(false)

    const [formData, setFormData] = useState({
        id: '',
        key: '',
        title: '',
        message: '',
        contact_whatsapp: '',
        contact_email: '',
        show_whatsapp: true,
        show_email: false,
        is_active: true
    })

    useEffect(() => {
        loadMessages()
    }, [])

    const loadMessages = async () => {
        try {
            setLoading(true)
            const res = await fetch('/api/admin/system-messages')
            const data = await res.json()

            if (res.ok) {
                setMessages(data.messages || [])
            } else {
                toast.error(data.error || 'Error al cargar mensajes')
            }
        } catch (err) {
            toast.error('Error de conexión')
        } finally {
            setLoading(false)
        }
    }

    const handleEdit = (msg: SystemMessage) => {
        setFormData({
            id: msg.id,
            key: msg.key,
            title: msg.title,
            message: msg.message,
            contact_whatsapp: msg.contact_whatsapp || '',
            contact_email: msg.contact_email || '',
            show_whatsapp: msg.show_whatsapp,
            show_email: msg.show_email,
            is_active: msg.is_active
        })
        setEditingId(msg.id)
        setShowNewForm(false)
    }

    const handleSave = async () => {
        try {
            if (!formData.key || !formData.title || !formData.message) {
                toast.error('Por favor completa todos los campos requeridos')
                return
            }

            const isNew = !formData.id
            const endpoint = '/api/admin/system-messages'
            const method = isNew ? 'POST' : 'PUT'

            const res = await fetch(endpoint, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            })

            const data = await res.json()

            if (res.ok) {
                toast.success(isNew ? 'Mensaje creado exitosamente' : 'Mensaje actualizado exitosamente')
                loadMessages()
                handleCancel()
            } else {
                toast.error(data.error || 'Error al guardar mensaje')
            }
        } catch (err) {
            toast.error('Error de conexión')
        }
    }

    const handleDelete = async (id: string) => {
        if (!window.confirm('¿Estás seguro de eliminar este mensaje?')) return

        try {
            const res = await fetch(`/api/admin/system-messages?id=${id}`, {
                method: 'DELETE'
            })

            if (res.ok) {
                toast.success('Mensaje eliminado exitosamente')
                loadMessages()
            } else {
                const data = await res.json()
                toast.error(data.error || 'Error al eliminar mensaje')
            }
        } catch (err) {
            toast.error('Error de conexión')
        }
    }

    const handleCancel = () => {
        setFormData({
            id: '',
            key: '',
            title: '',
            message: '',
            contact_whatsapp: '',
            contact_email: '',
            show_whatsapp: true,
            show_email: false,
            is_active: true
        })
        setEditingId(null)
        setShowNewForm(false)
    }

    const handleNew = () => {
        handleCancel()
        setShowNewForm(true)
    }

    if (loading) {
        return (
            <DashboardLayout>
                <div className="flex justify-center items-center h-[60vh]">
                    <Loader2 className="w-12 h-12 animate-spin text-blue-600" />
                </div>
            </DashboardLayout>
        )
    }

    return (
        <DashboardLayout>
            <div className="min-h-screen bg-slate-50 p-6 space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                    <div className="flex items-center gap-3">
                        <div className="p-3 rounded-2xl bg-gradient-to-br from-purple-500 to-indigo-600 text-white shadow-lg">
                            <MessageSquare className="w-6 h-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-black text-slate-800">Mensajes del Sistema</h1>
                            <p className="text-sm text-slate-500 font-medium">Administra las ventanas emergentes y mensajes de contacto</p>
                        </div>
                    </div>
                    <Button
                        onClick={handleNew}
                        className="bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold shadow-lg"
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        Nuevo Mensaje
                    </Button>
                </div>

                {/* Formulario de Edición/Creación */}
                <AnimatePresence>
                    {(showNewForm || editingId) && (
                        <motion.div
                            initial={{ opacity: 0, y: -20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                        >
                            <Card className="rounded-[2rem] border-purple-100 shadow-xl">
                                <CardHeader className="p-6 bg-purple-50/50 border-b border-purple-100">
                                    <CardTitle className="text-lg font-black text-purple-900 flex items-center gap-2">
                                        <Edit3 className="w-5 h-5" />
                                        {editingId ? 'Editar Mensaje' : 'Nuevo Mensaje'}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-6 space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                                                Clave Única *
                                            </Label>
                                            <Input
                                                value={formData.key}
                                                onChange={(e) => setFormData({ ...formData, key: e.target.value })}
                                                placeholder="ej: client_deactivation"
                                                disabled={!!editingId}
                                                className="rounded-xl h-11"
                                            />
                                            <p className="text-xs text-slate-400">Identificador interno (no se puede cambiar después)</p>
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                                                Título *
                                            </Label>
                                            <Input
                                                value={formData.title}
                                                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                                placeholder="ej: Contacta al Área Administrativa"
                                                className="rounded-xl h-11"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                                            Mensaje *
                                        </Label>
                                        <Textarea
                                            value={formData.message}
                                            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                            placeholder="Escribe el mensaje que se mostrará al usuario..."
                                            rows={4}
                                            className="rounded-xl resize-none"
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <div className="flex items-center gap-2">
                                                <Phone className="w-4 h-4 text-green-600" />
                                                <Label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                                                    WhatsApp
                                                </Label>
                                            </div>
                                            <Input
                                                value={formData.contact_whatsapp}
                                                onChange={(e) => setFormData({ ...formData, contact_whatsapp: e.target.value })}
                                                placeholder="+57 300 1234567"
                                                className="rounded-xl h-11"
                                            />
                                            <label className="flex items-center gap-2 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.show_whatsapp}
                                                    onChange={(e) => setFormData({ ...formData, show_whatsapp: e.target.checked })}
                                                    className="w-4 h-4 rounded border-slate-300"
                                                />
                                                <span className="text-xs text-slate-600 font-medium">Mostrar WhatsApp</span>
                                            </label>
                                        </div>

                                        <div className="space-y-2">
                                            <div className="flex items-center gap-2">
                                                <Mail className="w-4 h-4 text-blue-600" />
                                                <Label className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                                                    Email
                                                </Label>
                                            </div>
                                            <Input
                                                value={formData.contact_email}
                                                onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                                                placeholder="admin@empresa.com"
                                                type="email"
                                                className="rounded-xl h-11"
                                            />
                                            <label className="flex items-center gap-2 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={formData.show_email}
                                                    onChange={(e) => setFormData({ ...formData, show_email: e.target.checked })}
                                                    className="w-4 h-4 rounded border-slate-300"
                                                />
                                                <span className="text-xs text-slate-600 font-medium">Mostrar Email</span>
                                            </label>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 pt-2">
                                        <input
                                            type="checkbox"
                                            checked={formData.is_active}
                                            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                                            className="w-5 h-5 rounded border-slate-300"
                                        />
                                        <Label className="text-sm font-bold text-slate-700">
                                            Mensaje activo
                                        </Label>
                                    </div>

                                    <div className="flex gap-3 pt-4">
                                        <Button
                                            onClick={handleSave}
                                            className="flex-1 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-bold h-11"
                                        >
                                            <Save className="w-4 h-4 mr-2" />
                                            Guardar
                                        </Button>
                                        <Button
                                            onClick={handleCancel}
                                            variant="outline"
                                            className="flex-1 rounded-xl font-bold h-11"
                                        >
                                            <XCircle className="w-4 h-4 mr-2" />
                                            Cancelar
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Lista de Mensajes */}
                <div className="grid grid-cols-1 gap-4">
                    {messages.map((msg) => (
                        <motion.div
                            key={msg.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            whileHover={{ y: -2 }}
                        >
                            <Card className="rounded-2xl border-slate-200 shadow-md hover:shadow-xl transition-all duration-300">
                                <CardContent className="p-6">
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="flex-1 space-y-3">
                                            <div className="flex items-center gap-3">
                                                <h3 className="text-xl font-black text-slate-800">{msg.title}</h3>
                                                <span className="px-2 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-600">
                                                    {msg.key}
                                                </span>
                                                {msg.is_active ? (
                                                    <span className="px-2 py-1 rounded-lg text-xs font-bold bg-green-100 text-green-700 flex items-center gap-1">
                                                        <CheckCircle className="w-3 h-3" />
                                                        Activo
                                                    </span>
                                                ) : (
                                                    <span className="px-2 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-500 flex items-center gap-1">
                                                        <EyeOff className="w-3 h-3" />
                                                        Inactivo
                                                    </span>
                                                )}
                                            </div>

                                            <p className="text-sm text-slate-600 leading-relaxed">{msg.message}</p>

                                            <div className="flex flex-wrap gap-3">
                                                {msg.show_whatsapp && msg.contact_whatsapp && (
                                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 rounded-lg border border-green-200">
                                                        <Phone className="w-4 h-4 text-green-600" />
                                                        <span className="text-xs font-bold text-green-700">{msg.contact_whatsapp}</span>
                                                    </div>
                                                )}
                                                {msg.show_email && msg.contact_email && (
                                                    <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 rounded-lg border border-blue-200">
                                                        <Mail className="w-4 h-4 text-blue-600" />
                                                        <span className="text-xs font-bold text-blue-700">{msg.contact_email}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex flex-col gap-2">
                                            <Button
                                                onClick={() => handleEdit(msg)}
                                                size="sm"
                                                variant="ghost"
                                                className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-xl"
                                            >
                                                <Edit3 className="w-4 h-4" />
                                            </Button>
                                            <Button
                                                onClick={() => handleDelete(msg.id)}
                                                size="sm"
                                                variant="ghost"
                                                className="text-red-600 hover:text-red-700 hover:bg-red-50 rounded-xl"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </motion.div>
                    ))}

                    {messages.length === 0 && (
                        <Card className="rounded-2xl border-slate-200 p-12 text-center">
                            <MessageSquare className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                            <h3 className="text-xl font-bold text-slate-400 mb-2">No hay mensajes configurados</h3>
                            <p className="text-sm text-slate-400">Crea tu primer mensaje haciendo clic en "Nuevo Mensaje"</p>
                        </Card>
                    )}
                </div>
            </div>
        </DashboardLayout>
    )
}
