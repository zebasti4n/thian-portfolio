'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  Plug, CheckCircle2, Plus, Trash2, Loader2, X, Eye,
  Filter, ChevronLeft, ChevronRight
} from 'lucide-react'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'

interface SalesChannelsProps { clientId: string; isAdmin: boolean }

interface ChannelCard {
  key: 'whatsapp' | 'messenger' | 'instagram'
  name: string
  description: string
  icon: string
  color: string
  isConnected: boolean
}

interface Template {
  id: string
  name: string
  channel: string
  category: string
  status: 'draft' | 'pending' | 'approved' | 'rejected'
  updated_at: string
}

interface TemplateForm {
  name: string
  language: string
  header_text: string
  body_text: string
  footer_text: string
  buttons: string[]
}

const DEFAULT_FORM: TemplateForm = { name: '', language: 'español', header_text: '', body_text: '', footer_text: '', buttons: [] }

const STATUS_BADGE: Record<string, string> = {
  draft:    'bg-gray-100 text-gray-600',
  pending:  'bg-yellow-100 text-yellow-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
}
const STATUS_LABEL: Record<string, string> = {
  draft: 'Borrador', pending: 'Pendiente', approved: 'Aprobada', rejected: 'Rechazada'
}

function TemplateModal({ onClose, onSave, clientId }: { onClose: () => void; onSave: (t: Template) => void; clientId: string }) {
  const [form, setForm] = useState<TemplateForm>(DEFAULT_FORM)
  const [saving, setSaving] = useState(false)

  const set = (field: keyof TemplateForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(p => ({ ...p, [field]: e.target.value }))

  const addButton = () => setForm(p => ({ ...p, buttons: [...p.buttons, ''] }))
  const setButton = (i: number, val: string) => setForm(p => ({ ...p, buttons: p.buttons.map((b, j) => j === i ? val : b) }))
  const removeButton = (i: number) => setForm(p => ({ ...p, buttons: p.buttons.filter((_, j) => j !== i) }))

  const handleSave = async () => {
    if (!form.name.trim() || !form.body_text.trim()) {
      toast.error('Nombre y cuerpo son obligatorios')
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/sales/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: clientId, channel: 'whatsapp', ...form, buttons: form.buttons.map(t => ({ type: 'QUICK_REPLY', text: t })) }),
      })
      const data = await res.json()
      onSave(data.template || { id: Date.now().toString(), name: form.name, channel: 'whatsapp', category: 'marketing', status: 'draft', updated_at: new Date().toISOString() })
      toast.success('Plantilla creada')
      onClose()
    } catch { toast.error('Error al crear plantilla') }
    finally { setSaving(false) }
  }

  // Preview builder
  const preview = [
    form.header_text && `*${form.header_text}*`,
    form.body_text || '',
    form.footer_text && `_${form.footer_text}_`,
  ].filter(Boolean).join('\n\n')

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <p className="font-bold text-gray-800">Nueva plantilla de Whatsapp</p>
            <p className="text-xs text-gray-500">Crea una plantilla de Whatsapp para enviar mensajes a tus leads.</p>
            <p className="text-xs text-gray-400">Esta plantilla se subirá automáticamente al servidor de WhatsApp Business API y deberá ser aprobada por Meta antes de ser utilizada.</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex gap-0 max-h-[70vh] overflow-y-auto">
          {/* Form */}
          <div className="flex-1 p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Nombre</label>
                <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" placeholder="Nombre de la plantilla" value={form.name} onChange={set('name')} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Idioma</label>
                <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" value={form.language} onChange={set('language')}>
                  <option>Español</option><option>English</option><option>Português</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Cabecera</label>
              <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" placeholder="Añade un texto corto como cabecera del mensaje" value={form.header_text} onChange={set('header_text')} />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Cuerpo</label>
              <textarea className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none" rows={4} placeholder="Cuerpo del mensaje" value={form.body_text} onChange={set('body_text')} />
              <p className="text-xs text-sky-600 mt-1 bg-sky-50 border border-sky-100 rounded px-2 py-1">
                Usa placeholders como {'{{1}}'}, {'{{2}}'}, etc. en el cuerpo del mensaje para añadir valores personalizados al enviar el mensaje.
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Pie</label>
              <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" placeholder="Escribe un texto corto" value={form.footer_text} onChange={set('footer_text')} />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Botones</label>
              <p className="text-xs text-gray-400 mb-2">Puedes añadir hasta 10 botones de respuesta rápida para que el usuario pueda responder el mensaje o realizar una acción.</p>
              <div className="space-y-2">
                {form.buttons.map((btn, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                      placeholder={`Botón ${i + 1}`}
                      value={btn}
                      onChange={e => setButton(i, e.target.value)}
                    />
                    <button onClick={() => removeButton(i)} className="text-red-400 hover:text-red-600"><X className="w-4 h-4" /></button>
                  </div>
                ))}
                {form.buttons.length < 10 && (
                  <button onClick={addButton} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-sky-600 border border-dashed border-gray-300 rounded-lg px-3 py-2 w-full hover:border-sky-400 transition">
                    <Plus className="w-4 h-4" /> Añadir botón
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Preview */}
          <div className="w-56 bg-gray-50 border-l border-gray-100 p-4 flex-shrink-0">
            <p className="text-xs font-semibold text-gray-500 mb-3">Vista previa del mensaje</p>
            <div className="bg-[#dcf8c6] rounded-2xl rounded-tr-sm p-3 shadow-sm text-sm text-gray-800 whitespace-pre-wrap min-h-[80px] font-sans leading-relaxed">
              {preview || <span className="text-gray-400 text-xs">El preview aparecerá aquí...</span>}
            </div>
            {form.buttons.length > 0 && (
              <div className="mt-2 space-y-1">
                {form.buttons.map((btn, i) => btn && (
                  <div key={i} className="bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-xs text-center text-sky-600 font-medium">{btn}</div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end px-6 py-4 border-t border-gray-100">
          <button onClick={onClose} className="mr-3 text-sm text-gray-500 hover:text-gray-700">Cancelar</button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 bg-sky-600 text-white rounded-lg px-5 py-2 text-sm font-medium hover:bg-sky-700 disabled:opacity-60 transition"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Crear plantilla
          </button>
        </div>
      </div>
    </div>
  )
}

function ConnectModal({ channel, clientId, onClose, onSave }: { channel: string; clientId: string; onClose: () => void; onSave: () => void }) {
  const [token, setToken] = useState('')
  const [wabaId, setWabaId] = useState('')
  const [phoneId, setPhoneId] = useState('')
  const [pageId, setPageId] = useState('')
  const [loading, setLoading] = useState(false)

  const handleConnect = async () => {
    if (!token) return toast.error('Token es obligatorio')
    if (channel === 'whatsapp' && (!wabaId || !phoneId)) return toast.error('WABA ID y Phone ID son obligatorios')
    if (channel !== 'whatsapp' && !pageId) return toast.error('Page ID es obligatorio')

    setLoading(true)
    try {
      const payload = {
        client_id: clientId,
        channel,
        access_token: token,
        ...(channel === 'whatsapp' ? { waba_id: wabaId, phone_number_id: phoneId } : { page_id: pageId })
      }
      
      const res = await fetch('/api/sales/channels', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!res.ok) throw new Error('Error al guardar credenciales')
      
      toast.success('Canal conectado exitosamente')
      onSave()
      onClose()
    } catch (error: any) {
      toast.error(error.message || 'Error de conexión')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <p className="font-bold text-gray-800 capitalize">Conectar {channel}</p>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button>
        </div>
        <div className="p-6 space-y-4">
          {channel === 'whatsapp' ? (
            <>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">WABA ID</label>
                <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" value={wabaId} onChange={e => setWabaId(e.target.value)} placeholder="WhatsApp Business Account ID" /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Phone Number ID</label>
                <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" value={phoneId} onChange={e => setPhoneId(e.target.value)} placeholder="Phone Number ID de Meta" /></div>
            </>
          ) : (
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Page ID</label>
              <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" value={pageId} onChange={e => setPageId(e.target.value)} placeholder="ID de la página de Facebook/Instagram" /></div>
          )}
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Access Token</label>
            <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500" type="password" value={token} onChange={e => setToken(e.target.value)} placeholder="Token de acceso de Meta" /></div>
        </div>
        <div className="flex justify-end px-6 py-4 border-t border-gray-100 gap-3">
          <button onClick={onClose} disabled={loading} className="text-sm text-gray-500 hover:text-gray-700">Cancelar</button>
          <button 
            onClick={handleConnect} 
            disabled={loading} 
            className="flex items-center gap-2 bg-sky-600 text-white rounded-lg px-5 py-2 text-sm font-medium hover:bg-sky-700 disabled:opacity-60 transition"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Conectar
          </button>
        </div>
      </div>
    </div>
  )
}

export default function SalesChannels({ clientId }: SalesChannelsProps) {
  const [channels, setChannels] = useState<ChannelCard[]>([
    { key: 'whatsapp',  name: 'Whatsapp',  description: 'Conecta tu cuenta de WhatsApp Business API para enviar notificaciones y comunicarte con tus leads.', icon: '💬', color: '#25D366', isConnected: false },
    { key: 'messenger', name: 'Messenger', description: 'Conecta tu página de Facebook para recibir y responder mensajes de Messenger.', icon: '💬', color: '#0084FF', isConnected: false },
    { key: 'instagram', name: 'Instagram', description: 'Conecta tu cuenta de Instagram Business para gestionar DMs y comentarios con tus leads.', icon: '📷', color: '#E1306C', isConnected: false },
  ])
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [showTemplateModal, setShowTemplateModal] = useState(false)
  const [connectingChannel, setConnectingChannel] = useState<string | null>(null)
  const [filterChannel, setFilterChannel] = useState('')
  const [filterStatus, setFilterStatus] = useState('')

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [chRes, tmRes] = await Promise.all([
        fetch(`/api/sales/channels?client_id=${clientId}`),
        fetch(`/api/sales/templates?client_id=${clientId}`),
      ])
      const chData = await chRes.json()
      const tmData = await tmRes.json()
      if (chData.channels) {
        setChannels(prev => prev.map(c => {
          const found = chData.channels.find((r: any) => r.channel === c.key)
          return found ? { ...c, isConnected: found.is_connected } : c
        }))
      }
      if (tmData.templates) setTemplates(tmData.templates)
    } catch { /* use defaults */ }
    finally { setLoading(false) }
  }, [clientId])

  useEffect(() => { fetchData() }, [fetchData])

  const filteredTemplates = templates.filter(t =>
    (!filterChannel || t.channel === filterChannel) &&
    (!filterStatus || t.status === filterStatus)
  )

  return (
    <div className="space-y-8">
      {/* Channel Cards */}
      <div>
        <h2 className="text-lg font-semibold text-gray-800 mb-1">Canales de comunicación</h2>
        <p className="text-sm text-gray-500 mb-4">Gestiona los canales de comunicación disponibles en el sistema. Estos canales te ayudarán a automatizar tareas y mejorar la eficiencia en la gestión de leads.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {channels.map(ch => (
            <div key={ch.key} className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-xl flex-shrink-0" style={{ backgroundColor: ch.color + '20' }}>
                  {ch.icon}
                </div>
                <div>
                  <p className="font-semibold text-gray-800">{ch.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{ch.description}</p>
                </div>
              </div>
              {ch.isConnected ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-green-600 text-sm font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    Conectado
                  </div>
                  <button 
                    onClick={async () => {
                      if (!confirm(`¿Seguro que deseas desconectar ${ch.name}?`)) return;
                      try {
                        const res = await fetch(`/api/sales/channels?client_id=${clientId}&channel=${ch.key}`, { method: 'DELETE' });
                        if (res.ok) {
                          toast.success(`${ch.name} desconectado`);
                          fetchData();
                        } else throw new Error();
                      } catch {
                        toast.error('Error al desconectar');
                      }
                    }}
                    className="text-gray-400 hover:text-red-500 transition"
                    title="Desconectar"
                  >
                    <Plug className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConnectingChannel(ch.key)}
                  className="w-full bg-gray-100 hover:bg-sky-50 hover:text-sky-700 text-gray-600 rounded-lg py-2 text-sm font-medium transition border border-gray-200 hover:border-sky-300"
                >
                  Conectar
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Templates */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">Plantillas</h2>
            <p className="text-sm text-gray-500">Gestiona las plantillas de mensajes que se podrán enviar usando los canales de comunicación activos</p>
          </div>
          <button
            onClick={() => setShowTemplateModal(true)}
            className="flex items-center gap-2 bg-sky-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-sky-700 transition"
          >
            <Plus className="w-4 h-4" />
            Nueva plantilla
          </button>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <input
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 w-56"
            placeholder="Filtrar plantillas..."
          />
          <div className="flex items-center gap-1.5 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-600 cursor-pointer hover:bg-gray-50">
            <Filter className="w-3.5 h-3.5" />
            <select className="bg-transparent outline-none text-sm" value={filterChannel} onChange={e => setFilterChannel(e.target.value)}>
              <option value="">Canal</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="messenger">Messenger</option>
              <option value="instagram">Instagram</option>
            </select>
          </div>
          <div className="flex items-center gap-1.5 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-600 cursor-pointer hover:bg-gray-50">
            <Filter className="w-3.5 h-3.5" />
            <select className="bg-transparent outline-none text-sm" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="">Estado</option>
              <option value="draft">Borrador</option>
              <option value="pending">Pendiente</option>
              <option value="approved">Aprobada</option>
              <option value="rejected">Rechazada</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="w-10 px-4 py-3"><input type="checkbox" className="rounded" /></th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Nombre ↑</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Canal ↑</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Categoría ↑</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Estado ↑</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Última modificación ↑</th>
                <th className="w-10 px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-center py-10"><Loader2 className="w-5 h-5 animate-spin text-gray-300 mx-auto" /></td></tr>
              ) : filteredTemplates.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-10 text-gray-400 text-sm">Sin resultados.</td></tr>
              ) : filteredTemplates.map(t => (
                <tr key={t.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-4 py-3"><input type="checkbox" className="rounded" /></td>
                  <td className="px-4 py-3 font-medium text-gray-800">{t.name}</td>
                  <td className="px-4 py-3 text-gray-600 capitalize">{t.channel}</td>
                  <td className="px-4 py-3 text-gray-600 capitalize">{t.category}</td>
                  <td className="px-4 py-3">
                    <span className={cn('text-xs font-medium px-2 py-1 rounded-full', STATUS_BADGE[t.status])}>
                      {STATUS_LABEL[t.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 text-xs">{new Date(t.updated_at).toLocaleDateString('es-CO')}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => setTemplates(prev => prev.filter(x => x.id !== t.id))} className="text-gray-300 hover:text-red-400">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showTemplateModal && (
        <TemplateModal
          onClose={() => setShowTemplateModal(false)}
          onSave={t => setTemplates(prev => [t, ...prev])}
          clientId={clientId}
        />
      )}
      {connectingChannel && (
        <ConnectModal 
          channel={connectingChannel} 
          clientId={clientId} 
          onClose={() => setConnectingChannel(null)} 
          onSave={fetchData} 
        />
      )}
    </div>
  )
}
