'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import DashboardLayout from '@/components/DashboardLayout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertTriangle, Clock3, Loader2, Play, Settings2, Zap } from 'lucide-react'
import { toast } from 'react-hot-toast'

type RunResult = {
  timestamp: string
  ok: boolean
  message: string
}

const STORAGE_KEY = 'kpi-partial-alert-settings'
const DEFAULT_INTERVAL_MINUTES = 2

export default function SettingsPage() {
  const [intervalMinutes, setIntervalMinutes] = useState(DEFAULT_INTERVAL_MINUTES)
  const [autoRun, setAutoRun] = useState(false)
  const [forceDispatch, setForceDispatch] = useState(true)
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<RunResult[]>([])
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return

    try {
      const parsed = JSON.parse(raw)
      if (typeof parsed.intervalMinutes === 'number' && parsed.intervalMinutes > 0) {
        setIntervalMinutes(parsed.intervalMinutes)
      }
      if (typeof parsed.autoRun === 'boolean') {
        setAutoRun(parsed.autoRun)
      }
      if (typeof parsed.forceDispatch === 'boolean') {
        setForceDispatch(parsed.forceDispatch)
      }
      if (Array.isArray(parsed.results)) {
        setResults(parsed.results.slice(0, 8))
      }
    } catch {
      // Ignore invalid local config.
    }
  }, [])

  useEffect(() => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ intervalMinutes, autoRun, forceDispatch, results: results.slice(0, 8) })
    )
  }, [intervalMinutes, autoRun, forceDispatch, results])

  const intervalMs = useMemo(() => Math.max(1, intervalMinutes) * 60 * 1000, [intervalMinutes])

  async function executePartialAlert(triggerLabel: string) {
    setLoading(true)

    try {
      const res = await fetch('/api/admin/kpis/partial-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ force: forceDispatch }),
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'No fue posible ejecutar la alerta parcial KPI')
      }

      const message = `OK (${triggerLabel}): procesados ${data.processed || 0}, enviados ${data.sent || 0}, omitidos ${data.skipped || 0}`
      setResults((prev) => [{ timestamp: new Date().toLocaleString('es-CO'), ok: true, message }, ...prev].slice(0, 8))
      toast.success('Alerta parcial KPI ejecutada')
    } catch (error: any) {
      const message = `Error (${triggerLabel}): ${error?.message || 'fallo desconocido'}`
      setResults((prev) => [{ timestamp: new Date().toLocaleString('es-CO'), ok: false, message }, ...prev].slice(0, 8))
      toast.error(error?.message || 'Error ejecutando alerta parcial KPI')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }

    if (!autoRun) return

    intervalRef.current = setInterval(() => {
      executePartialAlert('automatico')
    }, intervalMs)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [autoRun, intervalMs, forceDispatch])

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-slate-50 p-6 space-y-6">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          <div className="rounded-2xl bg-slate-900 p-3 text-white shadow-lg">
            <Settings2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-slate-900">Configuracion KPI Interna</h1>
            <p className="text-sm font-medium text-slate-500">
              Pantalla oculta para probar la alerta parcial KPI desde la ruta.
            </p>
          </div>
        </div>

        <Card className="rounded-[2rem] border-slate-200 shadow-xl">
          <CardHeader className="border-b border-slate-100 bg-white/80">
            <CardTitle className="flex items-center gap-2 text-slate-900">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Alerta parcial KPIs
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 p-6">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              <p><b>Canales:</b> email y alerta</p>
              <p><b>Texto base:</b> (Empresa): este mes tus KPIs registran un avance del (porcentaje). Te invitamos a revisar su desempeno en el portal Growth Hub.</p>
              <p><b>Destinatarios:</b> Planner, Trafficker, Cliente principal, Admin, Agente y Cliente.</p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">Intervalo inicial</Label>
                <div className="relative">
                  <Clock3 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    type="number"
                    min={1}
                    value={intervalMinutes}
                    onChange={(e) => setIntervalMinutes(Math.max(1, Number(e.target.value || DEFAULT_INTERVAL_MINUTES)))}
                    className="h-11 rounded-xl pl-10"
                  />
                </div>
                <p className="text-xs text-slate-500">Inicialmente queda en 2 minutos.</p>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">Autoejecucion</Label>
                <button
                  type="button"
                  onClick={() => setAutoRun((prev) => !prev)}
                  className={`flex h-11 w-full items-center justify-between rounded-xl border px-4 text-sm font-bold ${autoRun ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-white text-slate-700'}`}
                >
                  <span>{autoRun ? 'Activa' : 'Inactiva'}</span>
                  <span>{autoRun ? `Cada ${intervalMinutes} min` : 'Manual'}</span>
                </button>
                <p className="text-xs text-slate-500">Solo corre mientras esta pantalla permanezca abierta.</p>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">Modo de prueba</Label>
                <button
                  type="button"
                  onClick={() => setForceDispatch((prev) => !prev)}
                  className={`flex h-11 w-full items-center justify-between rounded-xl border px-4 text-sm font-bold ${forceDispatch ? 'border-indigo-300 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-700'}`}
                >
                  <span>{forceDispatch ? 'Force = true' : 'Force = false'}</span>
                  <span>{forceDispatch ? 'Sin bloqueo diario' : 'Con dedupe diario'}</span>
                </button>
                <p className="text-xs text-slate-500">Para pruebas conviene dejarlo en force = true.</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button
                onClick={() => executePartialAlert('manual')}
                disabled={loading}
                className="rounded-xl bg-slate-900 font-bold text-white hover:bg-slate-800"
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
                Ejecutar ahora
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => setResults([])}
                className="rounded-xl font-bold"
              >
                <Zap className="mr-2 h-4 w-4" />
                Limpiar historial
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[2rem] border-slate-200 shadow-lg">
          <CardHeader>
            <CardTitle className="text-lg font-black text-slate-900">Historial rapido</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {results.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-sm text-slate-500">
                Todavia no hay ejecuciones registradas desde esta pantalla.
              </div>
            ) : (
              results.map((item, index) => (
                <div
                  key={`${item.timestamp}-${index}`}
                  className={`rounded-2xl border p-4 text-sm ${item.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}
                >
                  <div className="mb-1 font-bold">{item.timestamp}</div>
                  <div>{item.message}</div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}
