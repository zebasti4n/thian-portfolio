'use client'

import React, { useEffect, useState } from 'react'
import { useTranslations, useLocale } from 'next-intl'
import DashboardLayout from '@/components/DashboardLayout'
import FunnelsSection from '@/components/FunnelsSection'
import AnalyticsWidget from '@/components/AnalyticsWidget'
import KpiCurrentMonthWidget from '@/components/KpiCurrentMonthWidget'
import {
    ChevronRight,
    ArrowUpRight,
    Ticket,
    Clock,
    BarChart3,
    Rocket,
    Activity,
    Wallet,
    Target,
    DollarSign,
    FileText,
    X,
    ChevronDown,
    Check,
    Globe,
    AlertCircle,
    Search,
    Building2,
} from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'react-hot-toast'
import AgendaWidget from '@/components/AgendaWidget'

interface Me {
    id: string
    name: string
    role: string
    client_id?: string
    companyId?: string
}

interface SalesReportFormData {
    leadsEfectivos: string
    ventas: string
}

interface BudgetBreakdownItem {
    channel: string
    amount: number | string
    currency?: string
}

interface BudgetClient {
    id: string
    name: string
    total: number
    remaining: number
    spent: number
    breakdown: BudgetBreakdownItem[]
}

interface Stats {
    activeTickets: number
    closedTicketsRate?: number
    closedTicketsCount?: number
    budget: {
        total: number
        remaining: number
        spent: number
        breakdown?: BudgetBreakdownItem[]
        clients?: BudgetClient[]
    }
    role: string
}

// ─── Brief Form Types ────────────────────────────────────────────────────────
interface BriefFormData {
    companyDescription: string
    portfolio: string
    averageTicket: string
    currency: string
    purchaseRecurrence: string
    customerDuration: string
    priceAnalysis: string
    commercialProcess: string
    communicationTone: string
    webStrategy: string[]
    socialNetworks: string[]
    hasDatabase: string
    databaseLeads: string
    competitors: string[]
    coverage: string
    coveragePlace: string
    gmailAccount: string
}

const CURRENCIES = ['COL$', 'US$', 'EU$']
const WEB_STRATEGY_OPTIONS = ['vender', 'informar', 'google', 'diseno', 'otro']
const SOCIAL_NETWORKS = ['Facebook', 'Instagram', 'TikTok', 'LinkedIn', 'X', 'Pinterest', 'Google My Business']
const DATABASE_OPTIONS = ['si', 'no']
const COVERAGE_OPTIONS = ['local', 'nacional', 'mundial']
const COMPANY_DESCRIPTION_WORD_LIMIT = 500
const BRAND_PRIMARY = 'var(--brand-primary)'
const BRAND_SECONDARY = 'var(--brand-secondary)'
const BRAND_TERTIARY = 'var(--brand-tertiary)'
const BRAND_CANVAS = 'var(--brand-canvas)'
const BRIEF_FIELD_CLASSNAME = 'brand-field w-full rounded-xl px-4 py-3 text-sm transition-all focus:outline-none'
const BRIEF_TEXTAREA_CLASSNAME = `${BRIEF_FIELD_CLASSNAME} resize-none`
const BRIEF_FIELD_ERROR_CLASSNAME = 'border-red-300 bg-red-50 text-red-900 placeholder:text-red-300'
function brandMix(color: string, percent: number, base: string = 'white') {
    return `color-mix(in srgb, ${color} ${percent}%, ${base})`
}

// ─── Brief Modal ─────────────────────────────────────────────────────────────
function BriefModal({ open, onClose, onSuccess, clientId }: { open: boolean; onClose: () => void; onSuccess?: () => void, clientId?: string }) {
    const t = useTranslations('dashboard.brief');
    const companyDescriptionLabel = t.has('fields.company_description')
        ? t('fields.company_description')
        : 'Descripción de empresa'
    const companyDescriptionSublabel = t.has('fields.company_description_sub')
        ? t('fields.company_description_sub')
        : 'Resume la empresa al inicio del brief en un máximo de 500 palabras'
    const [form, setForm] = useState<BriefFormData>({
        companyDescription: '',
        portfolio: '',
        averageTicket: '',
        currency: '',
        purchaseRecurrence: '',
        customerDuration: '',
        priceAnalysis: '',
        commercialProcess: '',
        communicationTone: '',
        webStrategy: [],
        socialNetworks: [],
        hasDatabase: '',
        databaseLeads: '',
        competitors: ['', '', '', ''],
        coverage: '',
        coveragePlace: '',
        gmailAccount: '',
    })
    const [submitting, setSubmitting] = useState(false)
    const [errors, setErrors] = useState<Record<string, string>>({})
    const [isUpdating, setIsUpdating] = useState(false)
    // --- Backend Integration ---
    useEffect(() => {
        if (open) {
            // Reset form when opening to avoid seeing previous client's data
            setForm({
                companyDescription: '',
                portfolio: '', averageTicket: '', currency: '', purchaseRecurrence: '',
                customerDuration: '', priceAnalysis: '', commercialProcess: '', communicationTone: '',
                webStrategy: [], socialNetworks: [], hasDatabase: '', databaseLeads: '',
                competitors: ['', '', '', ''], coverage: '', coveragePlace: '', gmailAccount: ''
            });
            setIsUpdating(false);

            fetch(`/api/dashboard/brief${clientId ? `?clientId=${clientId}` : ''}`)
                .then(res => res.json())
                .then(data => {
                    if (data.success && data.brief) {
                        setIsUpdating(true)
                        const b = data.brief;
                        setForm({
                            companyDescription: b.company_description || '',
                            portfolio: b.portfolio || '',
                            averageTicket: b.average_ticket?.toString() || '',
                            currency: b.currency || '',
                            purchaseRecurrence: b.purchase_recurrence?.toString() || '',
                            customerDuration: b.customer_duration?.toString() || '',
                            priceAnalysis: b.price_analysis || '',
                            commercialProcess: b.commercial_process || '',
                            communicationTone: b.communication_tone || '',
                            webStrategy: b.web_strategy || [],
                            socialNetworks: b.social_networks || [],
                            hasDatabase: typeof b.has_database === 'boolean' ? (b.has_database ? 'si' : 'no') : (b.has_database || ''),
                            databaseLeads: b.database_leads?.toString() || '',
                            competitors: b.competitors || ['', '', '', ''],
                            coverage: b.coverage || '',
                            coveragePlace: b.coverage_place || '',
                            gmailAccount: b.gmail_account || '',
                        });
                    }
                })
                .catch(err => console.error('Error fetching brief:', err));
        }
    }, [open, clientId]);

    const companyDescriptionWordCount = form.companyDescription.trim()
        ? form.companyDescription.trim().split(/\s+/).filter(Boolean).length
        : 0;

    const validate = () => {
        const e: Record<string, string> = {}
        if (companyDescriptionWordCount > COMPANY_DESCRIPTION_WORD_LIMIT) e.companyDescription = ' '
        if (!form.averageTicket?.trim()) e.averageTicket = ' '
        if (!form.currency) e.currency = ' '
        if (!form.purchaseRecurrence?.trim()) e.purchaseRecurrence = ' '
        if (!form.customerDuration?.trim()) e.customerDuration = ' '
        if (!form.gmailAccount?.trim()) e.gmailAccount = ' '
        setErrors(e)
        return Object.keys(e).length === 0
    }

    const toggleMulti = (field: 'webStrategy' | 'socialNetworks', value: string) => {
        setForm(prev => {
            const arr = prev[field]
            return {
                ...prev,
                [field]: arr.includes(value) ? arr.filter(v => v !== value) : [...arr, value]
            }
        })
    }

    const handleCompetitor = (idx: number, value: string) => {
        setForm(prev => {
            const c = [...prev.competitors]
            c[idx] = value
            return { ...prev, competitors: c }
        })
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!validate()) {
            toast.error(t('actions.error'))
            return
        }
        setSubmitting(true)
        try {
            const res = await fetch('/api/dashboard/brief', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...form, clientId })
            });
            const data = await res.json();
            if (data.success) {
                toast.success(t('actions.success'))
                onSuccess?.()
                onClose()
            } else {
                throw new Error(data.error || 'Error');
            }
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : t('actions.error')
            toast.error(message)
        } finally {
            setSubmitting(false)
        }
    }

    if (!open) return null

    return (
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        onClick={onClose}
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                        className="dashboard-card relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden"
                    >
                        {/* Header */}
                        <div className="brand-accent-gradient flex flex-shrink-0 items-center justify-between border-b border-border px-8 py-6">
                            <div className="flex items-center gap-4">
                                <div className="brand-anchor-gradient flex h-10 w-10 items-center justify-center rounded-2xl">
                                    <FileText className="w-5 h-5 text-white" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-black tracking-tight text-foreground">{t('title')}</h2>
                                    <p className="mt-0.5 text-xs font-medium text-muted-foreground">
                                        {isUpdating ? t('viewing') : t('subtitle')}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={onClose}
                                className="brand-icon-chip-soft flex h-9 w-9 items-center justify-center rounded-xl transition-all hover:text-foreground"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Scrollable Body */}
                        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-8 py-6 space-y-6">

                            {/* Descripción de empresa */}
                            <BriefField
                                label={companyDescriptionLabel}
                                sublabel={companyDescriptionSublabel}
                                error={errors.companyDescription}
                            >
                                <textarea
                                    rows={6}
                                    value={form.companyDescription}
                                    onChange={e => setForm(p => ({ ...p, companyDescription: e.target.value }))}
                                    className={cn(
                                        BRIEF_TEXTAREA_CLASSNAME,
                                        errors.companyDescription && BRIEF_FIELD_ERROR_CLASSNAME
                                    )}
                                />
                                <div className="mt-2 flex items-center justify-between text-[11px]">
                                    <span className={cn(
                                        "font-medium",
                                        companyDescriptionWordCount > COMPANY_DESCRIPTION_WORD_LIMIT ? "text-red-500" : "text-slate-400"
                                    )}>
                                        {t.has('validation.company_description_words')
                                            ? t('validation.company_description_words', {
                                                count: companyDescriptionWordCount,
                                                limit: COMPANY_DESCRIPTION_WORD_LIMIT
                                            })
                                            : `${companyDescriptionWordCount}/${COMPANY_DESCRIPTION_WORD_LIMIT} palabras`}
                                    </span>
                                </div>
                            </BriefField>


                            {/* Portafolio */}
                            <BriefField
                                label={t('fields.portfolio')}
                                sublabel={t('fields.portfolio_sub')}
                            >
                                <textarea
                                    rows={4}
                                    value={form.portfolio}
                                    onChange={e => setForm(p => ({ ...p, portfolio: e.target.value }))}
                                    className={cn(BRIEF_TEXTAREA_CLASSNAME, errors.portfolio && BRIEF_FIELD_ERROR_CLASSNAME)}
                                />
                            </BriefField>

                            {/* Section: Configuración ROI */}
                            <div className="flex items-center gap-3 pt-4 pb-2">
                                <span className="w-2 h-2 rounded-full bg-amber-400" />
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{t('ltv_config') || 'Configuración LTV'}</span>
                                <div className="h-px bg-slate-100 flex-1" />
                            </div>

                            {/* Ticket promedio + Moneda */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <BriefField
                                    label={t('fields.average_ticket')}
                                    sublabel={t('fields.average_ticket_sub')}
                                    required
                                    error={errors.averageTicket}
                                >
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">$</span>
                                        <input
                                            type="text"
                                            value={form.averageTicket ? Number(form.averageTicket).toLocaleString('es-CO').replace(/,/g, '.') : ''}
                                            onChange={e => {
                                                const rawVal = e.target.value.replace(/\D/g, '')
                                                setForm(p => ({ ...p, averageTicket: rawVal }))
                                            }}
                                            placeholder="0"
                                            className={cn(
                                                "brand-field w-full rounded-xl py-3 pl-8 pr-4 text-sm transition-all focus:outline-none",
                                                errors.averageTicket && BRIEF_FIELD_ERROR_CLASSNAME
                                            )}
                                        />
                                    </div>
                                </BriefField>

                                <BriefField
                                    label={t('fields.currency')}
                                    required
                                    error={errors.currency}
                                >
                                    <div className="relative">
                                        <select
                                            value={form.currency}
                                            onChange={e => setForm(p => ({ ...p, currency: e.target.value }))}
                                            className={cn(
                                                "brand-field w-full appearance-none rounded-xl px-4 py-3 text-sm transition-all focus:outline-none",
                                                errors.currency && BRIEF_FIELD_ERROR_CLASSNAME,
                                                !form.currency && "text-muted-foreground"
                                            )}
                                        >
                                            <option value="">...</option>
                                            {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                    </div>
                                </BriefField>
                            </div>

                            {/* Recurrencia + Duración */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <BriefField
                                    label={t('fields.purchase_recurrence')}
                                    sublabel={t('fields.purchase_recurrence_sub')}
                                    required
                                    error={errors.purchaseRecurrence}
                                >
                                    <input
                                        type="number"
                                        min="0"
                                        value={form.purchaseRecurrence}
                                        onChange={e => setForm(p => ({ ...p, purchaseRecurrence: e.target.value }))}
                                        className={cn(
                                            BRIEF_FIELD_CLASSNAME,
                                            errors.purchaseRecurrence && BRIEF_FIELD_ERROR_CLASSNAME
                                        )}
                                    />
                                </BriefField>

                                <BriefField
                                    label={t('fields.customer_duration')}
                                    sublabel={t('fields.customer_duration_sub')}
                                    required
                                    error={errors.customerDuration}
                                >
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.5"
                                        value={form.customerDuration}
                                        onChange={e => setForm(p => ({ ...p, customerDuration: e.target.value }))}
                                        className={cn(
                                            BRIEF_FIELD_CLASSNAME,
                                            errors.customerDuration && BRIEF_FIELD_ERROR_CLASSNAME
                                        )}
                                    />
                                </BriefField>
                            </div>

                            {/* Live LTV Calculation */}
                            <div className="dashboard-accent-surface mt-2 mb-4 rounded-2xl p-4 transition-all">
                                <div className="flex items-center justify-between">
                                    <div className="flex flex-col">
                                        <span className="text-[10px] font-black text-primary uppercase tracking-widest">{t('ltv_estimated')}</span>
                                        <span className="text-[9px] font-medium text-muted-foreground">({Number(form.averageTicket || 0).toLocaleString()} × {form.purchaseRecurrence || 0} × {form.customerDuration || 0} {t('years')})</span>
                                    </div>
                                    <div className="text-xl font-black text-foreground">
                                        {form.currency || '$'} {(Number(form.averageTicket || 0) * Number(form.purchaseRecurrence || 0) * Number(form.customerDuration || 0)).toLocaleString()}
                                    </div>
                                </div>
                            </div>

                            {/* Gmail */}
                            <BriefField
                                label={t('fields.gmail_account')}
                                sublabel={t('fields.gmail_account_sub')}
                                required
                                error={errors.gmailAccount}
                            >
                                <input
                                    type="email"
                                    value={form.gmailAccount}
                                    onChange={e => setForm(p => ({ ...p, gmailAccount: e.target.value }))}
                                    placeholder="example@gmail.com"
                                    className={cn(
                                        BRIEF_FIELD_CLASSNAME,
                                        errors.gmailAccount && BRIEF_FIELD_ERROR_CLASSNAME
                                    )}
                                />
                            </BriefField>

                            {/* Section: Deseable */}
                            <div className="flex items-center gap-3 pt-2">
                                <span className="w-2 h-2 rounded-full bg-slate-300" />
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{t('desirable_info')}</span>
                                <div className="h-px bg-slate-100 flex-1" />
                            </div>

                            {/* Análisis de precios */}
                            <BriefField
                                label={t('fields.price_analysis')}
                                sublabel={t('fields.price_analysis_sub')}
                            >
                                <textarea
                                    rows={3}
                                    value={form.priceAnalysis}
                                    onChange={e => setForm(p => ({ ...p, priceAnalysis: e.target.value }))}
                                    className={BRIEF_TEXTAREA_CLASSNAME}
                                />
                            </BriefField>

                            {/* Proceso comercial */}
                            <BriefField
                                label={t('fields.commercial_process')}
                                sublabel={t('fields.commercial_process_sub')}
                            >
                                <textarea
                                    rows={3}
                                    value={form.commercialProcess}
                                    onChange={e => setForm(p => ({ ...p, commercialProcess: e.target.value }))}
                                    className={BRIEF_TEXTAREA_CLASSNAME}
                                />
                            </BriefField>

                            {/* Tono de comunicación */}
                            <BriefField
                                label={t('fields.communication_tone')}
                                sublabel={t('fields.communication_tone_sub')}
                            >
                                <textarea
                                    rows={2}
                                    value={form.communicationTone}
                                    onChange={e => setForm(p => ({ ...p, communicationTone: e.target.value }))}
                                    className={BRIEF_TEXTAREA_CLASSNAME}
                                />
                            </BriefField>

                            {/* Estrategia web */}
                            <BriefField
                                label={t('fields.web_strategy')}
                                sublabel={t('fields.web_strategy_sub')}
                            >
                                <div className="flex flex-wrap gap-2">
                                    {WEB_STRATEGY_OPTIONS.map(opt => (
                                        <button
                                            key={opt}
                                            type="button"
                                            onClick={() => toggleMulti('webStrategy', opt)}
                                            className={cn(
                                                "px-3 py-1.5 rounded-full text-xs font-semibold border transition-all",
                                                form.webStrategy.includes(opt)
                                                    ? "brand-anchor brand-shadow-soft"
                                                    : "bg-white border-slate-200 text-slate-600 hover:border-primary hover:text-primary"
                                            )}
                                        >
                                            {form.webStrategy.includes(opt) && <Check className="inline w-3 h-3 mr-1" />}
                                            {t(`options.webStrategy.${opt}`)}
                                        </button>
                                    ))}
                                </div>
                                {form.webStrategy.length > 0 && (
                                    <p className="text-[10px] text-slate-400 mt-1.5 font-mono">
                                        {form.webStrategy.map(opt => t(`options.webStrategy.${opt}`)).join(' → ')}
                                    </p>
                                )}
                            </BriefField>

                            {/* Redes sociales */}
                            <BriefField
                                label={t('fields.social_networks')}
                                sublabel={t('fields.social_networks_sub')}
                            >
                                <div className="flex flex-wrap gap-2">
                                    {SOCIAL_NETWORKS.map(net => (
                                        <button
                                            key={net}
                                            type="button"
                                            onClick={() => toggleMulti('socialNetworks', net)}
                                            className={cn(
                                                "px-3 py-1.5 rounded-full text-xs font-semibold border transition-all",
                                                form.socialNetworks.includes(net)
                                                    ? "brand-anchor brand-shadow-soft"
                                                    : "bg-white border-slate-200 text-slate-600 hover:border-primary hover:text-primary"
                                            )}
                                        >
                                            {form.socialNetworks.includes(net) && <Check className="inline w-3 h-3 mr-1" />}
                                            {net}
                                        </button>
                                    ))}
                                </div>
                            </BriefField>

                            {/* Base de datos */}
                            <BriefField
                                label={t('fields.has_database')}
                                sublabel={t('fields.has_database_sub')}
                            >
                                <div className="space-y-4">
                                    <div className="flex gap-3">
                                        {DATABASE_OPTIONS.map(opt => (
                                            <button
                                                key={opt}
                                                type="button"
                                                onClick={() => setForm(p => ({ ...p, hasDatabase: opt, databaseLeads: opt === 'no' ? '' : p.databaseLeads }))}
                                                className={cn(
                                                    "px-5 py-2 rounded-xl text-sm font-semibold border transition-all",
                                                    form.hasDatabase === opt
                                                        ? "brand-anchor brand-shadow-soft"
                                                        : "bg-white border-slate-200 text-slate-600 hover:border-primary"
                                                )}
                                            >
                                                {t(`options.database.${opt}`)}
                                            </button>
                                        ))}
                                    </div>

                                    <AnimatePresence>
                                        {form.hasDatabase === 'si' && (
                                            <motion.div
                                                initial={{ opacity: 0, height: 0 }}
                                                animate={{ opacity: 1, height: 'auto' }}
                                                exit={{ opacity: 0, height: 0 }}
                                                className="overflow-hidden"
                                            >
                                                <div className="space-y-2 pt-2">
                                                    <label className="text-xs font-bold text-slate-600 ml-1">{t('fields.has_database_count') || '¿Cuántos leads o contactos tiene la base de datos?'}</label>
                                                    <input
                                                        type="number"
                                                        value={form.databaseLeads}
                                                        onChange={e => setForm(p => ({ ...p, databaseLeads: e.target.value }))}
                                                        placeholder={t('fields.has_database_count_placeholder')}
                                                        className={BRIEF_FIELD_CLASSNAME}
                                                    />
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            </BriefField>

                            {/* Competidores */}
                            <BriefField
                                label={t('fields.competitors')}
                                sublabel={t('fields.competitors_sub')}
                            >
                                <div className="grid grid-cols-2 gap-3">
                                    {form.competitors.map((c, i) => (
                                        <input
                                            key={i}
                                            type="text"
                                            value={c}
                                            onChange={e => handleCompetitor(i, e.target.value)}
                                            placeholder={`#${i + 1}`}
                                            className="brand-field w-full rounded-xl px-4 py-2.5 text-sm transition-all focus:outline-none"
                                        />
                                    ))}
                                </div>
                            </BriefField>

                            {/* Cobertura */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <BriefField
                                    label={t('fields.coverage')}
                                >
                                    <div className="relative">
                                        <select
                                            value={form.coverage}
                                            onChange={e => setForm(p => ({ ...p, coverage: e.target.value }))}
                                            className={cn(
                                                "brand-field w-full appearance-none rounded-xl px-4 py-3 text-sm transition-all focus:outline-none",
                                                !form.coverage && "text-muted-foreground"
                                            )}
                                        >
                                            <option value="">...</option>
                                            {COVERAGE_OPTIONS.map(c => <option key={c} value={c}>{t(`options.coverage.${c}`)}</option>)}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                    </div>
                                </BriefField>

                                <BriefField
                                    label={t('fields.coverage_place')}
                                >
                                    <input
                                        type="text"
                                        value={form.coveragePlace}
                                        onChange={e => setForm(p => ({ ...p, coveragePlace: e.target.value }))}
                                        className={BRIEF_FIELD_CLASSNAME}
                                    />
                                </BriefField>
                            </div>

                        </form>

                        {/* Footer */}
                        <div className="flex flex-shrink-0 items-center justify-between border-t border-border bg-muted/40 px-8 py-5">
                            <p className="text-[10px] font-medium text-muted-foreground">
                                <span className="font-bold text-primary">*</span> {t('required_fields')}
                            </p>
                            <div className="flex items-center gap-3">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={onClose}
                                    className="font-semibold text-muted-foreground hover:text-foreground"
                                >
                                    {t('actions.cancel')}
                                </Button>
                                <Button
                                    type="submit"
                                    onClick={handleSubmit}
                                    disabled={submitting}
                                    className="brand-anchor-gradient rounded-xl px-6 font-bold text-white brand-shadow-soft transition-all active:scale-95"
                                >
                                    {submitting ? t('actions.submitting') : t('actions.submit')}
                                </Button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    )
}

// ─── Sales Report Modal ──────────────────────────────────────────────────────
function SalesReportModal({ open, onClose, onSuccess, clientId }: { open: boolean; onClose: () => void; onSuccess?: () => void, clientId?: string }) {
    const t = useTranslations('dashboard.sales')
    const tFunnels = useTranslations('funnels')
    const locale = useLocale()
    const [form, setForm] = useState<SalesReportFormData>({ leadsEfectivos: '', ventas: '' })
    const [submitting, setSubmitting] = useState(false)

    // Default to previous month
    const now = new Date()
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const [selectedMonth, setSelectedMonth] = useState(prevMonthDate.getMonth() + 1)
    const [selectedYear, setSelectedYear] = useState(prevMonthDate.getFullYear())

    const monthName = tFunnels(`months.${selectedMonth}`)

    useEffect(() => {
        if (open && clientId) {
            fetch(`/api/funnels/manual?clientId=${clientId}&year=${selectedYear}&month=${selectedMonth}&channel=crm`)
                .then(res => res.json())
                .then(data => {
                    if (data.success && data.data && data.data.length > 0) {
                        const d = data.data[0]
                        setForm({
                            leadsEfectivos: d.leads_efectivos?.toString() || '',
                            ventas: d.ventas?.toString() || ''
                        })
                    } else {
                        setForm({ leadsEfectivos: '', ventas: '' })
                    }
                })
                .catch(err => console.error('Error fetching manual data:', err))
        }
    }, [open, clientId, selectedMonth, selectedYear])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setSubmitting(true)
        try {
            const res = await fetch('/api/funnels/manual', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    clientId,
                    year: selectedYear,
                    month: selectedMonth,
                    channel: 'crm',
                    leads_efectivos: parseInt(form.leadsEfectivos),
                    ventas: parseInt(form.ventas)
                })
            })
            const data = await res.json()
            if (data.success) {
                toast.success(t('messages.success'))
                onSuccess?.()
                onClose()
            } else {
                throw new Error(data.error || 'Error')
            }
        } catch {
            toast.error(t('messages.error'))
        } finally {
            setSubmitting(false)
        }
    }

    if (!open) return null

    return (
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        onClick={onClose}
                    />
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="dashboard-card relative flex w-full max-w-lg flex-col overflow-hidden rounded-[2rem]"
                    >
                        <div className="brand-accent-gradient flex items-center justify-between border-b border-border px-8 py-6">
                            <div className="flex items-center gap-4">
                                <div className="brand-anchor-gradient flex h-10 w-10 items-center justify-center rounded-2xl">
                                    <Target className="w-5 h-5 text-white" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-black tracking-tight text-foreground">{t('title')}</h2>
                                    <p className="mt-0.5 text-xs font-medium text-muted-foreground">{t('subtitle', { month: monthName })}</p>
                                </div>
                            </div>
                            <button onClick={onClose} className="brand-icon-chip-soft flex h-9 w-9 items-center justify-center rounded-xl transition-all hover:text-foreground">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="p-8 space-y-6">
                            {/* Period Selector */}
                            <div className="flex gap-4">
                                <div className="flex-1 space-y-2">
                                    <label className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                        {t.has('selectMonth') ? t('selectMonth') : (locale === 'es' ? 'Periodo a reportar' : 'Reporting period')}
                                    </label>
                                    <div className="relative">
                                        <select
                                            value={selectedMonth}
                                            onChange={e => setSelectedMonth(parseInt(e.target.value))}
                                            className="brand-field w-full appearance-none rounded-2xl px-4 py-3 text-sm font-bold text-slate-700"
                                        >
                                            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                                                <option key={m} value={m}>{tFunnels(`months.${m}`)}</option>
                                            ))}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                    </div>
                                </div>
                                <div className="w-1/3 space-y-2">
                                    <label className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                        {t.has('fields.year') ? t('fields.year') : (locale === 'es' ? 'Año' : 'Year')}
                                    </label>
                                    <div className="relative">
                                        <select
                                            value={selectedYear}
                                            onChange={e => setSelectedYear(parseInt(e.target.value))}
                                            className="brand-field w-full appearance-none rounded-2xl px-4 py-3 text-sm font-bold text-slate-700"
                                        >
                                            {[2026, 2027].map(y => (
                                                <option key={y} value={y}>{y}</option>
                                            ))}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t('leadsLabel', { month: monthName })}</label>
                                <input
                                    required
                                    type="number"
                                    value={form.leadsEfectivos}
                                    onChange={e => setForm(f => ({ ...f, leadsEfectivos: e.target.value }))}
                                    placeholder={t('leadsPlaceholder')}
                                    className="brand-field w-full rounded-2xl px-5 py-3 text-sm font-bold text-slate-700"
                                />
                                <p className="ml-1 text-[10px] italic leading-relaxed text-muted-foreground">{t('leadsHelp')}</p>
                            </div>

                            <div className="space-y-2">
                                <label className="ml-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground">{t('salesLabel', { month: monthName })}</label>
                                <input
                                    required
                                    type="number"
                                    value={form.ventas}
                                    onChange={e => setForm(f => ({ ...f, ventas: e.target.value }))}
                                    placeholder={t('salesPlaceholder')}
                                    className="brand-field w-full rounded-2xl px-5 py-3 text-sm font-bold text-slate-700"
                                />
                                <p className="ml-1 text-[10px] italic leading-relaxed text-muted-foreground">{t('salesHelp')}</p>
                            </div>

                            <Button
                                type="submit"
                                disabled={submitting}
                                className="brand-anchor-gradient w-full rounded-2xl py-6 font-black uppercase tracking-widest brand-shadow-soft transition-all active:scale-[0.98]"
                            >
                                {submitting ? t('savingButton') : t('saveButton')}
                            </Button>
                        </form>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    )
}

// ─── Brief Field Wrapper ──────────────────────────────────────────────────────
function BriefField({
    label,
    sublabel,
    required,
    error,
    children
}: {
    label: string
    sublabel?: string
    required?: boolean
    error?: string
    children: React.ReactNode
}) {
    return (
        <div className="space-y-1.5">
            <div>
                <label className="text-sm font-semibold leading-tight text-foreground">
                    {label}
                    {required && <span className="ml-1 text-primary">*</span>}
                </label>
                {sublabel && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{sublabel}</p>
                )}
            </div>
            {children}
            {error && (
                <p className="text-[11px] text-red-500 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {error}
                </p>
            )}
        </div>
    )
}

const getChannelColor = (channel: string) => {
    const c = (channel || '').toLowerCase()

    if (c.includes('google')) return BRAND_PRIMARY
    if (c.includes('meta') || c.includes('facebook') || c.includes('instagram')) return BRAND_TERTIARY
    if (c.includes('linkedin')) return BRAND_SECONDARY
    if (c.includes('tiktok')) return 'var(--brand-chart-4)'
    if (c.includes('amazon')) return 'var(--brand-chart-5)'
    if (c.includes('whatsapp')) return 'var(--brand-chart-6)'
    if (c.includes('email') || c.includes('correo')) return 'var(--brand-chart-7)'

    return BRAND_PRIMARY
}

const getChannelStyles = (channel: string) => {
    const color = getChannelColor(channel)

    return {
        backgroundColor: brandMix(color, 12),
        borderColor: brandMix(BRAND_SECONDARY, 12),
        color,
        hoverBackgroundColor: brandMix(color, 18),
    }
}

function BudgetGauge({
    remaining,
    total,
    loading,
    breakdown = [],
    spent = 0,
    onToggleBreakdown
}: {
    remaining: number,
    total: number,
    loading: boolean,
    breakdown?: BudgetBreakdownItem[],
    spent?: number,
    onToggleBreakdown?: () => void
}) {
    const tHome = useTranslations('dashboard.home')
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
    const circumference = 40 * Math.PI;

    const allocatedSum = breakdown.reduce((acc, item) => acc + (parseFloat(item.amount) || 0), 0);
    const globalRemaining = Math.max(0, remaining - allocatedSum);

    const segments: { length: number; color: string; label: string; amount: number }[] = [];

    if (spent > 0 && total > 0) {
        segments.push({
            length: Math.min(circumference, (spent / total) * circumference),
            color: 'var(--brand-border-strong)',
            label: tHome('spent_label'),
            amount: spent
        });
    }

    breakdown.forEach(item => {
        const amount = parseFloat(item.amount) || 0;
        if (amount > 0 && total > 0) {
            segments.push({
                length: (amount / total) * circumference,
                color: getChannelColor(item.channel),
                label: item.channel,
                amount: amount
            });
        }
    });

    if (globalRemaining > 1 && total > 0) {
        segments.push({
            length: (globalRemaining / total) * circumference,
            color: BRAND_PRIMARY,
            label: tHome('available_global'),
            amount: globalRemaining
        });
    }

    const activeIndex = hoveredIndex !== null ? hoveredIndex : selectedIndex;
    const hoveredItem = activeIndex !== null ? segments[activeIndex] : null;
    const arcLength = Math.PI * 40;

    return (
        <div className="relative flex flex-col items-center justify-center">
            <div className="relative w-full h-20 flex items-center justify-center overflow-hidden">
                <svg
                    height="90"
                    width="200"
                    viewBox="0 0 100 50"
                    className="transform translate-y-2"
                >
                    <defs>
                        <filter id="premium-glow" x="-20%" y="-20%" width="140%" height="140%">
                            <feGaussianBlur stdDeviation="1" result="blur" />
                            <feComposite in="SourceGraphic" in2="blur" operator="over" />
                        </filter>
                    </defs>

                    {/* Background Track - Provides the rounded frame */}
                    <path
                        d="M 10 45 A 40 40 0 0 1 90 45"
                        fill="none"
                        stroke="var(--brand-border-muted)"
                        strokeWidth="11"
                        strokeLinecap="round"
                    />

                    {!loading && (() => {
                        let accumulated = 0;
                        const segmentsWithOffsets = segments.map((seg) => {
                            const len = (seg.amount / (total || 1)) * arcLength;
                            const res = { ...seg, len, offset: -accumulated };
                            accumulated += len;
                            return res;
                        });

                        // Render in REVERSE order. 
                        // This allows 'butt' segments to mask the rounded 'internal' ends of the first/last segments.
                        return [...segmentsWithOffsets].reverse().map((seg, i) => {
                            if (seg.len <= 0) return null;

                            const originalIdx = segmentsWithOffsets.findIndex(s => s.label === seg.label && s.amount === seg.amount);

                            return (
                                <motion.path
                                    key={originalIdx}
                                    initial={{ strokeDasharray: `0 ${arcLength}` }}
                                    animate={{
                                        strokeDasharray: `${seg.len} ${arcLength}`,
                                        strokeWidth: activeIndex === originalIdx ? 14 : 11,
                                        opacity: activeIndex !== null && activeIndex !== originalIdx ? 0.4 : 1,
                                    }}
                                    transition={{ duration: 1.2, delay: (segments.length - 1 - i) * 0.05, ease: "circOut" }}
                                    d="M 10 45 A 40 40 0 0 1 90 45"
                                    fill="none"
                                    stroke={seg.color}
                                    strokeWidth="11"
                                    strokeLinecap="butt"
                                    filter={activeIndex === originalIdx ? "url(#premium-glow)" : ""}
                                    style={{ strokeDashoffset: seg.offset }}
                                    onMouseEnter={() => setHoveredIndex(originalIdx)}
                                    onMouseLeave={() => setHoveredIndex(null)}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (selectedIndex === originalIdx) {
                                            onToggleBreakdown?.();
                                        } else {
                                            setSelectedIndex(originalIdx);
                                        }
                                    }}
                                    className="cursor-pointer transition-all duration-300"
                                />
                            );
                        });
                    })()}
                </svg>

                <div className="absolute inset-x-0 bottom-0 flex flex-col items-center z-10 pointer-events-none">
                    <AnimatePresence mode="wait">
                        {hoveredItem ? (
                            <motion.div
                                key="hover"
                                initial={{ opacity: 0, scale: 0.9, y: 5 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.9, y: -5 }}
                                className="flex flex-col items-center pointer-events-auto"
                            >
                                <span className="text-[13px] font-black text-slate-800 dark:text-white uppercase leading-none tracking-tight">
                                    ${hoveredItem.amount.toLocaleString()}
                                </span>
                                <div className="flex items-center gap-1.5 mt-1.5">
                                    <span
                                        className="rounded-full border px-2 py-0.5 text-[6.5px] font-black uppercase tracking-[0.2em]"
                                        style={{
                                            color: BRAND_SECONDARY,
                                            backgroundColor: brandMix(BRAND_TERTIARY, 22),
                                            borderColor: brandMix(BRAND_SECONDARY, 12),
                                        }}
                                    >
                                        {hoveredItem.label}
                                    </span>
                                    {selectedIndex === activeIndex && (
                                        <span className="text-[5px] font-bold text-slate-400 uppercase animate-pulse">{tHome('click_for_list') || 'Click para lista'}</span>
                                    )}
                                </div>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="default"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                className="flex flex-col items-center gap-1 mb-2"
                            >
                                <div
                                    className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 shadow-sm"
                                    style={{
                                        backgroundColor: brandMix(BRAND_PRIMARY, 10),
                                        borderColor: brandMix(BRAND_SECONDARY, 10),
                                    }}
                                >
                                    <div className="w-1 h-1 rounded-full animate-pulse" style={{ backgroundColor: BRAND_PRIMARY }} />
                                    <span className="text-[7px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em]">{tHome('investment_available')}</span>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* Premium Legend */}
            <div className="flex flex-wrap justify-center gap-2 mt-4 px-6">
                {(segments.length <= 1) ? (
                    <div
                        className="max-w-[280px] rounded-2xl border px-4 py-2 text-center shadow-sm transition-all hover:scale-105"
                        style={{
                            backgroundColor: brandMix(BRAND_TERTIARY, 22),
                            borderColor: brandMix(BRAND_SECONDARY, 12),
                        }}
                    >
                        <span className="block text-[8px] font-black uppercase tracking-[0.14em] leading-[1.35]" style={{ color: BRAND_SECONDARY }}>
                            100% {tHome('no_segregation') || 'Sin Segmentación'}
                        </span>
                    </div>
                ) : (
                    segments.map((seg, i) => {
                        const pct = Math.round((seg.amount / (total || 1)) * 100);
                        if (pct <= 0) return null;
                        return (
                            <div
                                key={i}
                                onMouseEnter={() => setHoveredIndex(i)}
                                onMouseLeave={() => setHoveredIndex(null)}
                                onClick={() => {
                                    if (selectedIndex === i) {
                                        onToggleBreakdown?.();
                                    } else {
                                        setSelectedIndex(i);
                                    }
                                }}
                                className={cn(
                                    "flex items-center gap-2 px-2.5 py-1 rounded-full border shadow-sm transition-all cursor-pointer group",
                                    activeIndex === i
                                        ? "bg-slate-100 dark:bg-slate-700 border-slate-300 dark:border-slate-500 scale-110 shadow-md"
                                        : "bg-white dark:bg-slate-800/60 border-slate-100 dark:border-slate-800/50"
                                )}
                            >
                                <div
                                    className={cn(
                                        "w-1.5 h-1.5 rounded-full shrink-0 shadow-sm transition-transform group-hover:scale-125",
                                        activeIndex === i ? "animate-pulse" : ""
                                    )}
                                    style={{ backgroundColor: seg.color }}
                                />
                                <span className={cn(
                                    "text-[9px] font-black tracking-tight transition-colors",
                                    activeIndex === i ? "text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-300"
                                )}>
                                    {pct}%
                                </span>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function DashboardPage() {
    const t = useTranslations('dashboard')
    const tHome = useTranslations('dashboard.home')
    const locale = useLocale()
    const [user, setUser] = useState<Me | null>(null)
    const [stats, setStats] = useState<Stats | null>(null)
    const [loading, setLoading] = useState(true)
    const [loadingStats, setLoadingStats] = useState(true)
    const [briefOpen, setBriefOpen] = useState(false)
    const [salesReportOpen, setSalesReportOpen] = useState(false)
    const [briefExists, setBriefExists] = useState<boolean | null>(null)
    const [showBreakdown, setShowBreakdown] = useState(false)
    const [selectedAdminClient, setSelectedAdminClient] = useState<BudgetClient | null>(null)
    const [isDrilldownOpen, setIsDrilldownOpen] = useState(false)
    const [refreshTrigger, setRefreshTrigger] = useState(0)

    useEffect(() => {
        fetch('/api/auth/me')
            .then(res => res.json())
            .then(data => {
                setUser(data.user)
                setLoading(false)
            })
            .catch(() => setLoading(false))
    }, [])

    useEffect(() => {
        setLoadingStats(true)
        const url = `/api/dashboard/summary${selectedAdminClient?.id ? `?clientId=${selectedAdminClient.id}` : ''}`
        fetch(url)
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    setStats(data)
                }
                setLoadingStats(false)
            })
            .catch(() => setLoadingStats(false))
    }, [selectedAdminClient?.id, refreshTrigger])

    useEffect(() => {
        const cid = selectedAdminClient?.id || user?.companyId;
        if (!cid) {
            setBriefExists(null);
            return;
        }

        fetch(`/api/dashboard/brief?clientId=${cid}`)
            .then(res => res.json())
            .then(data => {
                setBriefExists(data.success && !!data.brief)
            })
            .catch(() => setBriefExists(false))
    }, [selectedAdminClient?.id, user?.companyId]);

    if (loading) return null

    const isAdmin = ['administrador', 'admin', 'super_admin'].includes(user?.role?.toLowerCase() || '')
    const isAgent = user?.role?.toLowerCase() === 'agente'
    const isClient = !isAdmin && !isAgent

    return (
        <DashboardLayout>
            <div className="relative min-h-full overflow-hidden bg-background">
                {/* Ambient Background Glows */}
                <div
                    className="pointer-events-none absolute left-[-10%] top-[-10%] h-[40%] w-[40%] rounded-full blur-[120px]"
                    style={{ backgroundColor: brandMix(BRAND_PRIMARY, 16) }}
                />
                <div
                    className="pointer-events-none absolute bottom-[20%] right-[-5%] h-[30%] w-[30%] rounded-full blur-[120px]"
                    style={{ backgroundColor: brandMix(BRAND_TERTIARY, 20) }}
                />

                <div className="relative z-10 mx-auto flex w-full max-w-[1500px] flex-col gap-8 px-5 py-5 pb-32 md:gap-10 md:px-8 md:py-8 xl:px-10 xl:py-10">
                    {/* Brief Notification Banner */}
                    <AnimatePresence mode="wait">
                        {briefExists === false && (
                            <motion.div
                                key="brief-notification"
                                initial={{ opacity: 0, height: 0, y: -20 }}
                                animate={{ opacity: 1, height: 'auto', y: 0 }}
                                exit={{ opacity: 0, height: 0, y: -20 }}
                                className="overflow-hidden"
                            >
                                <div
                                    onClick={() => setBriefOpen(true)}
                                    className="dashboard-accent-surface group relative flex cursor-pointer flex-col gap-4 overflow-hidden rounded-[2rem] p-5 transition-colors active:scale-[0.99] sm:flex-row sm:items-center sm:justify-between sm:px-6"
                                >
                                    <div className="relative z-10 flex items-start gap-4 text-foreground sm:items-center">
                                        <div
                                            className="dashboard-muted-surface flex h-11 w-11 items-center justify-center rounded-2xl"
                                        >
                                            <AlertCircle className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <p className="font-black text-sm tracking-tight leading-snug">
                                                {(isAdmin || isAgent)
                                                    ? (t('brief.notification_admin') || "Esta empresa aún no ha completado su Brief de Marca. Haz clic aquí para completarlo.")
                                                    : (t('brief.notification') || '¡Aún no has completado tu Brief de Marca! Haz clic aquí para comenzar.')
                                                }
                                            </p>
                                        </div>
                                    </div>
                                    <div
                                        className="dashboard-muted-surface shrink-0 rounded-2xl px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em]"
                                        style={{
                                            color: BRAND_SECONDARY,
                                        }}
                                    >
                                        {t('brief.actions.complete') || 'Completar Brief'}
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="dashboard-card group flex flex-col justify-between p-7 md:p-8 xl:p-10"
                    >
                        <div className="relative z-10 flex flex-col gap-8 md:grid md:grid-cols-[minmax(0,17rem)_1px_minmax(0,1fr)] md:items-stretch md:gap-8 lg:gap-10">
                            <div className="flex w-full flex-col justify-center gap-3 md:max-w-[17rem]">
                                <div
                                    className="dashboard-accent-surface flex h-[52px] w-full items-center gap-4 rounded-full px-6 text-[10px] font-black uppercase tracking-[0.15em]"
                                    style={{ color: BRAND_PRIMARY }}
                                >
                                    <Clock size={16} className="flex-shrink-0" />
                                    <span className="truncate">{new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
                                </div>

                                <motion.button
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => {
                                        if ((isAdmin || isAgent) && !selectedAdminClient) {
                                            setIsDrilldownOpen(true)
                                        } else {
                                            setBriefOpen(true)
                                        }
                                    }}
                                    className={cn(
                                        "flex h-[52px] w-full items-center gap-4 rounded-full border px-6 text-[10px] font-black uppercase tracking-[0.15em] text-foreground shadow-sm transition-all",
                                        briefExists === true ? "dashboard-muted-surface" : "dashboard-accent-surface"
                                    )}
                                >
                                    {briefExists === true ? <Check size={16} className="text-green-500 flex-shrink-0" /> : <FileText size={16} className="flex-shrink-0" />}
                                    <span className="truncate">
                                        {selectedAdminClient ? `${t('brief.actions.view') || 'Brief'} - ${selectedAdminClient.name}` : (briefExists === true ? (t('brief.actions.view') || 'Mi Brief') : (t('brief.actions.complete') || 'Completar Brief'))}
                                    </span>
                                </motion.button>

                                <motion.button
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    onClick={() => {
                                        if ((isAdmin || isAgent) && !selectedAdminClient) {
                                            setIsDrilldownOpen(true)
                                        } else {
                                            setSalesReportOpen(true)
                                        }
                                    }}
                                    className="flex h-[52px] w-full items-center gap-4 rounded-full border px-6 text-[10px] font-black uppercase tracking-[0.15em] shadow-sm transition-all"
                                    style={{
                                        backgroundColor: brandMix(BRAND_TERTIARY, 22),
                                        borderColor: brandMix(BRAND_SECONDARY, 14),
                                        color: BRAND_SECONDARY,
                                    }}
                                >
                                    <Target size={16} className="flex-shrink-0" />
                                    <span className="truncate">
                                        {selectedAdminClient ? `${t('sales.title')} - ${selectedAdminClient.name}` : t('sales.title')}
                                    </span>
                                </motion.button>
                            </div>

                            <div
                                className="hidden w-px self-stretch md:block"
                                style={{ background: `linear-gradient(to bottom, transparent, ${brandMix(BRAND_PRIMARY, 26)}, transparent)` }}
                            />

                            <div className="flex flex-col justify-center gap-4">
                                <h1 className="text-2xl font-black uppercase leading-[1.05] tracking-tight text-slate-900 dark:text-white md:text-3xl lg:text-4xl">
                                    {selectedAdminClient
                                        ? selectedAdminClient.name
                                        : ((isAdmin || isAgent) ? (tHome('select_company_to_manage') || 'Seleccionar la empresa a administrar') : tHome('welcome'))
                                    }
                                </h1>
                                <p className="max-w-xl text-sm font-medium leading-relaxed text-slate-500 dark:text-slate-400 md:text-base">
                                    {selectedAdminClient
                                        ? (tHome('managing_company_desc') || 'Estás gestionando el presupuesto y resultados de esta empresa.')
                                        : ((isAdmin || isAgent) ? (tHome('select_company_desc') || 'Elige una empresa para gestionar su presupuesto, brief y resultados.') : tHome('subtitle'))
                                    }
                                </p>

                                {(isAdmin || isAgent) && (
                                    <div className="pt-1 md:pt-2">
                                        <button
                                            onClick={() => setIsDrilldownOpen(true)}
                                            className={cn(
                                                "group brand-shadow-medium flex w-full max-w-[30rem] items-center justify-between gap-4 rounded-[2rem] border-2 px-6 py-4 transition-all active:scale-[0.98]",
                                                selectedAdminClient ? "dashboard-muted-surface text-foreground" : "brand-anchor"
                                            )}
                                            style={selectedAdminClient ? {
                                                borderColor: BRAND_PRIMARY,
                                            } : undefined}
                                        >
                                            <div className={cn(
                                                "rounded-xl p-2 transition-colors",
                                                selectedAdminClient ? "" : "bg-white/10 text-white"
                                            )}
                                            style={selectedAdminClient ? {
                                                backgroundColor: brandMix(BRAND_TERTIARY, 24),
                                                color: BRAND_SECONDARY,
                                            } : undefined}
                                            >
                                                <Building2 size={24} />
                                            </div>
                                            <div className="flex flex-1 flex-col items-start text-left">
                                                <span className="mb-1 text-[10px] font-black uppercase leading-none tracking-[0.2em] opacity-60">{tHome('active_company')}</span>
                                                <span className="text-xl font-black leading-none tracking-tight transition-transform group-hover:translate-x-1">
                                                    {selectedAdminClient ? selectedAdminClient.name : tHome('select_company_title')}
                                                </span>
                                            </div>
                                            <div className={cn(
                                                "flex h-10 w-10 items-center justify-center rounded-full transition-all",
                                                selectedAdminClient ? "text-white" : "bg-white/10 text-white group-hover:translate-x-1"
                                            )}
                                            style={selectedAdminClient ? { backgroundColor: BRAND_PRIMARY } : undefined}
                                            >
                                                <ChevronRight size={24} />
                                            </div>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div
                            className="absolute -bottom-10 -right-10 h-48 w-48 rounded-full blur-3xl transition-colors"
                            style={{ backgroundColor: brandMix(BRAND_TERTIARY, 18) }}
                        />
                    </motion.div>

                    {/* Metrics Section */}
                    <div className="flex flex-col gap-5 md:gap-6">
                        <div className="flex items-center gap-4 px-1">
                            <h2 className="font-mono text-xs font-black uppercase tracking-[0.3em] text-slate-400">{tHome('key_info')}</h2>
                            <div className="h-px flex-1 bg-border/70" />
                        </div>

                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
                            {/* Budget Card */}
                            {(isClient || isAdmin || isAgent) && (
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ delay: 0.1 }}
                                    className="dashboard-card group relative flex min-h-[360px] flex-col p-6 transition-all duration-500 md:min-h-[380px] md:p-7"
                                >
                                    <div className="mb-5 flex w-full items-center justify-between">
                                        <div
                                            className="flex items-center gap-3 overflow-hidden text-[10px] font-bold uppercase tracking-widest text-slate-400"
                                        >
                                            <div className="dashboard-muted-surface shrink-0 rounded-xl p-2 shadow-inner text-slate-400">
                                                <Wallet size={16} />
                                            </div>
                                            <div className="flex flex-col truncate">
                                                <span className="truncate text-slate-400">
                                                    {(isAdmin || isAgent) ? tHome('global_ads_budget') : tHome('investment_title')}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-1 flex-col">
                                        <AnimatePresence mode="wait">
                                            {!showBreakdown ? (
                                                <motion.div
                                                    key="gauge"
                                                    initial={{ opacity: 0, y: 10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, y: -10 }}
                                                    className="relative flex flex-1 flex-col items-center justify-start pt-1"
                                                >
                                                    {/* The Single Prominent Number */}
                                                    <div className="mb-1 text-center">
                                                        {loadingStats ? (
                                                            <Skeleton className="h-10 w-40 mx-auto" />
                                                        ) : (
                                                            <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tighter drop-shadow-sm leading-none">
                                                                ${(stats?.budget?.remaining || 0).toLocaleString()}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <BudgetGauge
                                                        remaining={stats?.budget?.remaining || 0}
                                                        total={stats?.budget?.total || 0}
                                                        spent={stats?.budget?.spent || 0}
                                                        loading={loadingStats}
                                                        breakdown={stats?.budget?.breakdown}
                                                        onToggleBreakdown={() => setShowBreakdown(true)}
                                                    />

                                                    {/* Minimal Total Label */}
                                                    {!loadingStats && (
                                                        <p className="mt-1 text-[8px] font-black uppercase tracking-widest text-slate-400 opacity-70">
                                                            {tHome('investment_plan')}: <span className="text-slate-600 dark:text-slate-300 font-bold">${(stats?.budget?.total || 0).toLocaleString()}</span>
                                                        </p>
                                                    )}
                                                </motion.div>
                                            ) : (
                                                <motion.div
                                                    key="breakdown"
                                                    initial={{ opacity: 0, y: 10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    exit={{ opacity: 0, y: -10 }}
                                                    className="flex-1 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-emerald-100/50"
                                                >
                                                    <div className="mt-2 space-y-2">
                                                        <p className="mb-3 px-1 text-[9px] font-black uppercase tracking-widest text-slate-400">
                                                            {tHome('segregation')}
                                                        </p>
                                                        {(stats?.budget?.breakdown || [])?.map((item: BudgetBreakdownItem, idx: number) => {
                                                            const styles = getChannelStyles(item.channel)
                                                            return (
                                                                <div
                                                                    key={idx}
                                                                    className="flex items-center justify-between rounded-2xl border p-3 transition-all"
                                                                    style={{
                                                                        backgroundColor: styles.backgroundColor,
                                                                        borderColor: styles.borderColor,
                                                                    }}
                                                                    onMouseEnter={(event) => {
                                                                        event.currentTarget.style.backgroundColor = styles.hoverBackgroundColor
                                                                    }}
                                                                    onMouseLeave={(event) => {
                                                                        event.currentTarget.style.backgroundColor = styles.backgroundColor
                                                                    }}
                                                                >
                                                                    <div className="flex items-center gap-2">
                                                                        <div
                                                                            className="h-1.5 w-1.5 rounded-full"
                                                                            style={{ backgroundColor: styles.color }}
                                                                        />
                                                                        <span className="text-[10px] font-bold text-slate-600 uppercase tracking-tight">{item.channel}</span>
                                                                    </div>
                                                                    <span className="text-[11px] font-black" style={{ color: styles.color }}>
                                                                        ${parseFloat(String(item.amount) || '0').toLocaleString()}
                                                                    </span>
                                                                </div>
                                                            )
                                                        })}
                                                        {((selectedAdminClient ? selectedAdminClient.breakdown : stats?.budget?.breakdown) || []).length === 0 && (
                                                            <div className="flex flex-col items-center justify-center py-12 text-center">
                                                                <div className="dashboard-muted-surface mb-3 flex h-10 w-10 items-center justify-center rounded-full text-slate-300">
                                                                    <Target size={20} />
                                                                </div>
                                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{tHome('no_segregation')}</p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>

                                        {/* Action Buttons Footer */}
                                        <div className="mt-auto flex items-center justify-end gap-2 border-t border-border/70 pt-4">

                                            <button
                                                onClick={() => setShowBreakdown(!showBreakdown)}
                                                className={cn(
                                                    "dashboard-muted-surface flex items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-foreground transition-all",
                                                    showBreakdown && "shadow-sm"
                                                )}
                                                style={showBreakdown ? {
                                                    backgroundColor: brandMix(BRAND_TERTIARY, 22),
                                                    borderColor: brandMix(BRAND_SECONDARY, 14),
                                                    color: BRAND_SECONDARY,
                                                } : undefined}
                                                title={showBreakdown ? tHome('view_chart') : tHome('view_channels')}
                                            >
                                                {showBreakdown ? <BarChart3 size={16} /> : <Target size={16} />}
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            )}

                            {/* Active Tickets Card */}
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.2 }}
                                className="h-full"
                            >
                                <Link href={`/${locale}/dashboard/support`} className="block h-full group">
                                    <Card className="dashboard-card flex h-full min-h-[360px] flex-col items-center justify-center gap-5 p-6 text-center transition-all duration-500 md:min-h-[380px] md:p-7">
                                        <div className="absolute top-0 right-0 p-5 opacity-10 group-hover:opacity-20 transition-opacity">
                                            <Activity size={36} className="text-primary" />
                                        </div>
                                        <div className="brand-anchor relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl text-white shadow-xl transition-transform duration-500 group-hover:scale-110">
                                            <Ticket size={28} />
                                        </div>
                                        <div className="space-y-1 relative z-10">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.25em]">{tHome('active_tickets')}</p>
                                            {loadingStats ? <Skeleton className="h-10 w-16 mx-auto" /> : <p className="text-5xl font-black text-slate-900 dark:text-white tracking-tighter drop-shadow-sm">{stats?.activeTickets || 0}</p>}
                                        </div>
                                        <div
                                            className="dashboard-accent-surface relative z-10 flex scale-90 items-center gap-2 rounded-full px-4 py-2 transition-transform duration-500 group-hover:scale-100"
                                            style={{
                                                borderColor: brandMix(BRAND_SECONDARY, 14),
                                            }}
                                        >
                                            <div className="h-2 w-2 animate-pulse rounded-full" style={{ backgroundColor: BRAND_PRIMARY }} />
                                            <span
                                                className="text-xs font-black uppercase tracking-[0.18em] text-nowrap"
                                                style={{ color: BRAND_SECONDARY }}
                                                title={`${stats?.closedTicketsCount || 0} tickets cumplidos en el mes actual`}
                                            >
                                                {loadingStats
                                                    ? tHome('live_monitor')
                                                    : `${stats?.closedTicketsRate || 0}% tickets cumplidos`}
                                            </span>
                                        </div>
                                    </Card>
                                </Link>
                            </motion.div>

                            {/* Analytics Widget (solo clientes o staff con empresa seleccionada) */}
                            {(isClient || ((isAdmin || isAgent) && selectedAdminClient)) && (
                                <div className="h-full">
                                    <AnalyticsWidget clientId={selectedAdminClient?.id || user?.companyId} />
                                </div>
                            )}

                            {/* Agenda Widget */}
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: 0.3 }}
                                className="h-full"
                            >
                                <AgendaWidget clientId={selectedAdminClient?.id || user?.companyId} />
                            </motion.div>
                        </div>
                    </div>

                    {/* Embudos y Retorno de Inversión */}
                    {(isClient || ((isAdmin || isAgent) && selectedAdminClient)) && (
                        <div className="flex flex-col gap-5 md:gap-6">
                            <div className="flex items-center gap-4 px-1">
                                <h2 className="font-mono text-xs font-black uppercase tracking-[0.3em] text-slate-400">KPIs</h2>
                                <div className="h-px flex-1 bg-border/70" />
                            </div>
                            <KpiCurrentMonthWidget clientId={selectedAdminClient?.id || user?.companyId} />
                        </div>
                    )}
                    <FunnelsSection key={`funnels-${refreshTrigger}`} clientId={selectedAdminClient?.id || user?.companyId} />

                    {/* Modules Section */}
                    <div className="flex flex-col gap-5 md:gap-6">
                        <div className="flex flex-col gap-2 px-1 md:px-2">
                            <h2 className="font-mono text-xs font-black uppercase tracking-[0.3em] text-slate-400">{tHome('news')}</h2>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">{tHome('modules_on_way')}</h3>
                        </div>

                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">

                            {/* Sales Center Card */}
                            <Link href={`/${locale}/dashboard/sales`} className="group">
                                <Card className="dashboard-card h-full min-h-[240px] p-6 transition-all duration-500 md:p-7">
                                    <div
                                        className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full blur-[40px] transition-colors"
                                        style={{ backgroundColor: brandMix(BRAND_TERTIARY, 18) }}
                                    />
                                    <div className="flex items-start justify-between mb-8 relative z-10">
                                        <div
                                            className="rounded-2xl p-4 shadow-inner transition-transform duration-500 group-hover:scale-110"
                                            style={{ backgroundColor: brandMix(BRAND_TERTIARY, 22), color: BRAND_SECONDARY }}
                                        >
                                            <DollarSign size={28} />
                                        </div>
                                        <span
                                            className="rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-[0.2em]"
                                            style={{
                                                backgroundColor: brandMix(BRAND_PRIMARY, 10),
                                                color: BRAND_SECONDARY,
                                                borderColor: brandMix(BRAND_SECONDARY, 14),
                                            }}
                                        >
                                            {tHome('coming_soon')}
                                        </span>
                                    </div>
                                    <h4 className="text-xl font-black text-slate-900 dark:text-white mb-2 tracking-tight uppercase relative z-10">{tHome('sales_title') || 'SALES CENTER'}</h4>
                                    <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed line-clamp-2 relative z-10">{tHome('sales_desc') || 'Gestión completa del ciclo de ventas, oportunidades y cierre de negocios.'}</p>
                                </Card>
                            </Link>
                        </div>
                    </div>

                    <motion.div
                        initial={{ opacity: 0, scale: 0.98 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.6 }}
                        className="group relative overflow-hidden rounded-[2.5rem] p-8 text-white shadow-2xl md:p-12"
                        style={{ backgroundColor: BRAND_SECONDARY }}
                    >
                        <div className="relative z-10 grid items-center gap-8 md:grid-cols-2 md:gap-10">
                            <div className="space-y-6">
                                <div
                                    className="inline-flex items-center gap-3 rounded-full border px-4 py-2 text-[9px] font-black uppercase tracking-widest"
                                    style={{
                                        backgroundColor: brandMix(BRAND_CANVAS, 10, BRAND_SECONDARY),
                                        color: BRAND_TERTIARY,
                                        borderColor: brandMix(BRAND_CANVAS, 10, 'transparent'),
                                    }}
                                >
                                    <span className="h-2 w-2 animate-pulse rounded-full" style={{ backgroundColor: BRAND_PRIMARY }} />
                                    {tHome('scaling_tech')}
                                </div>
                                <h2 className="text-3xl font-black uppercase italic leading-tight tracking-tight drop-shadow-lg md:text-5xl">
                                    {tHome('banner_title')}
                                </h2>
                                <p className="text-lg font-medium leading-relaxed text-slate-400/90">
                                    {tHome('banner_desc')}
                                </p>
                                <Button
                                    className="h-auto rounded-full bg-white px-8 py-6 text-base font-black text-slate-950 shadow-lg transition-transform active:scale-95 group/btn hover:bg-slate-100"
                                    onClick={() => window.open('https://growthhub.agency', '_blank')}
                                >
                                    {tHome('banner_button')}
                                    <ArrowUpRight className="ml-2 h-5 w-5 transition-transform group-hover/btn:-translate-y-1 group-hover/btn:translate-x-1" />
                                </Button>
                            </div>
                            <div className="pointer-events-none hidden justify-end opacity-20 transition-opacity group-hover:opacity-40 md:flex">
                                <Rocket className="h-64 w-64 rotate-12 text-white" />
                            </div>
                        </div>

                        {/* Abstract Blooms */}
                        <div
                            className="absolute top-[-20%] right-[-10%] h-[120%] w-[50%] rotate-12 rounded-full blur-[100px]"
                            style={{ backgroundColor: brandMix(BRAND_PRIMARY, 26, BRAND_SECONDARY) }}
                        />
                        <div
                            className="absolute bottom-[-20%] left-[-10%] h-[100%] w-[40%] -rotate-12 rounded-full blur-[100px]"
                            style={{ backgroundColor: brandMix(BRAND_TERTIARY, 18, BRAND_SECONDARY) }}
                        />
                    </motion.div>
                </div>
            </div>

            {/* Brief Modal */}
            <BriefModal
                open={briefOpen}
                onClose={() => setBriefOpen(false)}
                onSuccess={() => setBriefExists(true)}
                clientId={selectedAdminClient?.id || user?.companyId}
            />
            {/* Sales Report Modal */}
            <SalesReportModal
                open={salesReportOpen}
                onClose={() => setSalesReportOpen(false)}
                onSuccess={() => setRefreshTrigger(t => t + 1)}
                clientId={selectedAdminClient?.id || user?.companyId}
            />
            {/* Admin Drilldown Modal */}
            <AdminDrilldownModal
                open={isDrilldownOpen}
                onClose={() => setIsDrilldownOpen(false)}
                clients={stats?.budget?.clients || []}
                onSelect={(client) => {
                    setSelectedAdminClient(client)
                    setIsDrilldownOpen(false)
                }}
                selectedId={selectedAdminClient?.id}
            />
        </DashboardLayout>
    )
}


// ─── Admin Drilldown Modal ──────────────────────────────────────────────────
function AdminDrilldownModal({
    open,
    onClose,
    clients,
    onSelect,
    selectedId,
}: {
    open: boolean
    onClose: () => void
    clients: BudgetClient[]
    onSelect: (client: BudgetClient) => void
    selectedId?: string
}) {
    const tHome = useTranslations('dashboard.home')
    const [search, setSearch] = useState('')
    const filtered = (clients || [])
        .filter(c => (c.name || '').toLowerCase().includes(search.toLowerCase()))
        .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'es', { sensitivity: 'base' }))

    if (!open) return null

    return (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={onClose}
                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className="dashboard-card relative w-full max-w-md overflow-hidden rounded-[2.5rem]"
            >
                <div className="p-8 space-y-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-xl font-black uppercase tracking-tight text-foreground">
                                {selectedId ? tHome('change_company') : tHome('select_company_title')}
                            </h3>
                            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                {selectedId ? tHome('select_another_company') : tHome('inspect_budget')}
                            </p>
                        </div>
                        <button onClick={onClose} className="brand-icon-chip-soft rounded-xl p-2 transition-colors hover:text-foreground">
                            <X size={20} />
                        </button>
                    </div>

                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                            autoFocus
                            type="text"
                            placeholder={tHome('search_company') || "Buscar empresa..."}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="brand-field w-full rounded-2xl py-3 pl-12 pr-4 text-sm transition-all focus:outline-none"
                        />
                    </div>

                    <div className="max-h-[400px] overflow-y-auto pr-1 space-y-2 scrollbar-thin">
                        {/* Global Option */}
                        {!search && (
                            <button
                                onClick={() => onSelect(null)}
                                className="group flex w-full items-center justify-between rounded-2xl border p-4 transition-all"
                                style={!selectedId ? {
                                    backgroundColor: brandMix(BRAND_TERTIARY, 22),
                                    borderColor: brandMix(BRAND_SECONDARY, 14),
                                } : undefined}
                            >
                                <div className="flex items-center gap-3">
                                    <div className={cn(
                                        "brand-shadow-soft flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
                                        !selectedId ? "text-white" : "brand-icon-chip-soft"
                                    )}
                                    style={!selectedId ? { backgroundColor: BRAND_PRIMARY } : undefined}
                                    >
                                        <Globe size={20} />
                                    </div>
                                    <div className="text-left">
                                        <p className="text-sm font-black uppercase tracking-tight text-foreground">
                                            {tHome('view_global') || 'Vista general'}
                                        </p>
                                        <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{tHome('active_company_hint')}</p>
                                    </div>
                                </div>
                                {!selectedId && (
                                    <div className="brand-icon-chip-soft brand-shadow-soft flex h-8 w-8 items-center justify-center rounded-full" style={{ color: BRAND_PRIMARY }}>
                                        <Check size={16} />
                                    </div>
                                )}
                            </button>
                        )}

                        <div className="h-px bg-slate-100 my-2" />

                        {filtered.map(client => {
                            const isSelected = selectedId === client.id
                            return (
                                <button
                                    key={client.id}
                                    onClick={() => onSelect(client)}
                                    className="group flex w-full items-center justify-between rounded-2xl border p-4 transition-all"
                                    style={isSelected ? {
                                        backgroundColor: brandMix(BRAND_TERTIARY, 22),
                                        borderColor: brandMix(BRAND_SECONDARY, 14),
                                    } : undefined}
                                >
                                    <div className="flex items-center gap-3">
                                        <div className={cn(
                                            "brand-shadow-soft flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
                                            isSelected ? "text-white" : "brand-icon-chip-soft"
                                        )}
                                        style={isSelected ? { backgroundColor: BRAND_PRIMARY } : undefined}
                                        >
                                            <Building2 size={20} />
                                        </div>
                                        <div className="text-left">
                                            <p className="text-sm font-black uppercase tracking-tight text-foreground">
                                                {client.name}
                                            </p>
                                            <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{tHome('balance')}: ${client.remaining.toLocaleString()}</p>
                                        </div>
                                    </div>
                                    {isSelected ? (
                                        <div className="brand-icon-chip-soft brand-shadow-soft flex h-8 w-8 items-center justify-center rounded-full" style={{ color: BRAND_PRIMARY }}>
                                            <Check size={16} />
                                        </div>
                                    ) : (
                                        <div className="brand-icon-chip-soft brand-shadow-soft flex h-8 w-8 items-center justify-center rounded-full transition-all group-hover:text-primary">
                                            <ChevronRight size={16} />
                                        </div>
                                    )}
                                </button>
                            )
                        })}

                        {filtered.length === 0 && search && (
                            <div className="text-center py-12 space-y-3">
                                <div className="brand-icon-chip-soft mx-auto flex h-12 w-12 items-center justify-center rounded-full">
                                    <Building2 size={24} />
                                </div>
                                <p className="text-xs font-medium text-muted-foreground">{tHome('no_companies_found') || 'No se encontraron empresas'}</p>
                            </div>
                        )}
                    </div>
                </div>
            </motion.div>
        </div>
    )
}
