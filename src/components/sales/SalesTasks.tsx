'use client'

import React, { useState, useEffect, useCallback } from 'react'
import {
  CheckSquare, Plus, Clock, Calendar, Loader2, User, AlertTriangle,
  ChevronDown, Filter, MoreHorizontal, X
} from 'lucide-react'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'

interface SalesTasksProps {
  clientId: string
  isAdmin: boolean
}

interface Task {
  id: string
  title: string
  description: string | null
  status: string
  priority: string
  task_type: string
  due_date: string | null
  completed_at: string | null
  created_at: string
  lead: { id: string; first_name: string; last_name: string; company_name: string | null } | null
  assignee: { id: string; name: string } | null
}

const PRIORITY_CLASSES: Record<string, string> = {
  low: 'border-l-green-400',
  medium: 'border-l-yellow-400',
  high: 'border-l-orange-500',
  urgent: 'border-l-red-500',
}

export default function SalesTasks({ clientId, isAdmin }: SalesTasksProps) {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState<'pending' | 'completed' | ''>('pending')
  const [filterDue, setFilterDue] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDueDate, setNewDueDate] = useState('')
  const [newPriority, setNewPriority] = useState('medium')
  const [creating, setCreating] = useState(false)

  const fetchTasks = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ client_id: clientId })
      if (filterStatus) params.set('status', filterStatus)
      if (filterDue) params.set('due', filterDue)
      const res = await fetch(`/api/sales/tasks?${params}`)
      const data = await res.json()
      setTasks(data.tasks || [])
    } catch { setTasks([]) }
    finally { setLoading(false) }
  }, [clientId, filterStatus, filterDue])

  useEffect(() => { fetchTasks() }, [fetchTasks])

  const handleComplete = async (id: string) => {
    try {
      await fetch(`/api/sales/tasks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'completed' }),
      })
      await fetchTasks()
      toast.success('Tarea completada ✓')
    } catch { toast.error('Error') }
  }

  const handleCreate = async () => {
    if (!newTitle.trim()) return
    setCreating(true)
    try {
      await fetch('/api/sales/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_id: clientId,
          title: newTitle,
          due_date: newDueDate || null,
          priority: newPriority,
        }),
      })
      setNewTitle('')
      setNewDueDate('')
      setShowCreate(false)
      await fetchTasks()
      toast.success('Tarea creada')
    } catch { toast.error('Error') }
    finally { setCreating(false) }
  }

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/sales/tasks/${id}`, { method: 'DELETE' })
      setTasks(prev => prev.filter(t => t.id !== id))
    } catch { toast.error('Error al eliminar') }
  }

  const now = new Date()
  const overdueTasks = tasks.filter(t => t.status === 'pending' && t.due_date && new Date(t.due_date) < now)
  const todayTasks = tasks.filter(t => {
    if (t.status !== 'pending' || !t.due_date) return false
    const d = new Date(t.due_date)
    return d.toDateString() === now.toDateString()
  })
  const upcomingTasks = tasks.filter(t => {
    if (t.status !== 'pending' || !t.due_date) return false
    const d = new Date(t.due_date)
    return d > now && d.toDateString() !== now.toDateString()
  })
  const noDueTasks = tasks.filter(t => t.status === 'pending' && !t.due_date)
  const completedTasks = tasks.filter(t => t.status === 'completed')

  function TaskCard({ task, showLead = true }: { task: Task; showLead?: boolean }) {
    const isOverdue = task.due_date && new Date(task.due_date) < now && task.status === 'pending'
    const isCompleted = task.status === 'completed'

    return (
      <div className={cn(
        'flex items-start gap-3 p-4 rounded-xl border-l-4 transition bg-white shadow-sm hover:shadow-md',
        isCompleted ? 'opacity-60 border-l-gray-300 bg-gray-50' :
          isOverdue ? 'border-l-red-500 bg-red-50/30' :
            PRIORITY_CLASSES[task.priority] || 'border-l-yellow-400'
      )}>
        {/* Checkbox */}
        <button
          onClick={() => !isCompleted && handleComplete(task.id)}
          className={cn(
            'w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 mt-0.5 transition',
            isCompleted ? 'bg-emerald-500 border-emerald-500 text-white' :
              'border-gray-300 hover:border-emerald-400 hover:bg-emerald-50'
          )}
        >
          {isCompleted && <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
        </button>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className={cn(
            'text-sm font-medium',
            isCompleted ? 'text-gray-400 line-through' : 'text-gray-800'
          )}>
            {task.title}
          </p>

          <div className="flex items-center gap-3 mt-2 flex-wrap">
            {task.due_date && (
              <span className={cn(
                'text-[11px] font-medium flex items-center gap-1 px-2 py-0.5 rounded-full',
                isOverdue ? 'bg-red-100 text-red-700' :
                  isCompleted ? 'bg-gray-100 text-gray-400' : 'bg-gray-100 text-gray-600'
              )}>
                <Clock className="w-3 h-3" />
                {isOverdue && '⚠ '}
                {new Date(task.due_date).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            )}

            {showLead && task.lead && (
              <span className="text-[11px] font-medium text-gray-500 flex items-center gap-1 bg-gray-100 px-2 py-0.5 rounded-full">
                <User className="w-3 h-3" />
                {task.lead.company_name || `${task.lead.first_name} ${task.lead.last_name}`}
              </span>
            )}

            {task.task_type !== 'manual' && (
              <span className="text-[10px] font-bold text-purple-600 bg-purple-50 px-2 py-0.5 rounded-full">
                {task.task_type === 'auto_workflow' ? '⚡ Workflow' : '🤖 IA'}
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <button
          onClick={() => handleDelete(task.id)}
          className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-400 flex-shrink-0 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    )
  }

  function TaskSection({ title, icon: Icon, tasks: sectionTasks, color, defaultOpen = true }: {
    title: string; icon: React.ElementType; tasks: Task[]; color: string; defaultOpen?: boolean
  }) {
    const [open, setOpen] = useState(defaultOpen)
    if (sectionTasks.length === 0) return null
    return (
      <div className="space-y-2">
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-2 text-sm font-semibold w-full"
        >
          <Icon className={cn('w-4 h-4', color)} />
          <span className={color}>{title}</span>
          <span className="text-xs font-bold bg-gray-200 text-gray-600 rounded-full w-6 h-6 flex items-center justify-center">
            {sectionTasks.length}
          </span>
          <ChevronDown className={cn('w-4 h-4 text-gray-400 ml-auto transition', open ? 'rotate-180' : '')} />
        </button>
        {open && (
          <div className="space-y-2 pl-1">
            {sectionTasks.map(task => <TaskCard key={task.id} task={task} />)}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          {/* Status filter */}
          <div className="flex bg-gray-100 p-0.5 rounded-lg">
            {[
              { value: 'pending', label: 'Pendientes' },
              { value: 'completed', label: 'Completadas' },
              { value: '', label: 'Todas' },
            ].map(opt => (
              <button
                key={opt.value}
                onClick={() => setFilterStatus(opt.value as any)}
                className={cn(
                  'text-xs font-medium px-3 py-1.5 rounded-md transition-all',
                  filterStatus === opt.value ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 text-white rounded-xl text-sm font-semibold hover:bg-slate-700 transition shadow-sm"
        >
          <Plus className="w-4 h-4" /> Nueva tarea
        </button>
      </div>

      {/* Quick Create */}
      {showCreate && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <input
            className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white"
            placeholder="Título de la tarea..."
            value={newTitle}
            onChange={e => setNewTitle(e.target.value)}
            autoFocus
            onKeyDown={e => e.key === 'Enter' && handleCreate()}
          />
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-gray-400" />
              <input
                type="datetime-local"
                className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                value={newDueDate}
                onChange={e => setNewDueDate(e.target.value)}
              />
            </div>
            <select
              className="border border-gray-200 rounded-lg px-2 py-1.5 text-xs bg-white"
              value={newPriority}
              onChange={e => setNewPriority(e.target.value)}
            >
              <option value="low">Baja</option>
              <option value="medium">Media</option>
              <option value="high">Alta</option>
              <option value="urgent">Urgente</option>
            </select>
            <button
              onClick={handleCreate}
              disabled={creating || !newTitle.trim()}
              className="ml-auto flex items-center gap-1.5 bg-slate-800 text-white text-sm font-medium px-5 py-1.5 rounded-lg hover:bg-slate-700 disabled:opacity-50 transition"
            >
              {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Crear
            </button>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      {filterStatus === 'pending' && !loading && (
        <div className="grid grid-cols-3 gap-4">
          <div className={cn(
            'rounded-xl p-4 border',
            overdueTasks.length > 0 ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200'
          )}>
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle className={cn('w-4 h-4', overdueTasks.length > 0 ? 'text-red-500' : 'text-gray-400')} />
              <span className="text-xs font-semibold text-gray-500 uppercase">Vencidas</span>
            </div>
            <p className={cn('text-2xl font-bold', overdueTasks.length > 0 ? 'text-red-600' : 'text-gray-300')}>
              {overdueTasks.length}
            </p>
          </div>
          <div className="rounded-xl p-4 bg-sky-50 border border-sky-200">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="w-4 h-4 text-sky-500" />
              <span className="text-xs font-semibold text-gray-500 uppercase">Hoy</span>
            </div>
            <p className="text-2xl font-bold text-sky-600">{todayTasks.length}</p>
          </div>
          <div className="rounded-xl p-4 bg-gray-50 border border-gray-200">
            <div className="flex items-center gap-2 mb-1">
              <Calendar className="w-4 h-4 text-gray-400" />
              <span className="text-xs font-semibold text-gray-500 uppercase">Próximas</span>
            </div>
            <p className="text-2xl font-bold text-gray-700">{upcomingTasks.length + noDueTasks.length}</p>
          </div>
        </div>
      )}

      {/* Task List */}
      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-gray-300" /></div>
      ) : tasks.length === 0 ? (
        <div className="text-center py-16">
          <CheckSquare className="w-12 h-12 text-gray-200 mx-auto mb-3" />
          <p className="text-sm text-gray-400">Sin tareas{filterStatus === 'pending' ? ' pendientes' : ''}</p>
        </div>
      ) : filterStatus === 'pending' ? (
        <div className="space-y-6">
          <TaskSection title="Vencidas" icon={AlertTriangle} tasks={overdueTasks} color="text-red-600" />
          <TaskSection title="Hoy" icon={Clock} tasks={todayTasks} color="text-sky-600" />
          <TaskSection title="Próximas" icon={Calendar} tasks={upcomingTasks} color="text-gray-700" />
          <TaskSection title="Sin fecha" icon={MoreHorizontal} tasks={noDueTasks} color="text-gray-500" defaultOpen={false} />
        </div>
      ) : filterStatus === 'completed' ? (
        <div className="space-y-2">
          {completedTasks.map(task => <TaskCard key={task.id} task={task} />)}
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.map(task => <TaskCard key={task.id} task={task} />)}
        </div>
      )}
    </div>
  )
}
