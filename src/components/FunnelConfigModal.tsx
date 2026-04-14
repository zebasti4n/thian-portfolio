'use client'

import React, { useState, useEffect } from 'react'
import { X, Save, Loader2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslations } from 'next-intl'

interface FunnelConfigModalProps {
    isOpen: boolean
    onClose: () => void
    channel: 'google_ads' | 'meta' | 'seo'
    channelLabel: string
    clientId: string
    year: number
    month: number
    existingData?: Partial<{
        invested: number
        reach: number
        clicks: number
        conversions: number
        leads_efectivos: number
        leadsEfectivos: number
        ventas: number
        ticket_promedio: number
        ticketPromedio: number
        recurrencia: number
        duracion_cliente: number
        duracionCliente: number
    }>
    onSaved: () => void
}

export default function FunnelConfigModal({
    isOpen, onClose, channel, channelLabel, clientId, year, month, existingData, onSaved
}: FunnelConfigModalProps) {
    const t = useTranslations('funnels')
    const [saving, setSaving] = useState(false)
    const [form, setForm] = useState({
        invested: 0,
        reach: 0,
        clicks: 0,
        conversions: 0,
        leads_efectivos: 0,
        ventas: 0,
        ticket_promedio: 0,
        recurrencia: 1,
        duracion_cliente: 1,
    })

    useEffect(() => {
        if (existingData) {
            setForm({
                invested: Number(existingData.invested || 0),
                reach: Number(existingData.reach || 0),
                clicks: Number(existingData.clicks || 0),
                conversions: Number(existingData.conversions || 0),
                leads_efectivos: Number(existingData.leads_efectivos || existingData.leadsEfectivos || 0),
                ventas: Number(existingData.ventas || 0),
                ticket_promedio: Number(existingData.ticket_promedio || existingData.ticketPromedio || 0),
                recurrencia: Number(existingData.recurrencia || 1),
                duracion_cliente: Number(existingData.duracion_cliente || existingData.duracionCliente || 1),
            })
        }
    }, [existingData, isOpen])

    const handleSave = async () => {
        setSaving(true)
        try {
            await fetch('/api/funnels/manual', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    clientId,
                    year,
                    month,
                    channel,
                    ...form
                })
            })
            onSaved()
            onClose()
        } catch (e) {
            console.error('Error saving funnel data:', e)
        } finally {
            setSaving(false)
        }
    }

    const updateField = (field: string, value: string) => {
        setForm(prev => ({ ...prev, [field]: value === '' ? 0 : Number(value) }))
    }

    // Define which fields are editable per channel
    const channelFields: Record<string, { key: string, label: string, type: 'currency' | 'number' }[]> = {
        google_ads: [
            { key: 'invested', label: t('totals.invested'), type: 'currency' },
            { key: 'reach', label: t('steps.reach'), type: 'number' },
            { key: 'clicks', label: t('steps.clicks'), type: 'number' },
            { key: 'conversions', label: t('steps.conversions'), type: 'number' },
            { key: 'leads_efectivos', label: t('steps.effectiveLeads'), type: 'number' },
            { key: 'ventas', label: t('steps.sales'), type: 'number' },
        ],
        meta: [
            { key: 'leads_efectivos', label: t('steps.effectiveLeads'), type: 'number' },
            { key: 'ventas', label: t('steps.sales'), type: 'number' },
        ],
        seo: [
            { key: 'conversions', label: t('steps.conversions'), type: 'number' },
            { key: 'leads_efectivos', label: t('steps.effectiveLeads'), type: 'number' },
            { key: 'ventas', label: t('steps.sales'), type: 'number' },
        ],
    }

    const fields = channelFields[channel] || []

    if (!isOpen) return null

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                {/* Backdrop */}
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                    onClick={onClose}
                />

                {/* Modal */}
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    className="brand-surface relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border p-8 shadow-2xl"
                >
                    {/* Header */}
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h3 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
                                {t('config.title', { channel: channelLabel })}
                            </h3>
                            <p className="text-xs text-slate-400 font-medium mt-1">
                                {t(`months.${month}`)} {year}
                            </p>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                            <X size={20} className="text-slate-400" />
                        </button>
                    </div>

                    {/* Channel Metrics Fields */}
                    <div className="space-y-4 mb-8">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                            {t('config.metrics')}
                        </p>
                        <div className="grid grid-cols-2 gap-3">
                            {fields.map(field => (
                                <div key={field.key}>
                                    <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                                        {field.label}
                                    </label>
                                    <div className="relative">
                                        {field.type === 'currency' && (
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
                                        )}
                                        <input
                                            type="number"
                                            min="0"
                                            value={form[field.key as keyof typeof form] || ''}
                                            onChange={e => updateField(field.key, e.target.value)}
                                            className={`w-full ${field.type === 'currency' ? 'pl-7' : 'pl-3'} pr-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-all`}
                                            placeholder="0"
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            className="flex-1 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                            {t('config.cancel')}
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition-colors hover:opacity-90 disabled:opacity-50"
                        >
                            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                            {saving ? t('config.saving') : t('config.save')}
                        </button>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    )
}
