'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Plus, Trash2, Loader2, Filter, ChevronRight, Play, MoreVertical, Check, X, AlertCircle, Zap, GitBranch, Clock, MessageSquare, User, Edit3, CheckCircle2, ArrowUpRight, Settings2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'

interface SalesWorkflowsProps { clientId: string; isAdmin: boolean }

interface Workflow {
  id: string
  name: string
  status: 'draft' | 'active' | 'inactive'
  executions: number
  updated_at: string
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
}

interface WorkflowNode {
  id: string
  type: 'trigger' | 'condition' | 'delay' | 'whatsapp' | 'assign_agent' | 'update_lead' | 'create_task' | 'wait_no_response' | 'move_stage' | 'ai_classify' | 'fulfill_verifiable' | 'check_advance' | 'trigger_workflow'
  label: string
  config: Record<string, any>
  x: number
  y: number
  complete: boolean
}

interface WorkflowEdge {
  id: string
  from: string
  to: string
  label?: string
}

interface StageOption { id: string; name: string }
interface VerifiableOption { id: string; label: string; name: string; stage_id: string }

const NODE_TYPES: { type: WorkflowNode['type']; label: string; icon: React.ElementType; color: string; bgColor: string; section: 'workflow' | 'actions' | 'automation' }[] = [
  { type: 'trigger',             label: 'Disparador',             icon: Zap,            color: 'text-green-700',  bgColor: 'bg-green-50 border-green-300',    section: 'workflow' },
  { type: 'condition',           label: 'Condición',              icon: GitBranch,      color: 'text-yellow-700', bgColor: 'bg-yellow-50 border-yellow-300',   section: 'workflow' },
  { type: 'delay',               label: 'Retraso',                icon: Clock,          color: 'text-purple-700', bgColor: 'bg-purple-50 border-purple-300',   section: 'workflow' },
  { type: 'wait_no_response',    label: 'Esperar sin respuesta',  icon: Clock,          color: 'text-amber-700',  bgColor: 'bg-amber-50 border-amber-300',    section: 'workflow' },
  { type: 'whatsapp',            label: 'WhatsApp',               icon: MessageSquare,  color: 'text-blue-700',   bgColor: 'bg-blue-50 border-blue-300',      section: 'actions' },
  { type: 'assign_agent',        label: 'Asignar Agente',         icon: User,           color: 'text-sky-700',    bgColor: 'bg-sky-50 border-sky-300',        section: 'actions' },
  { type: 'update_lead',         label: 'Actualizar Lead',        icon: Edit3,          color: 'text-red-700',    bgColor: 'bg-red-50 border-red-300',        section: 'actions' },
  { type: 'create_task',         label: 'Crear Tarea',            icon: Edit3,          color: 'text-indigo-700', bgColor: 'bg-indigo-50 border-indigo-300',   section: 'actions' },
  { type: 'move_stage',          label: 'Mover a Etapa',          icon: GitBranch,      color: 'text-teal-700',   bgColor: 'bg-teal-50 border-teal-300',      section: 'automation' },
  { type: 'ai_classify',         label: 'Clasificar con IA',      icon: Zap,            color: 'text-violet-700', bgColor: 'bg-violet-50 border-violet-300',   section: 'automation' },
  { type: 'fulfill_verifiable',  label: 'Cumplir Verificable',    icon: CheckCircle2,   color: 'text-emerald-700', bgColor: 'bg-emerald-50 border-emerald-300', section: 'automation' },
  { type: 'check_advance',       label: 'Evaluar Avance',         icon: ArrowUpRight,   color: 'text-cyan-700',   bgColor: 'bg-cyan-50 border-cyan-300',      section: 'automation' },
  { type: 'trigger_workflow',    label: 'Ejecutar Workflow',      icon: Play,           color: 'text-fuchsia-700',bgColor: 'bg-fuchsia-50 border-fuchsia-300',section: 'actions' },
]

const NODE_DESCRIPTIONS: Record<string, string> = {
  trigger: 'Inicia la ejecución del flujo de trabajo',
  condition: 'Ramificación basada en una condición',
  delay: 'Esperar un tiempo específico',
  wait_no_response: 'Esperar X días sin respuesta del lead',
  whatsapp: 'Enviar un mensaje de WhatsApp',
  assign_agent: 'Asignar un agente al lead',
  update_lead: 'Actualizar propiedades del lead',
  create_task: 'Crear tarea/recordatorio automático',
  move_stage: 'Mover lead a otra etapa del pipeline',
  ai_classify: 'IA clasifica, puntúa y sugiere acción',
  fulfill_verifiable: 'Marcar un verificable como cumplido',
  check_advance: 'Verifica cumplimiento y avanza etapa automáticamente',
  trigger_workflow: 'Ejecuta inmediatamente otro workflow activo',
}

const MOCK_WORKFLOWS: Workflow[] = [
  {
    id: 'wf1', name: 'Contacto automático', status: 'inactive', executions: 8, updated_at: new Date().toISOString(),
    nodes: [
      { id: 'n1', type: 'trigger', label: 'Disparador', config: { event: 'Lead creado' }, x: 200, y: 60, complete: true },
      { id: 'n2', type: 'whatsapp', label: 'WhatsApp', config: { template: 'Bienvenida' }, x: 200, y: 220, complete: true },
      { id: 'n3', type: 'wait_no_response', label: 'Esperar sin respuesta', config: { duration: 1, unit: 'día' }, x: 200, y: 380, complete: true },
      { id: 'n4', type: 'fulfill_verifiable', label: 'Cumplir Verificable', config: {}, x: 200, y: 540, complete: false },
    ],
    edges: [
      { id: 'e1', from: 'n1', to: 'n2' },
      { id: 'e2', from: 'n2', to: 'n3' },
      { id: 'e3', from: 'n3', to: 'n4' },
    ]
  }
]

function NodeCard({ node, selected, onClick, onDelete }: { node: WorkflowNode; selected: boolean; onClick: () => void; onDelete: () => void }) {
  const def = NODE_TYPES.find(t => t.type === node.type)!
  const Icon = def.icon
  return (
    <div
      onClick={onClick}
      style={{ position: 'absolute', left: node.x, top: node.y, width: 180 }}
      className={cn(
        'rounded-xl border-2 bg-white shadow-sm cursor-pointer transition-all select-none group',
        selected ? 'ring-2 ring-sky-400 border-sky-400' : 'border-gray-200 hover:border-gray-300',
        !node.complete ? 'border-red-300' : ''
      )}
    >
      <div className={cn('flex items-center gap-2 px-3 py-2 rounded-t-lg border-b', def.bgColor)}>
        <Icon className={cn('w-3.5 h-3.5', def.color)} />
        <span className={cn('text-xs font-semibold', def.color)}>{def.label}</span>
        {!node.complete && <span className="ml-auto text-[10px] font-bold text-red-500 bg-red-50 border border-red-200 rounded px-1">Incompleto</span>}
      </div>
      <div className="px-3 py-2 min-h-[40px]">
        {node.type === 'trigger' && <p className="text-xs text-gray-500">Starts workflow when: <span className="font-medium text-gray-700">{node.config.event || '—'}</span></p>}
        {node.type === 'condition' && <p className="text-xs text-gray-500">If: <span className="font-medium text-gray-700">{node.config.field} {node.config.operator} &quot;{node.config.value}&quot;</span></p>}
        {node.type === 'delay' && <p className="text-xs text-gray-500">Wait for: <span className="font-medium text-gray-700">{node.config.duration} {node.config.unit}</span></p>}
        {node.type === 'wait_no_response' && <p className="text-xs text-gray-500">Esperar <span className="font-medium text-gray-700">{node.config.duration || '?'} {node.config.unit || 'días'}</span> sin respuesta</p>}
        {node.type === 'whatsapp' && <p className="text-xs text-gray-500">Enviar: <span className="font-medium text-gray-700">{node.config.template || 'Mensaje WhatsApp'}</span></p>}
        {node.type === 'assign_agent' && <p className="text-xs text-gray-500">Asignar agente disponible</p>}
        {node.type === 'update_lead' && <p className="text-xs text-gray-500">Actualizar: <span className="font-medium text-gray-700">{node.config.field || '—'}</span></p>}
        {node.type === 'create_task' && <p className="text-xs text-gray-500">Crear tarea: <span className="font-medium text-gray-700">{node.config.title || '—'}</span></p>}
        {node.type === 'move_stage' && <p className="text-xs text-gray-500">Mover a: <span className="font-medium text-gray-700">{node.config.stage_name || '—'}</span></p>}
        {node.type === 'ai_classify' && <p className="text-xs text-gray-500">Clasificar y puntuar con IA</p>}
        {node.type === 'fulfill_verifiable' && <p className="text-xs text-gray-500">Cumplir: <span className="font-medium text-gray-700">{node.config.verifiable_label || '—'}</span></p>}
        {node.type === 'check_advance' && <p className="text-xs text-gray-500">Evaluar y avanzar si cumple verificables</p>}
        {node.type === 'trigger_workflow' && <p className="text-xs text-gray-500">Ejecutar: <span className="font-medium text-gray-700">{node.config.target_workflow_name || '—'}</span></p>}
      </div>
      {/* Connection ports */}
      <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-2 border-gray-400 rounded-full" />
      <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-2 border-gray-400 rounded-full" />
      <button
        onClick={e => { e.stopPropagation(); onDelete() }}
        className="absolute -top-2 -right-2 w-5 h-5 bg-red-100 text-red-500 rounded-full opacity-0 group-hover:opacity-100 transition flex items-center justify-center"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  )
}

/* ─────────── Node Configuration Panel ─────────── */
function NodeConfigPanel({
  node, stages, verifiables, allWorkflows, onUpdate
}: {
  node: WorkflowNode
  stages: StageOption[]
  verifiables: VerifiableOption[]
  allWorkflows: Workflow[]
  onUpdate: (config: Record<string, any>, complete?: boolean) => void
}) {
  const def = NODE_TYPES.find(t => t.type === node.type)!
  const Icon = def.icon
  const [cfg, setCfg] = useState(node.config || {})

  const save = (updates: Record<string, any>) => {
    const merged = { ...cfg, ...updates }
    setCfg(merged)
    // Determine completeness
    let complete = true
    if (node.type === 'trigger' && !merged.event) complete = false
    if (node.type === 'whatsapp' && !merged.template) complete = false
    if (node.type === 'condition' && (!merged.field || !merged.value)) complete = false
    if (node.type === 'fulfill_verifiable' && !merged.verifiable_id) complete = false
    if (node.type === 'create_task' && !merged.title) complete = false
    if (node.type === 'move_stage' && !merged.stage_name && !merged.stage_id) complete = false
    if (node.type === 'trigger_workflow' && !merged.target_workflow_id) complete = false
    onUpdate(merged, complete)
  }

  return (
    <div className="space-y-4">
      <div className={cn('flex items-center gap-2 px-3 py-2 rounded-lg border', def.bgColor)}>
        <Icon className={cn('w-4 h-4', def.color)} />
        <span className={cn('text-sm font-semibold', def.color)}>{def.label}</span>
      </div>

      {/* Trigger */}
      {node.type === 'trigger' && (
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Evento disparador</label>
          <select
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            value={cfg.event || ''}
            onChange={e => save({ event: e.target.value })}
          >
            <option value="">Seleccionar...</option>
            <option value="Lead creado">Lead creado</option>
            <option value="Lead asignado">Lead asignado</option>
            <option value="Mensaje recibido">Mensaje recibido</option>
            <option value="Etapa cambiada">Etapa cambiada</option>
            <option value="Verificable cumplido">Verificable cumplido</option>
            <option value="Score actualizado">Score actualizado</option>
          </select>
        </div>
      )}

      {/* Condition */}
      {node.type === 'condition' && (
        <>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Campo</label>
            <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.field || ''} onChange={e => save({ field: e.target.value })}>
              <option value="">Seleccionar...</option>
              <option value="País">País</option>
              <option value="Canal">Canal</option>
              <option value="Prioridad">Prioridad</option>
              <option value="Score">Score</option>
              <option value="Empresa">Empresa</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Operador</label>
            <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.operator || 'igual a'} onChange={e => save({ operator: e.target.value })}>
              <option value="igual a">Igual a</option>
              <option value="no es">No es</option>
              <option value="contiene">Contiene</option>
              <option value="mayor que">Mayor que</option>
              <option value="menor que">Menor que</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Valor</label>
            <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.value || ''} onChange={e => save({ value: e.target.value })} placeholder="Valor..." />
          </div>
        </>
      )}

      {/* Delay */}
      {node.type === 'delay' && (
        <div className="flex gap-2">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-gray-600 mb-1">Duración</label>
            <input type="number" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.duration || 1} onChange={e => save({ duration: Number(e.target.value) })} min={1} />
          </div>
          <div className="flex-1">
            <label className="block text-xs font-semibold text-gray-600 mb-1">Unidad</label>
            <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.unit || 'minuto'} onChange={e => save({ unit: e.target.value })}>
              <option value="minuto">Minutos</option>
              <option value="hora">Horas</option>
              <option value="día">Días</option>
            </select>
          </div>
        </div>
      )}

      {/* Wait no response */}
      {node.type === 'wait_no_response' && (
        <div className="flex gap-2">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-gray-600 mb-1">Esperar</label>
            <input type="number" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.duration || 1} onChange={e => save({ duration: Number(e.target.value) })} min={1} />
          </div>
          <div className="flex-1">
            <label className="block text-xs font-semibold text-gray-600 mb-1">Unidad</label>
            <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.unit || 'día'} onChange={e => save({ unit: e.target.value })}>
              <option value="hora">Horas</option>
              <option value="día">Días</option>
            </select>
          </div>
        </div>
      )}

      {/* WhatsApp */}
      {node.type === 'whatsapp' && (
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Plantilla / Mensaje</label>
          <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.template || ''} onChange={e => save({ template: e.target.value })} placeholder="Nombre del template o mensaje..." />
          <p className="text-[10px] text-gray-400 mt-1">Variables: {"{{nombre}}, {{empresa}}, {{agente}}"}</p>
        </div>
      )}

      {/* Create Task */}
      {node.type === 'create_task' && (
        <>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Título de la tarea</label>
            <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.title || ''} onChange={e => save({ title: e.target.value })} placeholder="Ej: Enviar propuesta..." />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Descripción (opcional)</label>
            <textarea className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none" rows={2} value={cfg.description || ''} onChange={e => save({ description: e.target.value })} />
          </div>
        </>
      )}

      {/* Move Stage */}
      {node.type === 'move_stage' && (
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Mover a etapa</label>
          <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.stage_id || ''} onChange={e => {
            const stage = stages.find(s => s.id === e.target.value)
            save({ stage_id: e.target.value, stage_name: stage?.name || '' })
          }}>
            <option value="">Seleccionar etapa...</option>
            {stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      )}

      {/* Update Lead */}
      {node.type === 'update_lead' && (
        <>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Campo a actualizar</label>
            <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.field || ''} onChange={e => save({ field: e.target.value })}>
              <option value="">Seleccionar...</option>
              <option value="priority">Prioridad</option>
              <option value="ai_active">IA activa</option>
              <option value="source_channel">Canal</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Valor</label>
            <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.value || ''} onChange={e => save({ value: e.target.value })} placeholder="Nuevo valor..." />
          </div>
        </>
      )}

      {/* Fulfill Verifiable */}
      {node.type === 'fulfill_verifiable' && (
        <>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Etapa</label>
            <select
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              value={cfg.stage_id || ''}
              onChange={e => save({ stage_id: e.target.value, verifiable_id: '', verifiable_label: '' })}
            >
              <option value="">Seleccionar etapa...</option>
              {stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Verificable</label>
            <select
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
              value={cfg.verifiable_id || ''}
              onChange={e => {
                const v = verifiables.find(vf => vf.id === e.target.value)
                save({ verifiable_id: e.target.value, verifiable_label: v?.label || '' })
              }}
            >
              <option value="">Seleccionar verificable...</option>
              {verifiables.filter(v => !cfg.stage_id || v.stage_id === cfg.stage_id).map(v => (
                <option key={v.id} value={v.id}>{v.label}</option>
              ))}
            </select>
          </div>
          {cfg.verifiable_id && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              <p className="text-xs text-emerald-700 font-medium">✅ Al ejecutar este nodo, se marcará el verificable como cumplido y se sumará su puntuación al lead.</p>
            </div>
          )}
        </>
      )}

      {/* Check Advance */}
      {node.type === 'check_advance' && (
        <div className="bg-cyan-50 border border-cyan-200 rounded-lg px-3 py-2 space-y-1">
          <p className="text-xs text-cyan-700 font-medium">🔄 Este nodo evalúa automáticamente si el lead cumple con los verificables requeridos de su etapa actual.</p>
          <p className="text-[10px] text-cyan-600">Si los cumple → avanza a la siguiente etapa del pipeline. Si no → permanece en la etapa actual.</p>
        </div>
      )}

      {/* AI Classify */}
      {node.type === 'ai_classify' && (
        <div className="bg-violet-50 border border-violet-200 rounded-lg px-3 py-2">
          <p className="text-xs text-violet-700 font-medium">🤖 La IA analizará la conversación del lead, calculará un score y sugerirá la siguiente acción.</p>
        </div>
      )}

      {/* Assign Agent */}
      {node.type === 'assign_agent' && (
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Agente (opcional)</label>
          <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm" value={cfg.agent_name || ''} onChange={e => save({ agent_name: e.target.value })} placeholder="Dejar vacío para auto-asignar" />
          <p className="text-[10px] text-gray-400 mt-1">Si no se especifica, se asignará al agente con menos leads activos.</p>
        </div>
      )}

      {/* Trigger Workflow */}
      {node.type === 'trigger_workflow' && (
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Workflow a ejecutar</label>
          <select
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            value={cfg.target_workflow_id || ''}
            onChange={e => {
              const wf = allWorkflows.find(w => w.id === e.target.value)
              save({ target_workflow_id: e.target.value, target_workflow_name: wf?.name || '' })
            }}
          >
            <option value="">Seleccionar workflow...</option>
            {allWorkflows.map(w => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
          <p className="text-[10px] text-gray-400 mt-1">Solo puedes seleccionar workflows activos y diferentes a este.</p>
        </div>
      )}
    </div>
  )
}

function WorkflowEditor({ workflow, allWorkflows, clientId, onBack, onPublish }: { workflow: Workflow; allWorkflows: Workflow[]; clientId: string; onBack: () => void; onPublish: (wf: Workflow) => void }) {
  const [nodes, setNodes] = useState<WorkflowNode[]>(workflow.nodes)
  const [edges, setEdges] = useState<WorkflowEdge[]>(workflow.edges)
  const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(null)
  const [activeTab, setActiveTab] = useState<'canvas' | 'history' | 'config'>('canvas')
  const [publishing, setPublishing] = useState(false)
  const [saving, setSaving] = useState(false)
  const canvasRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState<{ id: string; offsetX: number; offsetY: number } | null>(null)
  const [stages, setStages] = useState<StageOption[]>([])
  const [verifiables, setVerifiables] = useState<VerifiableOption[]>([])
  const [connecting, setConnecting] = useState<string | null>(null)
  const [wfName, setWfName] = useState(workflow.name)
  const [executions, setExecutions] = useState<any[]>([])
  const [loadingExec, setLoadingExec] = useState(false)

  const CANVAS_W = 900
  const CANVAS_H = 700

  // Fetch stages and verifiables for config panels
  useEffect(() => {
    async function fetchOptions() {
      try {
        const res = await fetch(`/api/sales/stages?client_id=${clientId}`)
        const data = await res.json()
        const stageList = data.stages || []
        setStages(stageList.map((s: any) => ({ id: s.id, name: s.name })))

        // Collect all verifiables from all stages
        const allVerifiables: VerifiableOption[] = []
        for (const stage of stageList) {
          if (stage.verifiables) {
            for (const v of stage.verifiables) {
              allVerifiables.push({ ...v, stage_id: stage.id })
            }
          }
        }
        setVerifiables(allVerifiables)
      } catch { /* use empty */ }
    }
    fetchOptions()
  }, [clientId])

  // Draw SVG edges
  const svgEdges = edges.map(edge => {
    const from = nodes.find(n => n.id === edge.from)
    const to   = nodes.find(n => n.id === edge.to)
    if (!from || !to) return null
    const x1 = from.x + 90
    const y1 = from.y + 80
    const x2 = to.x   + 90
    const y2 = to.y
    const cpY = (y1 + y2) / 2
    return (
      <g key={edge.id}>
        <path
          d={`M ${x1} ${y1} C ${x1} ${cpY}, ${x2} ${cpY}, ${x2} ${y2}`}
          fill="none" stroke="#CBD5E1" strokeWidth={2}
        />
        {edge.label && (
          <text x={(x1+x2)/2} y={(y1+y2)/2 - 6} textAnchor="middle" fontSize={10} fill="#94A3B8" fontWeight="bold">{edge.label}</text>
        )}
        <circle cx={x2} cy={y2} r={4} fill="#CBD5E1" />
        {/* Delete edge on click */}
        <circle
          cx={(x1+x2)/2} cy={(y1+y2)/2 + 6} r={8}
          fill="transparent" className="cursor-pointer"
          onClick={() => setEdges(prev => prev.filter(e => e.id !== edge.id))}
        />
      </g>
    )
  })

  const addNode = (type: WorkflowNode['type']) => {
    const def = NODE_TYPES.find(t => t.type === type)!
    const newNode: WorkflowNode = {
      id: `n${Date.now()}`,
      type, label: def.label,
      config: {},
      x: 200 + Math.random() * 300,
      y: 100 + Math.random() * 400,
      complete: ['check_advance', 'ai_classify', 'assign_agent'].includes(type),
    }
    setNodes(prev => [...prev, newNode])
    setSelectedNode(newNode)
  }

  const handleMouseDown = (nodeId: string, e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    const node = nodes.find(n => n.id === nodeId)!
    setDragging({ id: nodeId, offsetX: e.clientX - rect.left - node.x, offsetY: e.clientY - rect.top - node.y })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging || !canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    setNodes(prev => prev.map(n => n.id === dragging.id
      ? { ...n, x: Math.max(0, e.clientX - rect.left - dragging.offsetX), y: Math.max(0, e.clientY - rect.top - dragging.offsetY) }
      : n
    ))
  }

  const handleNodeClick = (node: WorkflowNode) => {
    if (connecting) {
      // Create edge from connecting node to this node
      if (connecting !== node.id) {
        const edgeId = `e${Date.now()}`
        setEdges(prev => [...prev, { id: edgeId, from: connecting, to: node.id }])
      }
      setConnecting(null)
    } else {
      setSelectedNode(node)
    }
  }

  const handleNodeConfigUpdate = (config: Record<string, any>, complete?: boolean) => {
    if (!selectedNode) return
    setNodes(prev => prev.map(n =>
      n.id === selectedNode.id ? { ...n, config, complete: complete ?? n.complete } : n
    ))
    setSelectedNode(prev => prev ? { ...prev, config, complete: complete ?? prev.complete } : null)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await fetch(`/api/sales/workflows/${workflow.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nodes, edges, name: wfName }),
      })
      toast.success('Workflow guardado')
    } catch { toast.error('Error al guardar') }
    finally { setSaving(false) }
  }

  const handlePublish = async () => {
    // Check if all nodes are complete
    const incomplete = nodes.filter(n => !n.complete)
    if (incomplete.length > 0) {
      toast.error(`${incomplete.length} nodo(s) incompleto(s). Configúralos antes de publicar.`)
      return
    }

    setPublishing(true)
    try {
      await fetch(`/api/sales/workflows/${workflow.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'active', nodes, edges, name: wfName }),
      })
      onPublish({ ...workflow, status: 'active', nodes, edges, name: wfName })
      toast.success('Workflow publicado')
    } catch { toast.error('Error al publicar') }
    finally { setPublishing(false) }
  }

  const fetchExecutions = async () => {
    setLoadingExec(true)
    try {
      const res = await fetch(`/api/sales/workflows/${workflow.id}`)
      const data = await res.json()
      // For now just show workflow data
      setExecutions([])
    } catch { /* */ }
    finally { setLoadingExec(false) }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-240px)] min-h-[640px] border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1">
            <ChevronRight className="w-4 h-4 rotate-180" />Volver
          </button>
          <span className="text-gray-300">/</span>
          <input
            className="text-sm font-semibold text-gray-800 bg-transparent border-none outline-none focus:ring-1 focus:ring-sky-400 rounded px-1"
            value={wfName}
            onChange={e => setWfName(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-white border border-gray-200 rounded-lg overflow-hidden text-xs">
            {(['canvas','history','config'] as const).map(tab => (
              <button key={tab} onClick={() => { setActiveTab(tab); if (tab === 'history') fetchExecutions() }} className={cn('px-3 py-1.5 transition capitalize', activeTab === tab ? 'bg-gray-100 font-semibold text-gray-800' : 'text-gray-500 hover:bg-gray-50')}>
                {tab === 'canvas' ? 'Workflow' : tab === 'history' ? 'Historial' : 'Configuración'}
              </button>
            ))}
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 bg-white border border-gray-200 text-gray-700 rounded-lg px-3 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-60 transition"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Settings2 className="w-4 h-4" />}
            Guardar
          </button>
          <button
            onClick={handlePublish}
            disabled={publishing}
            className="flex items-center gap-2 bg-sky-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-sky-700 disabled:opacity-60 transition"
          >
            {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            Publicar
          </button>
        </div>
      </div>

      {activeTab === 'canvas' ? (
        <div className="flex flex-1 overflow-hidden">
          {/* Canvas */}
          <div className="flex-1 relative overflow-auto bg-gray-50">
            {/* Grid pattern */}
            <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle, #e5e7eb 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

            {connecting && (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 bg-sky-600 text-white text-xs font-semibold px-4 py-1.5 rounded-full shadow-lg animate-pulse">
                🔗 Haz clic en el nodo destino para conectar
                <button onClick={() => setConnecting(null)} className="ml-2 text-sky-200 hover:text-white">✕</button>
              </div>
            )}

            <div
              ref={canvasRef}
              className="relative"
              style={{ width: CANVAS_W, height: CANVAS_H }}
              onMouseMove={handleMouseMove}
              onMouseUp={() => setDragging(null)}
              onMouseLeave={() => setDragging(null)}
            >
              {/* SVG lines */}
              <svg className="absolute inset-0 pointer-events-none" width={CANVAS_W} height={CANVAS_H}>
                {svgEdges}
              </svg>

              {/* Nodes */}
              {nodes.map(node => (
                <div key={node.id} onMouseDown={e => handleMouseDown(node.id, e)}>
                  <NodeCard
                    node={node}
                    selected={selectedNode?.id === node.id}
                    onClick={() => handleNodeClick(node)}
                    onDelete={() => {
                      setNodes(prev => prev.filter(n => n.id !== node.id))
                      setEdges(prev => prev.filter(e => e.from !== node.id && e.to !== node.id))
                      if (selectedNode?.id === node.id) setSelectedNode(null)
                    }}
                  />
                  {/* Connect button */}
                  <button
                    onClick={e => { e.stopPropagation(); setConnecting(node.id) }}
                    className={cn(
                      'absolute w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold transition',
                      connecting === node.id ? 'bg-sky-600 text-white' : 'bg-gray-200 text-gray-500 hover:bg-sky-500 hover:text-white opacity-0 group-hover:opacity-100'
                    )}
                    style={{ position: 'absolute', left: node.x + 180 + 4, top: node.y + 40 }}
                    title="Conectar a otro nodo"
                  >
                    →
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Right Panel — split: palette + config */}
          <div className="w-72 flex-shrink-0 border-l border-gray-200 flex flex-col overflow-hidden">
            {/* Node Config (if selected) */}
            {selectedNode ? (
              <div className="flex-1 overflow-y-auto">
                <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                  <p className="font-semibold text-gray-800 text-sm">Configurar nodo</p>
                  <button onClick={() => setSelectedNode(null)} className="text-gray-400 hover:text-gray-600">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-4">
                  <NodeConfigPanel
                    node={selectedNode}
                    stages={stages}
                    verifiables={verifiables}
                    allWorkflows={allWorkflows.filter(w => w.id !== workflow.id && w.status === 'active')}
                    onUpdate={handleNodeConfigUpdate}
                  />
                </div>
              </div>
            ) : (
              /* Node Palette */
              <div className="flex-1 overflow-y-auto">
                <div className="p-4 border-b border-gray-100">
                  <p className="font-semibold text-gray-800 text-sm">Editor de Workflow</p>
                  <p className="text-xs text-gray-500 mt-0.5">Añade nodos y conéctalos</p>
                </div>
                {(['workflow','actions','automation'] as const).map(section => (
                  <div key={section} className="p-4">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 capitalize">{section === 'workflow' ? 'Workflow' : section === 'actions' ? 'Acciones' : 'Automatización'}</p>
                    <div className="space-y-2">
                      {NODE_TYPES.filter(t => t.section === section).map(def => {
                        const Icon = def.icon
                        return (
                          <button
                            key={def.type}
                            onClick={() => addNode(def.type)}
                            className={cn(
                              'w-full flex items-center gap-2.5 border rounded-lg px-3 py-2.5 text-left hover:shadow-sm transition cursor-grab active:cursor-grabbing',
                              def.bgColor
                            )}
                          >
                            <Icon className={cn('w-4 h-4 flex-shrink-0', def.color)} />
                            <div>
                              <p className={cn('text-xs font-semibold', def.color)}>{def.label}</p>
                              <p className="text-[10px] text-gray-400">{NODE_DESCRIPTIONS[def.type]}</p>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'history' ? (
        <div className="flex-1 p-6">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold text-gray-700">Historial de ejecuciones</p>
            <span className="text-xs text-gray-400">{workflow.executions} ejecuciones totales</span>
          </div>
          {loadingExec ? (
            <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-gray-300" /></div>
          ) : (
            <p className="text-sm text-gray-400 text-center py-8">Sin ejecuciones registradas aún. Publica el workflow y úsalo con un lead.</p>
          )}
        </div>
      ) : (
        <div className="flex-1 p-6 space-y-4">
          <p className="text-sm text-gray-700 font-medium mb-4">Configuración del workflow</p>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre</label>
            <input
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 w-full max-w-sm"
              value={wfName}
              onChange={e => setWfName(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Estado</label>
            <p className="text-sm text-gray-500">
              {workflow.status === 'active' ? '🟢 Activo' : workflow.status === 'draft' ? '🟡 Borrador' : '⚪ Inactivo'}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

export default function SalesWorkflows({ clientId }: SalesWorkflowsProps) {
  const [workflows, setWorkflows] = useState<Workflow[]>([])
  const [loading, setLoading] = useState(true)
  const [editingWorkflow, setEditingWorkflow] = useState<Workflow | null>(null)
  const [filterStatus, setFilterStatus] = useState('')
  const [filterName, setFilterName] = useState('')
  const [creating, setCreating] = useState(false)

  const fetchWorkflows = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/sales/workflows?client_id=${clientId}`)
      const data = await res.json()
      setWorkflows(data.workflows || [])
    } catch { setWorkflows(MOCK_WORKFLOWS) }
    finally { setLoading(false) }
  }, [clientId])

  useEffect(() => { fetchWorkflows() }, [fetchWorkflows])

  const handleCreate = async () => {
    setCreating(true)
    try {
      const res = await fetch('/api/sales/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: clientId, name: 'Nuevo Workflow' }),
      })
      const data = await res.json()
      const newWF: Workflow = data.workflow || {
        id: Date.now().toString(), name: 'Nuevo Workflow', status: 'draft',
        executions: 0, updated_at: new Date().toISOString(), nodes: [], edges: [],
      }
      setWorkflows(prev => [newWF, ...prev])
      setEditingWorkflow(newWF)
    } catch { toast.error('Error al crear workflow') }
    finally { setCreating(false) }
  }

  const handleDelete = async (id: string) => {
    setWorkflows(prev => prev.filter(w => w.id !== id))
    try { await fetch(`/api/sales/workflows/${id}`, { method: 'DELETE' }) } catch { }
  }

  if (editingWorkflow) {
    return <WorkflowEditor
      workflow={editingWorkflow}
      allWorkflows={workflows}
      clientId={clientId}
      onBack={() => { setEditingWorkflow(null); fetchWorkflows() }}
      onPublish={wf => {
        setWorkflows(prev => prev.map(w => w.id === wf.id ? wf : w))
        setEditingWorkflow(null)
      }}
    />
  }

  const filtered = workflows.filter(w =>
    (!filterStatus || w.status === filterStatus) &&
    (!filterName || w.name.toLowerCase().includes(filterName.toLowerCase()))
  )

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <input
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 w-56"
            placeholder="Filtrar workflows..."
            value={filterName}
            onChange={e => setFilterName(e.target.value)}
          />
          <div className="flex items-center gap-1.5 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-gray-50">
            <Filter className="w-3.5 h-3.5" />
            <select className="bg-transparent outline-none text-sm" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="">Estado</option>
              <option value="active">Activo</option>
              <option value="inactive">Inactivo</option>
              <option value="draft">Borrador</option>
            </select>
          </div>
        </div>
        <button
          onClick={handleCreate}
          disabled={creating}
          className="flex items-center gap-2 bg-sky-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-sky-700 disabled:opacity-60 transition"
        >
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Nuevo
        </button>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="w-10 px-4 py-3"><input type="checkbox" className="rounded" /></th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Nombre ↑</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Ejecuciones ↑</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Estado ↑</th>
              <th className="w-10 px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="text-center py-10"><Loader2 className="w-5 h-5 animate-spin text-gray-300 mx-auto" /></td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-10 text-gray-400 text-sm">Sin workflows. Haz clic en &quot;+ Nuevo&quot; para crear uno.</td></tr>
            ) : filtered.map(wf => (
              <tr
                key={wf.id}
                className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer"
                onClick={() => setEditingWorkflow(wf)}
              >
                <td className="px-4 py-3" onClick={e => e.stopPropagation()}><input type="checkbox" className="rounded" /></td>
                <td className="px-4 py-3 font-medium text-gray-800">{wf.name}</td>
                <td className="px-4 py-3 text-gray-600">{wf.executions}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <div className={cn('w-2 h-2 rounded-full', wf.status === 'active' ? 'bg-green-500' : wf.status === 'draft' ? 'bg-yellow-500' : 'bg-gray-400')} />
                    <span className="text-xs font-medium text-gray-600 capitalize">
                      {wf.status === 'active' ? 'Activo' : wf.status === 'draft' ? 'Borrador' : 'Inactivo'}
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                  <button onClick={() => handleDelete(wf.id)} className="text-gray-300 hover:text-red-400">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
