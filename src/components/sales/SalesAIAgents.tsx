'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { Bot, HelpCircle, Settings, Save, Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'

interface SalesAIAgentsProps { clientId: string; isAdmin: boolean }

interface AIAgentConfig {
  business_name: string
  business_description: string
  services_products: string
  faq_text: string
  tone: string
  language: string
  additional_instructions: string
  scoring_enabled: boolean
  scoring_criteria: string
  scoring_threshold: number
  is_active: boolean
}

const DEFAULT_CONFIG: AIAgentConfig = {
  business_name: '',
  business_description: '',
  services_products: '',
  faq_text: '',
  tone: 'profesional, amable y cercano',
  language: 'español',
  additional_instructions: '',
  scoring_enabled: true,
  scoring_criteria: '',
  scoring_threshold: 70,
  is_active: true,
}

function Section({ title, subtitle, icon: Icon, children, defaultOpen = true }: {
  title: string; subtitle?: string; icon: React.ElementType; children: React.ReactNode; defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-5 hover:bg-gray-50 transition text-left"
      >
        <div className="flex items-center gap-3">
          <Icon className="w-5 h-5 text-gray-500" />
          <div>
            <p className="font-semibold text-gray-800">{title}</p>
            {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
          </div>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
      </button>
      {open && <div className="px-5 pb-5 space-y-4 border-t border-gray-100">{children}</div>}
    </div>
  )
}

function Field({ label, helper, children }: { label: string; helper?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-gray-700 mb-1.5">{label}</label>
      {children}
      {helper && <p className="text-xs text-gray-400 mt-1">{helper}</p>}
    </div>
  )
}

export default function SalesAIAgents({ clientId }: SalesAIAgentsProps) {
  const [config, setConfig] = useState<AIAgentConfig>(DEFAULT_CONFIG)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const fetch_config = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/sales/ai-agent?client_id=${clientId}`)
      const data = await res.json()
      if (data.agent) setConfig({ ...DEFAULT_CONFIG, ...data.agent })
    } catch { /* use default */ }
    finally { setLoading(false) }
  }, [clientId])

  useEffect(() => { fetch_config() }, [fetch_config])

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/sales/ai-agent', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: clientId, ...config }),
      })
      if (!res.ok) throw new Error()
      toast.success('Configuración guardada')
    } catch { toast.error('Error al guardar') }
    finally { setSaving(false) }
  }

  const set = (field: keyof AIAgentConfig) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setConfig(prev => ({ ...prev, [field]: e.target.value }))
  }

  const inputClass = 'w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 text-gray-800 resize-none'

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-gray-300" /></div>

  return (
    <div className="max-w-3xl space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-purple-600" />
          <h2 className="text-lg font-semibold text-gray-800">Asistentes IA</h2>
          <span className="text-gray-400">/</span>
          <span className="text-gray-600">Conversación</span>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <span className="text-sm text-gray-600">Agente activo</span>
            <div
              onClick={() => setConfig(p => ({ ...p, is_active: !p.is_active }))}
              className={cn(
                'relative w-11 h-6 rounded-full transition-colors cursor-pointer',
                config.is_active ? 'bg-purple-600' : 'bg-gray-300'
              )}
            >
              <div className={cn(
                'absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform',
                config.is_active ? 'translate-x-5' : 'translate-x-0.5'
              )} />
            </div>
          </label>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 bg-purple-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-purple-700 disabled:opacity-60 transition"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Guardar
          </button>
        </div>
      </div>

      {/* Business Info */}
      <Section
        title="Información del negocio"
        subtitle="Define la identidad de tu negocio para que el agente responda correctamente"
        icon={() => <span className="text-lg">📋</span>}
      >
        <Field label="Nombre del negocio" helper="Se usa el nombre de tu organización.">
          <input className={inputClass} value={config.business_name} onChange={set('business_name')} placeholder="Nombre del negocio" />
        </Field>
        <Field label="Descripción del negocio">
          <textarea className={inputClass} rows={3} value={config.business_description} onChange={set('business_description')} placeholder="Empresa de servicios tecnológicos y marketing digital" />
        </Field>
        <Field label="Servicios / Productos" helper="Lista los servicios o productos principales. El agente solo hablará sobre estos temas.">
          <textarea className={inputClass} rows={3} value={config.services_products} onChange={set('services_products')} placeholder="Desarrollo web, Marketing digital, Agentes IA para empresas, CRM personalizado" />
        </Field>
      </Section>

      {/* FAQ */}
      <Section
        title="Preguntas frecuentes (FAQ)"
        subtitle="Define respuestas para las preguntas más comunes. El agente las usará como base para responder de forma consistente"
        icon={HelpCircle}
      >
        <Field label="" helper="Formato: P: pregunta / R: respuesta. Una pregunta por línea.">
          <textarea
            className={inputClass}
            rows={8}
            value={config.faq_text}
            onChange={set('faq_text')}
            placeholder={"P: ¿Qué servicios ofrecen? R: Ofrecemos desarrollo web, marketing digital, agentes IA y CRM personalizado.\nP: ¿Cuánto cuestan los servicios? R: Los precios varían según el proyecto. Cuéntanos sobre tu idea o empresa.\nP: ¿Tienen soporte? R: Sí, ofrecemos soporte técnico 24/7."}
          />
        </Field>
      </Section>

      {/* Personality */}
      <Section
        title="Personalidad del agente"
        subtitle="Configura cómo se comunica el agente con los leads"
        icon={() => <span className="text-lg">😊</span>}
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Tono de comunicación">
            <input className={inputClass} value={config.tone} onChange={set('tone')} placeholder="profesional, amable y cercano" />
          </Field>
          <Field label="Idioma">
            <select className={inputClass} value={config.language} onChange={set('language')}>
              <option value="español">Español</option>
              <option value="english">English</option>
              <option value="português">Português</option>
              <option value="français">Français</option>
            </select>
          </Field>
        </div>
      </Section>

      {/* Additional Instructions */}
      <Section
        title="Instrucciones adicionales"
        subtitle="Instrucciones personalizadas para el agente (opcional)"
        icon={() => <span className="text-lg">📄</span>}
        defaultOpen={false}
      >
        <Field label="">
          <textarea
            className={inputClass}
            rows={6}
            value={config.additional_instructions}
            onChange={set('additional_instructions')}
            placeholder={"Ej:\n- Siempre pregunta el nombre del lead al inicio\n- Si preguntan por precios, ofrece agendar una llamada\n- Menciona la promoción del mes: 10% de descuento en el primer servicio\n- Si preguntan por los servicios: pregunta sobre la empresa. ¿Tiene web? ¿Tiene tienda online? ¿En qué servicio está interesado?"}
          />
        </Field>
      </Section>

      {/* Scoring Agent */}
      <Section
        title="Agente de Scoring"
        subtitle="Evalúa automáticamente qué tan viable es continuar con cada lead"
        icon={Settings}
        defaultOpen={false}
      >
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-700">Habilitar scoring automático</p>
          <div
            onClick={() => setConfig(p => ({ ...p, scoring_enabled: !p.scoring_enabled }))}
            className={cn(
              'relative w-11 h-6 rounded-full transition-colors cursor-pointer',
              config.scoring_enabled ? 'bg-sky-600' : 'bg-gray-300'
            )}
          >
            <div className={cn(
              'absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform',
              config.scoring_enabled ? 'translate-x-5' : 'translate-x-0.5'
            )} />
          </div>
        </div>

        {config.scoring_enabled && (
          <>
            <Field label="Criterios de scoring" helper="Describe qué señales indican un lead de alto valor para tu negocio.">
              <textarea
                className={inputClass}
                rows={4}
                value={config.scoring_criteria}
                onChange={set('scoring_criteria')}
                placeholder={"Ej:\n- Pregunta por precios = +20 puntos\n- Tiene empresa o negocio = +15 puntos\n- Solicita llamada o reunión = +30 puntos\n- Solo está explorando = score bajo"}
              />
            </Field>
            <Field label={`Umbral para asignar agente humano: ${config.scoring_threshold}`} helper="Cuando el score supere este valor, el agente IA sugerirá asignar un humano.">
              <input
                type="range" min={0} max={100} step={5}
                className="w-full accent-sky-600"
                value={config.scoring_threshold}
                onChange={(e) => setConfig(p => ({ ...p, scoring_threshold: Number(e.target.value) }))}
              />
              <div className="flex justify-between text-xs text-gray-400 mt-1">
                <span>0</span><span>50</span><span>100</span>
              </div>
            </Field>
          </>
        )}
      </Section>

      {/* Stage Movement AI */}
      <Section
        title="Movimiento de etapas automático"
        subtitle="Permite que la IA mueva leads entre etapas basándose en la conversación"
        icon={() => <span className="text-lg">🔄</span>}
        defaultOpen={false}
      >
        <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 text-sm text-sky-800 space-y-2">
          <p className="font-semibold">Flujo automático del lead:</p>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-[10px] font-bold text-gray-600">1</span>
              <span>Lead entra → IA responde automáticamente</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-200 flex items-center justify-center text-[10px] font-bold text-blue-700">2</span>
              <span>IA califica al lead (scoring)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-purple-200 flex items-center justify-center text-[10px] font-bold text-purple-700">3</span>
              <span>Si score ≥ umbral → mueve a siguiente etapa</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-emerald-200 flex items-center justify-center text-[10px] font-bold text-emerald-700">4</span>
              <span>Notifica al agente humano para tomar el lead</span>
            </div>
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 flex items-start gap-2">
          <span className="text-base mt-0.5">⚠️</span>
          <div>
            <p className="font-semibold">Nota importante</p>
            <p>La IA puede mover leads entre etapas pero <strong>nunca cerrará una venta</strong>. El cierre siempre debe ser realizado por un agente humano a través del modal de cierre.</p>
          </div>
        </div>
      </Section>

      {/* Handoff Configuration */}
      <Section
        title="Transferencia IA → Humano"
        subtitle="Configura cuándo y cómo la IA transfiere la conversación a un agente humano"
        icon={() => <span className="text-lg">🤝</span>}
        defaultOpen={false}
      >
        <Field label="Condiciones de transferencia" helper="Define cuándo el agente IA debe pasar la conversación a un humano.">
          <textarea
            className={inputClass}
            rows={4}
            value={config.additional_instructions}
            onChange={set('additional_instructions')}
            placeholder={"Ej:\n- Cuando el lead pide hablar con una persona\n- Cuando el score supera el umbral configurado\n- Cuando el lead pregunta algo que la IA no puede responder\n- Cuando el lead muestra alta intención de compra"}
          />
        </Field>

        <div className="bg-green-50 border border-green-200 rounded-xl p-4 space-y-2">
          <p className="text-sm font-semibold text-green-800">Reglas del agente IA:</p>
          <ul className="text-xs text-green-700 space-y-1 list-disc list-inside">
            <li>✅ Responder preguntas sobre servicios/productos</li>
            <li>✅ Calificar leads con scoring automático</li>
            <li>✅ Mover leads entre etapas del pipeline</li>
            <li>✅ Recopilar información de contacto</li>
            <li>❌ <strong>NO</strong> puede cerrar ventas</li>
            <li>❌ <strong>NO</strong> puede negociar precios finales</li>
            <li>❌ <strong>NO</strong> puede hacer compromisos contractuales</li>
          </ul>
        </div>
      </Section>
    </div>
  )
}
