'use client'

import React, { useState, useEffect } from 'react'
import { X, Trophy, ThumbsDown, Loader2, DollarSign, AlertCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'

interface LeadCloseModalProps {
  leadId: string
  leadName: string
  clientId: string
  onClose: () => void
  onSuccess: (outcome: 'won' | 'lost') => void
}

interface LostReason {
  id: string
  name: string
}

export default function LeadCloseModal({ leadId, leadName, clientId, onClose, onSuccess }: LeadCloseModalProps) {
  const [outcome, setOutcome] = useState<'won' | 'lost' | null>(null)
  const [saleValue, setSaleValue] = useState('')
  const [selectedReasonId, setSelectedReasonId] = useState('')
  const [customReason, setCustomReason] = useState('')
  const [lostReasons, setLostReasons] = useState<LostReason[]>([])
  const [saving, setSaving] = useState(false)
  const [loadingReasons, setLoadingReasons] = useState(false)

  useEffect(() => {
    async function fetchReasons() {
      setLoadingReasons(true)
      try {
        const res = await fetch(`/api/sales/lost-reasons?client_id=${clientId}`)
        const data = await res.json()
        const reasons = data.reasons || []
        // Add default reasons if empty
        if (reasons.length === 0) {
          setLostReasons([
            { id: '__price', name: 'Precio' },
            { id: '__no_response', name: 'No respondió' },
            { id: '__not_fit', name: 'No era perfil' },
            { id: '__competitor', name: 'Eligió competencia' },
            { id: '__timing', name: 'Mal momento' },
            { id: '__other', name: 'Otro' },
          ])
        } else {
          setLostReasons(reasons)
        }
      } catch {
        setLostReasons([
          { id: '__price', name: 'Precio' },
          { id: '__no_response', name: 'No respondió' },
          { id: '__not_fit', name: 'No era perfil' },
          { id: '__other', name: 'Otro' },
        ])
      } finally {
        setLoadingReasons(false)
      }
    }
    fetchReasons()
  }, [clientId])

  const handleSave = async () => {
    if (!outcome) return
    if (outcome === 'lost' && !selectedReasonId) {
      toast.error('Selecciona un motivo de pérdida')
      return
    }

    setSaving(true)
    try {
      // If reason starts with __, create it first
      let reasonId = selectedReasonId
      if (reasonId.startsWith('__')) {
        const reason = lostReasons.find(r => r.id === reasonId)
        const res = await fetch('/api/sales/lost-reasons', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ client_id: clientId, name: reason?.name || 'Otro' }),
        })
        const data = await res.json()
        reasonId = data.reason?.id || null
      }

      await fetch(`/api/sales/leads/${leadId}/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outcome,
          outcome_value: outcome === 'won' && saleValue ? Number(saleValue) : undefined,
          outcome_reason_id: outcome === 'lost' ? reasonId : undefined,
        }),
      })

      toast.success(outcome === 'won' ? '🎉 ¡Lead ganado!' : 'Lead marcado como perdido')
      onSuccess(outcome)
    } catch {
      toast.error('Error al cerrar el lead')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h3 className="font-bold text-gray-900 text-lg">Cerrar lead</h3>
            <p className="text-sm text-gray-500 mt-0.5">{leadName}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Outcome Selection */}
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-3">¿Cuál fue el resultado?</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setOutcome('won')}
                className={cn(
                  'flex flex-col items-center gap-2 p-5 rounded-xl border-2 transition-all hover:shadow-md',
                  outcome === 'won'
                    ? 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-200 shadow-md'
                    : 'border-gray-200 hover:border-emerald-300 hover:bg-emerald-50/50'
                )}
              >
                <div className={cn(
                  'w-12 h-12 rounded-full flex items-center justify-center transition',
                  outcome === 'won' ? 'bg-emerald-500 shadow-lg shadow-emerald-200' : 'bg-gray-100'
                )}>
                  <Trophy className={cn('w-6 h-6', outcome === 'won' ? 'text-white' : 'text-gray-400')} />
                </div>
                <span className={cn(
                  'font-semibold text-sm',
                  outcome === 'won' ? 'text-emerald-700' : 'text-gray-600'
                )}>Ganado</span>
              </button>

              <button
                onClick={() => setOutcome('lost')}
                className={cn(
                  'flex flex-col items-center gap-2 p-5 rounded-xl border-2 transition-all hover:shadow-md',
                  outcome === 'lost'
                    ? 'border-red-400 bg-red-50 ring-2 ring-red-200 shadow-md'
                    : 'border-gray-200 hover:border-red-300 hover:bg-red-50/50'
                )}
              >
                <div className={cn(
                  'w-12 h-12 rounded-full flex items-center justify-center transition',
                  outcome === 'lost' ? 'bg-red-500 shadow-lg shadow-red-200' : 'bg-gray-100'
                )}>
                  <ThumbsDown className={cn('w-6 h-6', outcome === 'lost' ? 'text-white' : 'text-gray-400')} />
                </div>
                <span className={cn(
                  'font-semibold text-sm',
                  outcome === 'lost' ? 'text-red-700' : 'text-gray-600'
                )}>Perdido</span>
              </button>
            </div>
          </div>

          {/* Won Details */}
          {outcome === 'won' && (
            <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                <label className="block text-sm font-semibold text-emerald-800 mb-2">
                  <DollarSign className="w-4 h-4 inline mr-1" />
                  Valor de la venta (opcional)
                </label>
                <input
                  type="number"
                  className="w-full border border-emerald-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                  placeholder="0.00"
                  value={saleValue}
                  onChange={e => setSaleValue(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Lost Details */}
          {outcome === 'lost' && (
            <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
              <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                <label className="block text-sm font-semibold text-red-800 mb-3">
                  <AlertCircle className="w-4 h-4 inline mr-1" />
                  ¿Por qué se perdió?
                </label>
                {loadingReasons ? (
                  <Loader2 className="w-5 h-5 animate-spin text-red-400 mx-auto" />
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {lostReasons.map(reason => (
                      <button
                        key={reason.id}
                        onClick={() => setSelectedReasonId(reason.id)}
                        className={cn(
                          'text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-all border',
                          selectedReasonId === reason.id
                            ? 'border-red-400 bg-red-100 text-red-800 ring-1 ring-red-300'
                            : 'border-red-200 text-red-700 hover:bg-red-100 hover:border-red-300'
                        )}
                      >
                        {reason.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50/50">
          <button
            onClick={onClose}
            className="text-sm text-gray-500 hover:text-gray-700 font-medium px-4 py-2"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={!outcome || saving}
            className={cn(
              'flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold transition-all disabled:opacity-50',
              outcome === 'won'
                ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-lg shadow-emerald-200'
                : outcome === 'lost'
                  ? 'bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-200'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
            )}
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {outcome === 'won' ? 'Marcar como ganado' : outcome === 'lost' ? 'Marcar como perdido' : 'Selecciona resultado'}
          </button>
        </div>
      </div>
    </div>
  )
}
