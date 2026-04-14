'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import DashboardLayout from '@/components/DashboardLayout'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'react-hot-toast'
import { useTranslations } from 'next-intl'
import { Check, ChevronRight, ChevronLeft, Save, Search, ChevronDown, Users } from 'lucide-react'
import { Country, City } from 'country-state-city'

// --- Types ---
interface CatalogOption {
    id: string
    name: string
    priority: number
}

interface TeamRoleOption {
    id: string
    name: string
    description?: string | null
    roleType?: 'manager' | 'associated'
    agents?: StaffOption[]
}

interface StaffOption {
    id: string
    name: string
    email?: string | null
    role?: string | null
}

// --- Constants ---
// SERVICE_COMPONENTS constant removed in favor of dynamic state

const PLATFORMS_DEFAULT = [
    'Instagram', 'Facebook', 'TikTok', 'LinkedIn', 'X',
    'Dominio Sitio Web', 'Hosting / CPanel', 'WordPress',
    'Correo Gmail', 'Google Analytics', 'Google Tag Manager',
    'Google Search Console', 'Google Ads', 'Automation Marketing'
]

// --- Helper Components (Outside main component to prevent recreation on render) ---

const InputGroup = React.memo(({ label, value, onChange, placeholder = '', type = 'text', className = '', isMoney }: any) => {
    const displayValue = isMoney
        ? (value ? Number(String(value).replace(/\D/g, '')).toLocaleString('es-CO').replace(/,/g, '.') : '')
        : (value || '')

    return (
        <div className={`space-y-2 group ${className}`}>
            <Label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition-colors group-focus-within:text-primary">
                {label}
            </Label>
            <Input
                type={isMoney ? 'text' : type}
                value={displayValue}
                onChange={(e) => {
                    if (isMoney) {
                        const rawVal = e.target.value.replace(/\D/g, '')
                        onChange(rawVal)
                    } else {
                        onChange(e.target.value)
                    }
                }}
                placeholder={placeholder}
                className="brand-field h-11 rounded-xl text-sm transition-all duration-300 shadow-sm hover:shadow-md"
            />
        </div>
    )
})
InputGroup.displayName = 'InputGroup'


const SearchableSelect = React.memo(({ label, value, onChange, options, placeholder }: any) => {
    const [isOpen, setIsOpen] = useState(false)
    const [search, setSearch] = useState('')
    const containerRef = React.useRef<HTMLDivElement>(null)

    const filteredOptions = options
        .filter((opt: any) => {
            const text = (opt.label || opt.name || '').toLowerCase()
            return text.includes(search.toLowerCase())
        })
        .sort((a: any, b: any) => {
            const getPriority = (item: any) => {
                if (typeof item === 'string') return 0;
                return item.priority || 0;
            };

            const getName = (item: any) => {
                if (typeof item === 'string') return item;
                return item.label || item.name || '';
            }

            const priorityA = getPriority(a);
            const priorityB = getPriority(b);
            const nameA = getName(a);
            const nameB = getName(b);

            if (priorityA > 0 && priorityB > 0) {
                if (priorityA !== priorityB) return priorityA - priorityB;
                return nameA.localeCompare(nameB);
            }
            if (priorityA > 0) return -1;
            if (priorityB > 0) return 1;
            return nameA.localeCompare(nameB);
        })

    React.useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setIsOpen(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    const selectedOption = options.find((opt: any) => (opt.value || opt.id || opt.name) === value)
    const displayValue = selectedOption ? (selectedOption.label || selectedOption.name) : ''

    return (
        <div className="space-y-2 group relative" ref={containerRef}>
            <Label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition-colors group-focus-within:text-primary">
                {label}
            </Label>
            <div
                onClick={() => setIsOpen(!isOpen)}
                className="brand-field flex h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-sm transition-all active:scale-[0.99] hover:shadow-md cursor-pointer"
            >
                <span className={displayValue ? 'font-medium text-foreground' : 'text-muted-foreground'}>
                    {displayValue || placeholder || 'Seleccionar...'}
                </span>
                <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
            </div>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute z-[100] mt-2 w-full overflow-hidden rounded-[1.5rem] border border-border bg-card/95 backdrop-blur-xl brand-shadow-strong"
                    >
                        <div className="border-b border-border bg-muted/40 p-2">
                            <div className="relative">
                                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                <input
                                    autoFocus
                                    placeholder="Escribe para buscar..."
                                    className="brand-field h-9 w-full rounded-lg pl-9 pr-3 text-sm transition-all focus:outline-none"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="max-h-60 overflow-y-auto p-1 custom-scrollbar">
                            {value && (
                                <div
                                    onClick={() => {
                                        onChange('')
                                        setIsOpen(false)
                                        setSearch('')
                                    }}
                                    className="mb-1 cursor-pointer rounded-lg border-b border-border px-4 py-2.5 text-xs font-bold italic uppercase tracking-widest text-muted-foreground transition-colors hover:bg-accent"
                                >
                                    — {placeholder || 'Seleccionar...'} (Limpiar) —
                                </div>
                            )}
                            {filteredOptions.length > 0 ? (
                                filteredOptions.map((opt: any, i: number) => {
                                    const optVal = opt.value || opt.id || opt.name;
                                    const optLbl = opt.label || opt.name;
                                    const isSelected = value === optVal;
                                    return (
                                        <div
                                            key={i}
                                            onClick={() => {
                                                onChange(optVal)
                                                setIsOpen(false)
                                                setSearch('')
                                            }}
                                            className={`rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${isSelected ? 'brand-primary-solid brand-shadow-soft' : 'text-foreground hover:bg-accent hover:text-primary'}`}
                                        >
                                            {optLbl}
                                        </div>
                                    )
                                })
                            ) : (
                                <div className="p-4 text-center text-xs font-bold uppercase tracking-widest text-muted-foreground">
                                    No hay resultados
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
})
SearchableSelect.displayName = 'SearchableSelect'

const SelectGroup = React.memo(({ label, value, onChange, options, selectPlaceholder }: any) => (
    <div className="space-y-2 group">
        <Label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition-colors group-focus-within:text-primary">
            {label}
        </Label>
        <div className="relative">
            <select
                value={value || ''}
                onChange={(e) => onChange(e.target.value)}
                className="brand-field h-11 w-full cursor-pointer appearance-none rounded-xl px-3 py-2 text-sm font-medium transition-all duration-300 shadow-sm hover:shadow-md focus-visible:outline-none"
            >
                <option value="">{selectPlaceholder || 'Seleccionar...'}</option>
                {options.sort((a: any, b: any) => {
                    // Helper to get priority safely
                    const getPriority = (item: any) => {
                        if (typeof item === 'string') return 0;
                        return item.priority || 0;
                    };

                    // Helper to get name/label safely for alphabetical sort
                    const getName = (item: any) => {
                        if (typeof item === 'string') return item;
                        return item.label || item.name || '';
                    }

                    const priorityA = getPriority(a);
                    const priorityB = getPriority(b);
                    const nameA = getName(a);
                    const nameB = getName(b);

                    // 1. Both have priority > 0 -> sort by priority asc
                    if (priorityA > 0 && priorityB > 0) {
                        if (priorityA !== priorityB) return priorityA - priorityB;
                        return nameA.localeCompare(nameB);
                    }

                    // 2. Only A has priority -> A comes first
                    if (priorityA > 0) return -1;

                    // 3. Only B has priority -> B comes first
                    if (priorityB > 0) return 1;

                    // 4. Neither has priority -> sort alphabetically
                    return nameA.localeCompare(nameB);

                }).map((opt: any, idx: number) => {
                    const val = opt.value ?? opt.id ?? (typeof opt === 'string' ? opt : opt.name);
                    const lbl = opt.label ?? opt.name ?? (typeof opt === 'string' ? opt : '');
                    return (
                        <option key={idx} value={val}>
                            {lbl}
                        </option>
                    );
                })}
            </select>
            <div className="pointer-events-none absolute right-3 top-3.5 text-muted-foreground">
                <svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m1 1 4 4 4-4" /></svg>
            </div>
        </div>
    </div>
))
SelectGroup.displayName = 'SelectGroup'

const SectionTitle = ({ title }: { title: string }) => (
    <div className="flex items-center gap-3 mb-6">
        <div className="h-8 w-1.5 rounded-full bg-primary brand-shadow-soft"></div>
        <h3 className="text-lg font-bold uppercase tracking-tight text-foreground">{title}</h3>
    </div>
)

// --- Main Component ---

// initialContracted removed

export default function ClientWizardVisual() {
    const t = useTranslations('newClientPage')
    const router = useRouter()

    const [catalog, setCatalog] = useState<any>({})
    const [categoryMeta, setCategoryMeta] = useState<Record<string, any>>({})
    const [countries, setCountries] = useState<{ value: string, label: string }[]>([])
    const [cities, setCities] = React.useState<{ label: string, value: string }[]>([])
    const [teamRoles, setTeamRoles] = useState<TeamRoleOption[]>([])
    const [staff, setStaff] = useState<StaffOption[]>([])
    const [dynamicTeam, setDynamicTeam] = useState<Record<string, string>>({})
    const [clientData, setClientData] = useState<any>({
        // Geographic and non-catalog fields
        country: '',
        countryIso: '',
        city: '',
        address: '',
        name: '',
        website: '',

        // Contract fields (non-catalog)
        startDate: '',
        endDate: '',
        durationDays: '',
        monthlyAmount: '',
        annualAmount: '',

        // Billing fields (non-catalog)
        reasonSocial: '',
        idNumber: '',
        companyPhone: '',
        billingEmail: '',
        totalBudget: '',
        monthlyAdsBudget: '',
        currency: 'COP',
        billingPhonePrefix: '',

        // LTV calculation fields (non-catalog)
        tipo_persona: '',
        clientType: '',
        averageTicket: '',
        purchaseRecurrence: '',
        customerLifetimeYears: '',
        ltv: 0,

        // Contact objects (non-catalog)
        primaryContact: {
            name: '',
            charge: '',
            role: '',
            phone: '',
            prefix: '',
            email: '',
            type: '',
            nivel: '',
            city: ''
        },
        secondaryContact: {
            name: '',
            charge: '',
            role: '',
            phone: '',
            prefix: '',
            email: '',
            type: '',
            nivel: '',
            city: ''
        },

        // Brand manual (non-catalog)
        brandManual: 'no',

        // Platforms (non-catalog)
        platforms: PLATFORMS_DEFAULT.map(p => ({
            name: p,
            user: '',
            password: '',
            email: ''
        })),

        // Service components (separate system)
        contractedComponents: {}

        // NOTE: All catalog categories (clientType, sector, nature, planType, objective,
        // potential, size, source, automationTool, crmTool, ecommercePlatform,
        // serviceTechnology, audiovisual, etc.) are NOT initialized here.
        // They are dynamically rendered and managed based on catalog_category_meta.
    })

    React.useEffect(() => {
        // Cargar países
        const allCountries = Country.getAllCountries().map((c: any) => ({ label: c.name.toUpperCase(), value: c.isoCode }))
            .sort((a, b) => a.label.localeCompare(b.label))
        setCountries(allCountries)

        // Cargar catálogo
        fetch('/api/catalog/all')
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    const sortedCatalog: Record<string, CatalogOption[]> = {};
                    // Use API sorting (Priority > 0 first, then Alpha)
                    Object.keys(data.catalog).forEach(key => {
                        sortedCatalog[key] = data.catalog[key];
                    });
                    setCatalog(sortedCatalog)

                    // Auto-init platforms if they are empty in clientData
                    if (sortedCatalog.platform && sortedCatalog.platform.length > 0) {
                        setClientData((prev: any) => ({
                            ...prev,
                            platforms: sortedCatalog.platform.map(p => ({
                                name: p.name,
                                user: '',
                                password: '',
                                email: ''
                            }))
                        }))
                    }
                }
            })
            .catch(err => console.error('Error fetching catalog:', err))

        // Cargar metadata de categorías para wizard dinámico
        fetch('/api/admin/catalog-categories')
            .then(res => res.json())
            .then(data => {
                if (data.success && data.categories) {
                    const metaMap: Record<string, any> = {}
                    data.categories.forEach((cat: any) => {
                        metaMap[cat.category_id] = cat
                    })
                    setCategoryMeta(metaMap)
                }
            })
            .catch(err => console.error('Error fetching category meta:', err))
    }, [])

    React.useEffect(() => {
        fetch('/api/admin/users')
            .then(res => res.json())
            .then((data) => {
                if (Array.isArray(data?.users)) {
                    const teamMembers = data.users.filter((u: any) =>
                        ['admin', 'administrador', 'agente', 'agency_admin', 'company_admin', 'agent'].includes(String(u.role).toLowerCase())
                    )

                    setStaff(teamMembers.sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '')))
                }
            })
            .catch(err => console.error('Error fetching team users:', err))
    }, [])

    React.useEffect(() => {
        const calculateRequiredRoles = async () => {
            const selectedComponentNames = Object.entries(clientData.contractedComponents || {})
                .filter(([_, isSelected]) => Boolean(isSelected))
                .map(([name]) => name)

            if (selectedComponentNames.length === 0) {
                setTeamRoles([])
                setDynamicTeam({})
                return
            }

            try {
                const res = await fetch('/api/admin/components/required-roles', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ componentNames: selectedComponentNames })
                })

                if (!res.ok) {
                    throw new Error('Failed to calculate required roles')
                }

                const data = await res.json()
                const roles = Array.isArray(data?.roles) ? data.roles : []
                const allowedRoleIds = new Set(
                    roles.map((role: any) => String(role.id).trim().toLowerCase())
                )

                setTeamRoles(roles)
                setDynamicTeam((prev) => {
                    const next: Record<string, string> = {}
                    Object.entries(prev).forEach(([roleId, userId]) => {
                        if (allowedRoleIds.has(roleId)) {
                            next[roleId] = userId
                        }
                    })
                    return next
                })
            } catch (err) {
                console.error('Error calculating required roles:', err)
                setTeamRoles([])
            }
        }

        void calculateRequiredRoles()
    }, [clientData.contractedComponents])

    // Helper for component selection
    const ServiceComponentButton = ({ name, active, onClick }: { name: string, active: boolean, onClick: () => void }) => (
        <button
            type="button"
            onClick={onClick}
            className={`group flex items-center justify-between rounded-xl border p-4 transition-all duration-300 ${active
                ? 'brand-primary-soft border-primary/30 brand-shadow-soft'
                : 'bg-card border-border hover:border-primary/30 hover:shadow-sm'
                }`}
        >
            <span className={`text-left text-[12px] font-bold uppercase tracking-wide transition-colors ${active ? 'text-foreground' : 'text-muted-foreground group-hover:text-primary'}`}>
                {name}
            </span>
            <div className={`flex h-5 w-5 items-center justify-center rounded-lg border transition-all ${active
                ? 'brand-primary-solid border-primary'
                : 'bg-card border-border group-hover:border-primary/30'
                }`}>
                {active && <Check size={12} strokeWidth={4} />}
            </div>
        </button>
    )

    const STEPS = [
        { id: 1, title: t('steps.step1'), subtitle: '' },
        { id: 2, title: t('steps.step2'), subtitle: '' },
        { id: 3, title: t('steps.step3'), subtitle: '' },
        { id: 4, title: t('steps.step4'), subtitle: '' },
        { id: 5, title: t('steps.step5'), subtitle: t('steps.step5Subtitle') || '' },
        { id: 6, title: t('steps.step6'), subtitle: t('steps.step6Subtitle') || '' },
    ]

    const stepPillClassName = 'rounded-full border border-primary/20 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest brand-primary-soft brand-shadow-soft'
    const sectionCardClassName = 'rounded-[2rem] border border-border bg-card p-6 md:p-8 brand-shadow-soft'
    const sectionMutedClassName = 'rounded-[2rem] border border-border bg-muted/20 p-6 md:p-8'
    const sectionLeadClassName = 'mb-6 flex items-center gap-3'
    const sectionRailClassName = 'h-6 w-2 rounded-full bg-primary brand-shadow-soft'
    const sectionEyebrowClassName = 'block text-[10px] font-bold uppercase tracking-widest text-primary'
    const sectionHeadingClassName = 'text-lg font-black uppercase tracking-tight text-foreground'

    // Renderizar campo dinámicamente según metadata de categoría
    const renderDynamicField = (categoryId: string) => {
        const meta = categoryMeta[categoryId]
        if (!meta || meta.active === false) return null

        const options = catalog[categoryId] || []
        const value = clientData[categoryId] || ''
        const label = meta.label || categoryId.toUpperCase()

        return (
            <SelectGroup
                key={categoryId}
                label={label}
                value={value}
                onChange={(v: string) => updateField(categoryId, v)}
                options={options}
                selectPlaceholder={t('select')}
            />
        )
    }

    // Renderizar todos los campos de un paso
    const renderStepFields = (stepNumber: number) => {
        // Categories that are already integrated specially in the form and should not be rendered dynamically
        const EXCLUDED_FROM_DYNAMIC = [
            'currency',        // Step 3: integrated with monthlyAmount field
            'contact_type',    // Step 2: integrated in contact forms
            'nivel_contacto',  // Step 2: integrated in contact forms (nivel field)
            'external_role',   // Step 2: integrated in contact forms (role field)
            'external_charge',
            'internal_role',
            'phone_prefix',    // Step 2: integrated in phone input components
            'id_type',         // Step 2: integrated in accounting info section
            'internal_role',   // Step 2: may be used elsewhere, avoid duplication
            'client_type', 'tipo_persona', 'sector', 'nature', 'potential', 'size', 'source'
        ]

        const categoriesInStep = Object.keys(categoryMeta)
            .filter(catId => {
                // Exclude specially-integrated fields
                if (EXCLUDED_FROM_DYNAMIC.includes(catId)) return false

                // Only include active categories for this wizard step
                return categoryMeta[catId].wizard_step === stepNumber && categoryMeta[catId].active !== false
            })
            .sort((a, b) => (categoryMeta[a].priority || 0) - (categoryMeta[b].priority || 0))

        return categoriesInStep.map(catId => renderDynamicField(catId))
    }

    // Renderizar campos dinámicos dentro de un rango de prioridades específico
    const renderFieldsByPriority = (stepNumber: number, minPriority: number, maxPriority: number) => {
        const EXCLUDED_FROM_DYNAMIC = [
            'currency', 'contact_type', 'nivel_contacto', 'external_role', 'phone_prefix', 'id_type', 'internal_role',
            'client_type', 'tipo_persona', 'sector', 'nature', 'potential', 'size', 'source'
        ]

        const categoriesInRange = Object.keys(categoryMeta)
            .filter(catId => {
                if (EXCLUDED_FROM_DYNAMIC.includes(catId)) return false
                const meta = categoryMeta[catId]
                if (!meta || meta.wizard_step !== stepNumber || meta.active === false) return false
                const priority = meta.priority || 0
                return priority >= minPriority && priority <= maxPriority
            })
            .sort((a, b) => (categoryMeta[a].priority || 0) - (categoryMeta[b].priority || 0))

        return categoriesInRange.map(catId => renderDynamicField(catId))
    }

    const [step, setStep] = useState(1)
    const [searchTerm, setSearchTerm] = useState('')
    const [brandManualFile, setBrandManualFile] = useState<File | null>(null)
    const totalSteps = STEPS.length
    const [loading, setLoading] = useState(false)
    const [serviceComponents, setServiceComponents] = useState<any[]>([])

    React.useEffect(() => {
        fetch('/api/admin/service-components?seed=true')
            .then(res => res.json())
            .then(data => {
                if (data.success && data.components) {
                    setServiceComponents(data.components)
                }
            })
            .catch(err => console.error(err))
    }, [])

    const toggleFunction = (funcName: string, value: boolean) => {
        const current = { ...clientData.contractedComponents }
        const func = serviceComponents.find((f: any) => f.function === funcName)
        if (func) {
            func.categories.forEach((cat: any) => {
                cat.subcategories.forEach((sub: any) => {
                    sub.components.forEach((comp: any) => {
                        current[comp.name] = value
                    })
                })
            })
            updateField('contractedComponents', current)
        }
    }

    const selectedCount = Object.values(clientData.contractedComponents || {}).filter(v => !!v).length
    const totalCount = serviceComponents.reduce((acc: number, func: any) =>
        acc + func.categories.reduce((acc2: number, cat: any) =>
            acc2 + cat.subcategories.reduce((acc3: number, sub: any) => acc3 + sub.components.length, 0)
            , 0)
        , 0)


    const updateField = (field: string, value: any) => {
        setClientData((prev: any) => ({ ...prev, [field]: value }))
    }

    const updateTeamAssignment = (roleId: string, userId: string) => {
        const normalizedRoleId = String(roleId).trim().toLowerCase()
        setDynamicTeam((prev) => {
            const next = { ...prev }
            if (userId) next[normalizedRoleId] = userId
            else delete next[normalizedRoleId]
            return next
        })
    }

    const handleCountryChange = (isoCode: string) => {
        const countryObj = Country.getCountryByCode(isoCode)
        const countryName = countryObj?.name?.toUpperCase() || ''

        updateField('country', countryName)
        updateField('countryIso', isoCode)
        updateField('city', '')

        if (isoCode) {
            const countryCities = City.getCitiesOfCountry(isoCode) || []
            setCities(countryCities.map(c => ({ label: c.name.toUpperCase(), value: c.name.toUpperCase() })).sort((a, b) => a.label.localeCompare(b.label)))
        } else {
            setCities([])
        }
    }

    React.useEffect(() => {
        if (clientData.countryIso && cities.length === 0) {
            const countryCities = City.getCitiesOfCountry(clientData.countryIso) || []
            setCities(countryCities.map(c => ({ label: c.name.toUpperCase(), value: c.name.toUpperCase() })).sort((a, b) => a.label.localeCompare(b.label)))
        }
    }, [clientData.countryIso])

    React.useEffect(() => {
        if (clientData.startDate && clientData.endDate) {
            const start = new Date(clientData.startDate)
            const end = new Date(clientData.endDate)
            if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
                const diffTime = Math.abs(end.getTime() - start.getTime())
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
                if (clientData.durationDays !== diffDays) {
                    updateField('durationDays', diffDays)
                }
            }
        }
    }, [clientData.startDate, clientData.endDate, clientData.durationDays])

    React.useEffect(() => {
        const t = parseFloat(clientData.averageTicket) || 0
        const r = parseFloat(clientData.purchaseRecurrence) || 0
        const l = parseFloat(clientData.customerLifetimeYears) || 0
        const calculatedLtv = t * r * l
        if (clientData.ltv !== calculatedLtv) {
            updateField('ltv', calculatedLtv)
        }
    }, [clientData.averageTicket, clientData.purchaseRecurrence, clientData.customerLifetimeYears])

    const updateContact = (type: 'primaryContact' | 'secondaryContact', field: string, value: string) => {
        setClientData((prev: any) => ({
            ...prev,
            [type]: { ...prev[type], [field]: value }
        }))
    }

    const updatePlatform = (index: number, field: string, value: string) => {
        const newPlatforms = [...clientData.platforms]
        newPlatforms[index] = { ...newPlatforms[index], [field]: value }
        updateField('platforms', newPlatforms)
    }

    const nextStep = () => setStep((s) => Math.min(s + 1, totalSteps))
    const prevStep = () => setStep((s) => Math.max(s - 1, 1))

    const handleSubmit = async () => {
        try {
            setLoading(true)

            // Validate required fields
            if (!clientData.name || (!clientData.clientType && !clientData.tipo_persona)) {
                toast.error(t('messages.missingFields'))
                setLoading(false)
                return
            }

            // Validate email format for at least one email that creates a user:
            // 1. billingEmail (Información Contable)
            // 2. primaryContact.email (Contacto Primario)
            // 3. secondaryContact.email (Contacto Secundario)
            const billingEmail = clientData.billingEmail?.trim()
            const primaryEmail = clientData.primaryContact?.email?.trim()
            const secondaryEmail = clientData.secondaryContact?.email?.trim()

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
            const billingEmailValid = billingEmail && emailRegex.test(billingEmail)
            const primaryEmailValid = primaryEmail && emailRegex.test(primaryEmail)
            const secondaryEmailValid = secondaryEmail && emailRegex.test(secondaryEmail)

            if (!billingEmailValid && !primaryEmailValid && !secondaryEmailValid) {
                toast.error('⚠️ Debes proporcionar al menos un email válido en "Información Contable", "Contacto Primario" o "Contacto Secundario" para crear los usuarios.')
                setLoading(false)
                return
            }

            toast.loading(t('messages.creating'), { id: 'save-client' })

            const teamAssignmentsArray = teamRoles
                .map((role) => ({
                    roleId: role.id,
                    userId: dynamicTeam[String(role.id).trim().toLowerCase()] || ''
                }))
                .filter((assignment) => !!assignment.userId)

            const response = await fetch('/api/admin/clients', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...clientData,
                    team_assignments: dynamicTeam,
                    team_assignments_array: teamAssignmentsArray
                })
            })

            const result = await response.json()

            if (!response.ok) {
                throw new Error(result.error || 'Error al crear cliente')
            }

            // Upload brand manual if provided
            if (brandManualFile && clientData.brandManual === 'si') {
                try {
                    const formData = new FormData()
                    formData.append('file', brandManualFile)

                    const uploadRes = await fetch(`/api/admin/clients/${result.client.id}/upload-manual`, {
                        method: 'POST',
                        body: formData
                    })

                    if (!uploadRes.ok) {
                        const errorData = await uploadRes.json()
                        console.warn('⚠️ Error al subir manual de marca:', errorData.error)
                        // Don't fail the whole process if upload fails
                    }
                } catch (err: any) {
                    console.warn('⚠️ Error subiendo manual:', err)
                    // Don't fail the whole process if upload fails
                }
            }

            // Check if at least one contact was created
            if (result.contactsCreated === 0 && (billingEmail || primaryEmail || secondaryEmail)) {
                toast('⚠️ Cliente creado pero ningún contacto/usuario se registró. Verifica los emails.', { id: 'save-client', icon: '⚠️' })
            } else if (result.contactsCreated > 0) {
                toast.success(`✅ Cliente creado. ${result.contactsCreated} usuario(s) registrado(s)`, { id: 'save-client' })
            } else {
                toast.success(t('messages.createSuccess'), { id: 'save-client' })
            }

            setTimeout(() => {
                router.push('/dashboard/clients')
            }, 2000)

        } catch (error: any) {
            console.error('Submit error:', error)
            toast.error(error.message || t('messages.createError'), { id: 'save-client' })
        } finally {
            setLoading(false)
        }
    }


    return (
        <DashboardLayout>
            <div className="min-h-screen bg-background p-4 font-sans text-foreground md:p-8">
                <div className="max-w-5xl mx-auto space-y-8">

                    {/* Header */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div>
                            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
                                {t('title')}
                            </h1>
                            <p className="mt-1 text-xs font-bold uppercase tracking-widest text-muted-foreground">{t('subTitle')}</p>
                        </div>

                        {/* Steps Indicator */}
                        <div className="flex items-center gap-1 rounded-full border border-border bg-card p-1.5 brand-shadow-soft">
                            {STEPS.map((s) => {
                                const isActive = step === s.id;
                                const isCompleted = step > s.id;
                                return (
                                    <div
                                        key={s.id}
                                        onClick={() => setStep(s.id)}
                                        className={`relative flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 transition-all duration-300 ${isActive ? 'brand-primary-solid brand-shadow-soft scale-105' : isCompleted ? 'bg-emerald-50 text-emerald-700' : 'text-muted-foreground hover:text-foreground'}`}
                                    >
                                        <div className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black ${isActive ? 'bg-primary-foreground/90 text-primary' : isCompleted ? 'bg-emerald-500 text-white' : 'bg-muted text-muted-foreground'}`}>
                                            {isCompleted ? <Check size={12} strokeWidth={4} /> : s.id}
                                        </div>
                                        <span className="hidden text-[10px] font-bold uppercase tracking-wide md:inline-block">{s.title}</span>
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    <div className="flex items-center justify-between px-2">
                        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">
                            Paso <span className="text-primary">{step}</span> de {totalSteps} — <span className="text-foreground">{STEPS[step - 1].subtitle}</span>
                        </p>
                    </div>

                    <Card className="dashboard-card rounded-[2rem] border-border">

                        {/* Smooth Progress Bar */}
                        <div className="h-1 w-full overflow-hidden rounded-t-[2rem] bg-muted/60">
                            <motion.div
                                className="h-full"
                                style={{
                                    background: 'linear-gradient(to right, var(--brand-primary), var(--brand-secondary))'
                                }}
                                initial={{ width: 0 }}
                                animate={{ width: `${(step / totalSteps) * 100}%` }}
                                transition={{ duration: 0.5, ease: "easeInOut" }}
                            />
                        </div>

                        <CardContent className="p-0 text-foreground">
                            <div className="p-6 md:p-8">
                                <AnimatePresence mode="wait">
                                    <motion.div
                                        key={step}
                                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: -10, scale: 0.98 }}
                                        transition={{ duration: 0.3, ease: "easeOut" }}
                                    >

                                        {/* STEP 1: INFORMACIÓN BÁSICA */}
                                        {step === 1 && (
                                            <div className="space-y-6">
                                                <div className="flex items-center justify-between mb-2">
                                                    <SectionTitle title={t('sections.generalInfo')} />
                                                    <span className={stepPillClassName}>Paso 1 / {totalSteps}</span>
                                                </div>
                                                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                                                    {/* 1. Nombre del cliente */}
                                                    {/* 1. Marca y Razón Social */}
                                                    <div className="md:col-span-1">
                                                        <InputGroup
                                                            label="MARCA"
                                                            value={clientData.name}
                                                            onChange={(v: string) => updateField('name', v)}
                                                            placeholder="Ej: Google"
                                                        />
                                                    </div>
                                                    <div className="md:col-span-1">
                                                        <InputGroup
                                                            label="RAZÓN SOCIAL"
                                                            value={clientData.reasonSocial}
                                                            onChange={(v: string) => updateField('reasonSocial', v)}
                                                            placeholder="Ej: Google Colombia S.A.S."
                                                        />
                                                    </div>

                                                    {/* 2. Campos dinámicos priority 1-3 (TIPO DE CLIENTE, SECTOR, NATURALEZA) */}
                                                    <SelectGroup
                                                        label="TIPO DE CLIENTE"
                                                        value={clientData.clientType}
                                                        onChange={(v: string) => updateField('clientType', v)}
                                                        options={catalog.client_type || []}
                                                        selectPlaceholder={t('select')}
                                                    />
                                                    <SelectGroup
                                                        label="SECTOR DEL CLIENTE"
                                                        value={clientData.sector}
                                                        onChange={(v: string) => updateField('sector', v)}
                                                        options={catalog.sector || []}
                                                        selectPlaceholder={t('select')}
                                                    />
                                                    <SelectGroup
                                                        label="NATURALEZA DEL CLIENTE"
                                                        value={clientData.nature}
                                                        onChange={(v: string) => updateField('nature', v)}
                                                        options={catalog.nature || []}
                                                        selectPlaceholder={t('select')}
                                                    />

                                                    {/* Geographic Data */}
                                                    <SearchableSelect
                                                        label="PAÍS DEL CLIENTE (CASA MATRIZ)"
                                                        value={clientData.countryIso}
                                                        onChange={handleCountryChange}
                                                        options={countries}
                                                        placeholder={t('select')}
                                                    />
                                                    <SearchableSelect
                                                        label="CIUDAD DEL CLIENTE (CASA MATRIZ)"
                                                        value={clientData.city}
                                                        onChange={(v: string) => updateField('city', v)}
                                                        options={cities}
                                                        placeholder={clientData.countryIso ? "Seleccionar ciudad..." : "Primero el país"}
                                                    />
                                                    <div className="md:col-span-2">
                                                        <InputGroup
                                                            label="DIRECCIÓN FÍSICA CLIENTE"
                                                            value={clientData.address}
                                                            onChange={(v: string) => updateField('address', v)}
                                                        />
                                                    </div>


                                                    {/* 4. Campos dinámicos priority 4-6 (POTENCIAL, TAMAÑO, FUENTE) */}
                                                    <SelectGroup
                                                        label="POTENCIAL DEL CLIENTE"
                                                        value={clientData.potential || clientData.tier}
                                                        onChange={(v: string) => {
                                                            updateField('potential', v)
                                                            updateField('tier', v)
                                                        }}
                                                        options={catalog.tier || catalog.potential || []}
                                                        selectPlaceholder={t('select')}
                                                    />
                                                    <SelectGroup
                                                        label="TAMAÑO DEL CLIENTE"
                                                        value={clientData.size}
                                                        onChange={(v: string) => updateField('size', v)}
                                                        options={catalog.size || []}
                                                        selectPlaceholder={t('select')}
                                                    />
                                                    <SelectGroup
                                                        label="FUENTE DEL NEGOCIO (CANAL)"
                                                        value={clientData.source}
                                                        onChange={(v: string) => updateField('source', v)}
                                                        options={catalog.source || []}
                                                        selectPlaceholder={t('select')}
                                                    />

                                                    {/* 5. Sitio Web */}
                                                    <InputGroup
                                                        label="SITIO WEB"
                                                        value={clientData.website}
                                                        onChange={(v: string) => updateField('website', v)}
                                                        placeholder={t('placeholders.website') || "https://example.com"}
                                                    />


                                                    {/* 7. Campos dinámicos priority 7+ (PLAN_TYPE, OBJECTIVE y nuevos) */}
                                                    {renderFieldsByPriority(1, 7, 999)}
                                                </div>
                                            </div>
                                        )}

                                        {/* STEP 2: INFORMACIÓN COMERCIAL & TECNOLÓGICA */}
                                        {step === 2 && (
                                            <div className="space-y-8">
                                                <div className="flex items-center justify-between mb-2">
                                                    <SectionTitle title={t('sections.commercialInfo')} />
                                                    <span className={stepPillClassName}>Paso 2 / {totalSteps}</span>
                                                </div>

                                                {/* 1. INFORMACIÓN CONTABLE */}
                                                <div className={sectionMutedClassName}>
                                                    <div className={sectionLeadClassName}>
                                                        <div className={sectionRailClassName} />
                                                        <div>
                                                            <span className={sectionEyebrowClassName}>Información</span>
                                                            <h3 className={sectionHeadingClassName}>CONTABLE DEL CLIENTE</h3>
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-x-6 gap-y-6 md:grid-cols-2">
                                                        <SelectGroup
                                                            label="TIPO PERSONA"
                                                            value={clientData.tipo_persona || clientData.clientType}
                                                            onChange={(v: string) => updateField('tipo_persona', v)}
                                                            options={catalog.tipo_persona || []}
                                                            selectPlaceholder={t('select')}
                                                        />
                                                        <InputGroup
                                                            label="RAZÓN SOCIAL"
                                                            value={clientData.reasonSocial}
                                                            onChange={(v: string) => updateField('reasonSocial', v)}
                                                            placeholder="ACME SAS"
                                                        />
                                                        <SelectGroup
                                                            label="TIPO DE IDENTIFICACIÓN"
                                                            value={clientData.idType}
                                                            onChange={(v: string) => updateField('idType', v)}
                                                            options={catalog.id_type || []}
                                                            selectPlaceholder={t('select')}
                                                        />
                                                        <InputGroup
                                                            label="NÚMERO DE IDENTIFICACIÓN"
                                                            value={clientData.idNumber}
                                                            onChange={(v: string) => updateField('idNumber', v)}
                                                        />
                                                        <InputGroup
                                                            label="DIRECCIÓN FÍSICA CLIENTE"
                                                            value={clientData.address}
                                                            onChange={(v: string) => updateField('address', v)}
                                                            placeholder="Calle 123..."
                                                        />
                                                        <InputGroup
                                                            label="TELÉFONO DEL CLIENTE DE FACTURACIÓN (CELULAR)"
                                                            value={clientData.billingPhone}
                                                            onChange={(v: string) => updateField('billingPhone', v)}
                                                            placeholder="..."
                                                        />
                                                        <SearchableSelect
                                                            label="CIUDAD"
                                                            value={clientData.city}
                                                            onChange={(v: string) => updateField('city', v)}
                                                            options={cities}
                                                            placeholder="Seleccionar..."
                                                        />
                                                        <SearchableSelect
                                                            label="PAÍS"
                                                            value={clientData.countryIso}
                                                            onChange={handleCountryChange}
                                                            options={countries}
                                                            placeholder="Seleccionar..."
                                                        />
                                                        <InputGroup
                                                            label="DIRECCIÓN CORREO ELECTRÓNICO PARA FACTURACIÓN"
                                                            type="email"
                                                            value={clientData.billingEmail}
                                                            onChange={(v: string) => updateField('billingEmail', v)}
                                                            className="md:col-span-2"
                                                        />
                                                    </div>
                                                </div>

                                                {/* 2. CONTACTO PRIMARIO */}
                                                <div className={sectionCardClassName}>
                                                    <div className={`${sectionLeadClassName} mb-8`}>
                                                        <div className={sectionRailClassName} />
                                                        <div>
                                                            <span className={sectionEyebrowClassName}>Información</span>
                                                            <h3 className={sectionHeadingClassName}>CONTACTO CLAVE - PRIMARIO</h3>
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                                                        <InputGroup
                                                            label="NOMBRE Y APELLIDO"
                                                            value={clientData.primaryContact.name}
                                                            onChange={(v: string) => updateContact('primaryContact', 'name', v)}
                                                        />
                                                        <SelectGroup
                                                            label="CARGO"
                                                            value={clientData.primaryContact.role}
                                                            onChange={(v: string) => updateContact('primaryContact', 'role', v)}
                                                            options={catalog.external_role || []}
                                                            selectPlaceholder={t('select')}
                                                        />
                                                        <InputGroup
                                                            label="TELÉFONO DEL CONTACTO (CELULAR)"
                                                            value={clientData.primaryContact.phone}
                                                            onChange={(v: string) => updateContact('primaryContact', 'phone', v)}
                                                        />
                                                        <InputGroup
                                                            label="DIRECCIÓN DE CORREO ELECTRÓNICO"
                                                            value={clientData.primaryContact.email}
                                                            onChange={(v: string) => updateContact('primaryContact', 'email', v)}
                                                        />
                                                        <SelectGroup
                                                            label="TIPO DE CONTACTO"
                                                            value={clientData.primaryContact.type}
                                                            onChange={(v: string) => updateContact('primaryContact', 'type', v)}
                                                            options={catalog.contact_type || []}
                                                            selectPlaceholder={t('select')}
                                                        />
                                                        <SelectGroup
                                                            label="NIVEL DE CONTACTO"
                                                            value={clientData.primaryContact.nivel}
                                                            onChange={(v: string) => updateContact('primaryContact', 'nivel', v)}
                                                            options={catalog.nivel_contacto || []}
                                                            selectPlaceholder={t('select')}
                                                        />
                                                        <SearchableSelect
                                                            label="CIUDAD DE UBICACIÓN DEL CONTACTO"
                                                            value={clientData.primaryContact.city}
                                                            onChange={(v: string) => updateContact('primaryContact', 'city', v)}
                                                            options={cities}
                                                            placeholder="Seleccionar ciudad..."
                                                        />
                                                    </div>
                                                </div>

                                                {/* 4. CONTACTO SECUNDARIO */}
                                                <div className={`${sectionCardClassName} transition-all hover:shadow-lg`}>
                                                    <div className={`${sectionLeadClassName} mb-8`}>
                                                        <div className={sectionRailClassName} />
                                                        <div>
                                                            <span className={sectionEyebrowClassName}>Información</span>
                                                            <h3 className={sectionHeadingClassName}>CONTACTO CLAVE - SECUNDARIO</h3>
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                                                        <InputGroup
                                                            label="NOMBRE Y APELLIDO"
                                                            value={clientData.secondaryContact.name}
                                                            onChange={(v: string) => updateContact('secondaryContact', 'name', v)}
                                                        />
                                                        <SelectGroup
                                                            label="CARGO"
                                                            value={clientData.secondaryContact.role}
                                                            onChange={(v: string) => updateContact('secondaryContact', 'role', v)}
                                                            options={catalog.external_role || []}
                                                            selectPlaceholder={t('select')}
                                                        />
                                                        <InputGroup
                                                            label="TELÉFONO DEL CONTACTO (CELULAR)"
                                                            value={clientData.secondaryContact.phone}
                                                            onChange={(v: string) => updateContact('secondaryContact', 'phone', v)}
                                                        />
                                                        <InputGroup
                                                            label="DIRECCIÓN DE CORREO ELECTRÓNICO"
                                                            value={clientData.secondaryContact.email}
                                                            onChange={(v: string) => updateContact('secondaryContact', 'email', v)}
                                                        />
                                                        <SelectGroup
                                                            label="TIPO DE CONTACTO"
                                                            value={clientData.secondaryContact.type}
                                                            onChange={(v: string) => updateContact('secondaryContact', 'type', v)}
                                                            options={catalog.contact_type || []}
                                                            selectPlaceholder={t('select')}
                                                        />
                                                        <SelectGroup
                                                            label="NIVEL DE CONTACTO"
                                                            value={clientData.secondaryContact.nivel}
                                                            onChange={(v: string) => updateContact('secondaryContact', 'nivel', v)}
                                                            options={catalog.nivel_contacto || []}
                                                            selectPlaceholder={t('select')}
                                                        />
                                                        <SearchableSelect
                                                            label="CIUDAD DE UBICACIÓN DEL CONTACTO"
                                                            value={clientData.secondaryContact.city}
                                                            onChange={(v: string) => updateContact('secondaryContact', 'city', v)}
                                                            options={cities}
                                                            placeholder="Seleccionar ciudad..."
                                                        />
                                                    </div>
                                                </div>

                                                {/* Dynamic catalog category fields for Step 2 */}
                                                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                                                    {renderStepFields(2)}
                                                </div>
                                            </div>
                                        )}

                                        {/* STEP 3: INFORMACIÓN CONTRACTUAL */}
                                        {step === 3 && (
                                            <div className="space-y-6">
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="flex items-center gap-3">
                                                        <div className={sectionRailClassName} />
                                                        <div>
                                                            <span className={sectionEyebrowClassName}>Información</span>
                                                            <h3 className={sectionHeadingClassName}>ACUERDO CONTRACTUAL</h3>
                                                        </div>
                                                    </div>
                                                    <span className={stepPillClassName}>Paso 3 / {totalSteps}</span>
                                                </div>
                                                <div className={sectionMutedClassName}>
                                                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                                                        <InputGroup
                                                            label="FECHA DE INICIO DE CONTRATO / SUSCRIPCIÓN"
                                                            type="date"
                                                            value={clientData.startDate}
                                                            onChange={(v: string) => updateField('startDate', v)}
                                                        />
                                                        <InputGroup
                                                            label="FECHA FINALIZACIÓN DE CONTRATO / SUSCRIPCIÓN"
                                                            type="date"
                                                            value={clientData.endDate}
                                                            onChange={(v: string) => updateField('endDate', v)}
                                                        />
                                                        <div className="space-y-2 group">
                                                            <Label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition-colors group-focus-within:text-primary">DURACIÓN DEL CONTRATO / SUSCRIPCIÓN (DÍAS)</Label>
                                                            <Input
                                                                type="number"
                                                                value={clientData.durationDays}
                                                                readOnly
                                                                className="h-11 cursor-not-allowed rounded-xl border-border bg-muted font-medium text-muted-foreground"
                                                                placeholder="..."
                                                            />
                                                        </div>
                                                        <div className="space-y-2 group md:col-span-2">
                                                            <Label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition-colors group-focus-within:text-primary">PAGO MENSUAL NETO (ANTES DE IMPUESTOS DESPUÉS DE RETENCIONES)</Label>
                                                            <div className="relative flex gap-2">
                                                                <div className="w-24">
                                                                    <select
                                                                        value={clientData.currency || 'COP'}
                                                                        onChange={(e) => updateField('currency', e.target.value)}
                                                                        className="brand-field h-12 w-full cursor-pointer appearance-none rounded-xl px-3 text-xs font-bold shadow-sm"
                                                                    >
                                                                        {(catalog.currency && catalog.currency.length > 0)
                                                                            ? (catalog.currency as any[]).map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)
                                                                            : ['COP', 'USD', 'EUR', 'MXN', 'CLP'].map(c => <option key={c} value={c}>{c}</option>)
                                                                        }
                                                                    </select>
                                                                </div>
                                                                <div className="relative flex-1">
                                                                    <span className="absolute left-4 top-3 text-lg font-bold text-primary">
                                                                        {clientData.currency === 'USD' ? '$' : clientData.currency === 'EUR' ? '€' : '$'}
                                                                    </span>
                                                                    <Input
                                                                        type="text"
                                                                        value={clientData.monthlyAmount ? Number(clientData.monthlyAmount).toLocaleString('es-CO').replace(/,/g, '.') : ''}
                                                                        onChange={(e: any) => {
                                                                            const rawVal = e.target.value.replace(/\D/g, '')
                                                                            updateField('monthlyAmount', rawVal)
                                                                        }}
                                                                        className="brand-field h-12 rounded-xl pl-8 text-lg font-medium shadow-sm"
                                                                        placeholder="0"
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="space-y-2 group md:col-span-2">
                                                            <Label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition-colors group-focus-within:text-primary">PAGO ANUAL NETO</Label>
                                                            <div className="relative flex gap-2">
                                                                <div className="w-24">
                                                                    <div className="flex h-12 w-full items-center justify-center rounded-xl border border-border bg-muted px-3 text-xs font-bold text-muted-foreground shadow-inner">
                                                                        {clientData.currency || 'COP'}
                                                                    </div>
                                                                </div>
                                                                <div className="relative flex-1">
                                                                    <span className="absolute left-4 top-3 text-lg font-bold text-primary">
                                                                        {clientData.currency === 'USD' ? '$' : clientData.currency === 'EUR' ? '€' : '$'}
                                                                    </span>
                                                                    <Input
                                                                        type="text"
                                                                        value={clientData.annualAmount ? Number(clientData.annualAmount).toLocaleString('es-CO').replace(/,/g, '.') : ''}
                                                                        onChange={(e: any) => {
                                                                            const rawVal = e.target.value.replace(/\D/g, '')
                                                                            updateField('annualAmount', rawVal)
                                                                        }}
                                                                        className="brand-field h-12 rounded-xl pl-8 text-lg font-medium shadow-sm"
                                                                        placeholder="0"
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="space-y-2 group md:col-span-2">
                                                            <Label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition-colors group-focus-within:text-primary">PRESUPUESTO MENSUAL ADS</Label>
                                                            <div className="relative flex gap-2">
                                                                <div className="w-24">
                                                                    <div className="flex h-12 w-full items-center justify-center rounded-xl border border-border bg-muted px-3 text-xs font-bold text-muted-foreground shadow-inner">
                                                                        {clientData.currency || 'COP'}
                                                                    </div>
                                                                </div>
                                                                <div className="relative flex-1">
                                                                    <span className="absolute left-4 top-3 text-emerald-500 font-bold text-lg">
                                                                        {clientData.currency === 'USD' ? '$' : clientData.currency === 'EUR' ? '€' : '$'}
                                                                    </span>
                                                                    <Input
                                                                        type="text"
                                                                        value={(clientData.monthlyAdsBudget || clientData.totalBudget) ? Number(clientData.monthlyAdsBudget || clientData.totalBudget).toLocaleString('es-CO').replace(/,/g, '.') : ''}
                                                                        onChange={(e: any) => {
                                                                            const rawVal = e.target.value.replace(/\D/g, '')
                                                                            updateField('monthlyAdsBudget', rawVal)
                                                                        }}
                                                                        className="pl-8 bg-white border-emerald-100 focus:bg-white focus:border-emerald-300 focus:ring-4 focus:ring-emerald-50 rounded-xl text-lg font-medium text-emerald-900 shadow-sm h-12"
                                                                        placeholder="0"
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Salud Contractual & Días Restantes (Real-time Preview) */}
                                                        {clientData.startDate && clientData.endDate && (
                                                            <div className="mt-4 grid grid-cols-1 gap-6 rounded-[1.75rem] border border-border bg-card p-6 md:col-span-2 md:grid-cols-2 brand-shadow-soft">
                                                                <div className="space-y-4">
                                                                    <div className="flex justify-between items-end">
                                                                        <div>
                                                                            <p className="mb-1 text-[8px] font-black uppercase tracking-[0.2em] text-primary">Cálculo de Ejecución</p>
                                                                            <h4 className="text-sm font-black uppercase text-foreground">Salud Contractual</h4>
                                                                        </div>
                                                                        <span className="text-xl font-black text-primary">
                                                                            {Math.round(Math.min(100, Math.max(0, ((new Date().getTime() - new Date(clientData.startDate).getTime()) / (new Date(clientData.endDate).getTime() - new Date(clientData.startDate).getTime())) * 100)))}%
                                                                        </span>
                                                                    </div>
                                                                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                                        <motion.div
                                                                            initial={{ width: 0 }}
                                                                            animate={{ width: `${Math.round(Math.min(100, Math.max(0, ((new Date().getTime() - new Date(clientData.startDate).getTime()) / (new Date(clientData.endDate).getTime() - new Date(clientData.startDate).getTime())) * 100)))}%` }}
                                                                            className="h-full rounded-full"
                                                                            style={{
                                                                                background: 'linear-gradient(to right, var(--brand-primary), var(--brand-secondary))'
                                                                            }}
                                                                        />
                                                                    </div>
                                                                </div>

                                                                <div className="brand-anchor-gradient flex items-center justify-between rounded-2xl p-4 brand-shadow-medium">
                                                                    <div className="flex items-center gap-3">
                                                                        <div className="rounded-xl bg-white/10 p-2">
                                                                            <Check size={16} />
                                                                        </div>
                                                                        <div>
                                                                            <p className="text-[8px] font-black uppercase tracking-widest opacity-70">Contrato</p>
                                                                            <p className="text-[10px] font-bold uppercase">Días Restantes</p>
                                                                        </div>
                                                                    </div>
                                                                    <p className="text-3xl font-black tracking-tighter">
                                                                        {Math.max(0, Math.ceil((new Date(clientData.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Dynamic catalog category fields for Step 3 */}
                                                {renderStepFields(3)}
                                            </div>
                                        )}

                                        {/* STEP 4: INFO SERVICIOS */}
                                        {step === 4 && (
                                            <div className="space-y-8 pb-10 max-h-[75vh] overflow-y-auto pr-4 custom-scrollbar">
                                                <div className="sticky top-0 z-20 mb-8 flex flex-col justify-between gap-6 border-b border-border bg-background/95 pb-6 md:flex-row md:items-end">
                                                    <div className="flex-1">
                                                        <div className="flex items-center justify-between mb-2 pr-4">
                                                            <SectionTitle title={t('sections.serviceComponents')} />
                                                            <span className={stepPillClassName}>Paso 4 / {totalSteps}</span>
                                                        </div>
                                                        <p className="mt-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                                            {t('labels.selected') || "Seleccionados:"} <span className="font-black text-primary">{selectedCount}</span> / {totalCount} {t('labels.components') || "componentes"}
                                                        </p>
                                                    </div>
                                                    <div className="relative w-full md:w-80 group">
                                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" size={16} />
                                                        <input
                                                            type="text"
                                                            placeholder={t('placeholders.searchComponent') || "BUSCAR COMPONENTE..."}
                                                            value={searchTerm}
                                                            onChange={(e) => setSearchTerm(e.target.value)}
                                                            className="brand-field w-full rounded-2xl py-3 pl-11 pr-4 text-[10px] font-bold uppercase tracking-widest transition-all"
                                                        />
                                                    </div>
                                                </div>

                                                <div className="space-y-16">
                                                    {serviceComponents.map((func: any, fIdx: number) => {
                                                        const isAnalitica = func.function === 'ANALÍTICA'
                                                        const funcComponents = func.categories.flatMap((c: any) => c.subcategories.flatMap((s: any) => s.components))
                                                        const filteredInFunc = funcComponents.filter((c: any) => c.name.toLowerCase().includes(searchTerm.toLowerCase()))

                                                        if (searchTerm && filteredInFunc.length === 0) return null

                                                        return (
                                                            <div
                                                                key={fIdx}
                                                                className={`p-8 rounded-[3rem] border transition-all duration-500 ${isAnalitica
                                                                    ? 'brand-accent-gradient brand-shadow-medium'
                                                                    : 'bg-card border-border hover:border-primary/20 brand-shadow-soft'
                                                                    }`}
                                                            >
                                                                <div className="mb-10 flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-center">
                                                                    <div className="flex items-center gap-4">
                                                                        <div className={`h-10 w-3 rounded-full ${isAnalitica ? 'bg-primary' : 'bg-muted'}`} />
                                                                        <div>
                                                                            <h4 className="text-2xl font-black uppercase tracking-tight text-foreground">{func.function}</h4>
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex rounded-2xl bg-muted/60 p-1">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => toggleFunction(func.function, false)}
                                                                            className="rounded-xl px-6 py-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground transition-all hover:bg-card hover:text-red-500"
                                                                        >
                                                                            {t('labels.clearSelection') || "Limpiar Selección"}
                                                                        </button>
                                                                    </div>

                                                                </div>

                                                                <div className="grid grid-cols-1 gap-12">
                                                                    {func.categories.map((cat: any, cIdx: number) => (
                                                                        <div key={cIdx} className="space-y-6 rounded-3xl border border-border bg-muted/20 p-6 md:p-8">
                                                                            <h5 className="flex items-center gap-3 text-xs font-black uppercase tracking-widest text-foreground">
                                                                                <div className="h-1.5 w-1.5 rounded-full bg-primary"></div>
                                                                                {cat.name}
                                                                            </h5>
                                                                            <div className="grid grid-cols-1 gap-8">
                                                                                {cat.subcategories.map((sub: any, sIdx: number) => {
                                                                                    const filteredSub = sub.components.filter((c: any) => c.name.toLowerCase().includes(searchTerm.toLowerCase()))
                                                                                    if (searchTerm && filteredSub.length === 0) return null

                                                                                    return (
                                                                                        <div key={sIdx} className="space-y-3">
                                                                                            {sub.name !== cat.name && (
                                                                                                <p className="mb-2 ml-1 pl-1 text-[10px] font-bold uppercase tracking-wider text-primary">{sub.name}</p>
                                                                                            )}
                                                                                            <div className="grid grid-cols-1 gap-3">
                                                                                                {filteredSub
                                                                                                    .sort((a: any, b: any) => {
                                                                                                        const prioA = a.priority || 0
                                                                                                        const prioB = b.priority || 0
                                                                                                        if (prioA !== prioB) return prioA - prioB
                                                                                                        return a.name.localeCompare(b.name)
                                                                                                    })
                                                                                                    .map((comp: any, compIdx: number) => {
                                                                                                        // Check if this subcategory has single-selection enabled
                                                                                                        const isSingleSelect = sub.singleSelect === true

                                                                                                        return (
                                                                                                            <ServiceComponentButton
                                                                                                                key={compIdx}
                                                                                                                name={comp.name}
                                                                                                                active={clientData.contractedComponents[comp.name]}
                                                                                                                onClick={() => {
                                                                                                                    const current = { ...clientData.contractedComponents }

                                                                                                                    // If this subcategory has single-selection, implement radio button behavior
                                                                                                                    if (isSingleSelect) {
                                                                                                                        // Deselect all other components in this subcategory
                                                                                                                        sub.components.forEach((c: any) => {
                                                                                                                            current[c.name] = false
                                                                                                                        })
                                                                                                                        // Select only the clicked component
                                                                                                                        current[comp.name] = true
                                                                                                                    } else {
                                                                                                                        // Normal toggle behavior for multi-selection components
                                                                                                                        current[comp.name] = !current[comp.name]
                                                                                                                    }

                                                                                                                    updateField('contractedComponents', current)
                                                                                                                }}
                                                                                                            />
                                                                                                        )
                                                                                                    })}
                                                                                            </div>
                                                                                        </div>
                                                                                    )
                                                                                })}
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )
                                                    })}
                                                </div>
                                            </div>
                                        )}

                                        {/* STEP 5: INFO EQUIPO */}
                                        {step === 5 && (
                                            <div className="space-y-6">
                                                <div className="flex items-center justify-between mb-2">
                                                    <SectionTitle title={t('steps.step5')} />
                                                    <span className={stepPillClassName}>Paso 5 / {totalSteps}</span>
                                                </div>
                                                <div className="space-y-5 rounded-3xl border border-border bg-card p-6 brand-shadow-soft">
                                                    <div className="flex items-start gap-3">
                                                        <div className="brand-icon-chip-soft flex h-10 w-10 items-center justify-center rounded-2xl shadow-sm">
                                                            <Users size={18} />
                                                        </div>
                                                        <div>
                                                            <h4 className="text-sm font-bold uppercase tracking-wide text-foreground">Equipo de trabajo</h4>
                                                            <p className="mt-1 text-xs font-medium uppercase text-muted-foreground">Asigna desde ahora los responsables del cliente.</p>
                                                        </div>
                                                    </div>

                                                    {teamRoles.length > 0 ? (
                                                        <div className="space-y-6">
                                                            {[
                                                                {
                                                                    id: 'manager',
                                                                    title: 'Roles Gestores',
                                                                    subtitle: 'Responsables principales de los componentes contratados.',
                                                                    roles: teamRoles.filter((role) => role.roleType === 'manager'),
                                                                    tone: 'blue'
                                                                },
                                                                {
                                                                    id: 'associated',
                                                                    title: 'Roles Asociados',
                                                                    subtitle: 'Perfiles de apoyo activados por los componentes contratados.',
                                                                    roles: teamRoles.filter((role) => role.roleType !== 'manager'),
                                                                    tone: 'slate'
                                                                }
                                                            ].filter((section) => section.roles.length > 0).map((section) => (
                                                                <div key={section.id} className={`space-y-4 rounded-[2rem] border p-5 ${section.tone === 'blue' ? 'dashboard-accent-surface' : 'border-border bg-muted/30'}`}>
                                                                    <div className="space-y-1">
                                                                        <h5 className={`text-[11px] font-black uppercase tracking-[0.18em] ${section.tone === 'blue' ? 'text-primary' : 'text-foreground'}`}>
                                                                            {section.title}
                                                                        </h5>
                                                                        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                                                            {section.subtitle}
                                                                        </p>
                                                                    </div>
                                                                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                                                        {section.roles.map((role) => {
                                                                            const normalizedRoleId = String(role.id).trim().toLowerCase()
                                                                            return (
                                                                                <div key={`${section.id}-${role.id}`} className="space-y-2 rounded-2xl border border-border bg-card p-4 shadow-sm">
                                                                                    <div className="flex items-center justify-between gap-3">
                                                                                        <Label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                                                                            {role.name}
                                                                                        </Label>
                                                                                        <span className={`rounded-full px-2 py-1 text-[9px] font-black uppercase tracking-widest ${role.roleType === 'manager' ? 'brand-primary-soft' : 'bg-muted text-muted-foreground'}`}>
                                                                                            {role.roleType === 'manager' ? 'Gestor' : 'Asociado'}
                                                                                        </span>
                                                                                    </div>
                                                                                    <select
                                                                                        value={dynamicTeam[normalizedRoleId] || ''}
                                                                                        onChange={(e) => updateTeamAssignment(role.id, e.target.value)}
                                                                                        className="brand-field h-11 w-full cursor-pointer rounded-xl px-3 py-2 text-sm font-medium transition-all duration-300 shadow-sm hover:shadow-md focus-visible:outline-none"
                                                                                    >
                                                                                        <option value="">Sin asignar</option>
                                                                                        {staff.map((member) => (
                                                                                            <option key={`${role.id}-${member.id}`} value={member.id}>
                                                                                                {member.name}{member.email ? ` - ${member.email}` : ''}
                                                                                            </option>
                                                                                        ))}
                                                                                    </select>
                                                                                    {role.description ? (
                                                                                        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                                                                                            {role.description}
                                                                                        </p>
                                                                                    ) : null}
                                                                                </div>
                                                                            )
                                                                        })}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <div className="rounded-2xl border border-dashed border-border bg-muted px-4 py-5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                                            Los roles asociados se activan según los componentes contratados.
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                        {step === 6 && (
                                            <div className="space-y-6">
                                                <div className="flex items-center justify-between mb-2">
                                                    <SectionTitle title={t('steps.step6')} />
                                                    <span className={stepPillClassName}>Paso 6 / {totalSteps}</span>
                                                </div>
                                                <div className="rounded-3xl border border-border bg-card p-6 brand-shadow-soft">
                                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                                        <div>
                                                            <h4 className="text-sm font-bold uppercase tracking-wide text-foreground">{t('fields.brandManual')}</h4>
                                                            <p className="mt-1 text-xs font-medium uppercase text-muted-foreground">{t('fields.brandManualHelp')}</p>
                                                        </div>
                                                        <div className="flex gap-3">
                                                            {['si', 'no'].map((opt) => (
                                                                <button
                                                                    key={opt}
                                                                    onClick={() => updateField('brandManual', opt)}
                                                                    className={`rounded-xl px-6 py-2.5 text-xs font-bold uppercase transition-all ${clientData.brandManual === opt ? 'brand-primary-solid brand-shadow-soft' : 'bg-muted text-muted-foreground hover:bg-accent'}`}
                                                                >
                                                                    {opt === 'si' ? t('yes') : t('no')}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    {clientData.brandManual === 'si' && (
                                                        <motion.div
                                                            initial={{ opacity: 0, height: 0 }}
                                                            animate={{ opacity: 1, height: 'auto' }}
                                                            className="mt-6 border-t border-border pt-6"
                                                        >
                                                            <Label className="ml-1 mb-2 block text-[11px] font-bold tracking-wider text-muted-foreground">{t('labels.uploadGuidelines') || "Cargar archivo de lineamientos"}</Label>
                                                            <div className="relative group">
                                                                <input
                                                                    type="file"
                                                                    className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                                                    onChange={(e) => {
                                                                        const file = e.target.files?.[0]
                                                                        if (file) {
                                                                            setBrandManualFile(file)
                                                                            updateField('brandManualFileName', file.name)
                                                                        }
                                                                    }}
                                                                    accept=".pdf,.png,.jpg,.jpeg,.ai"
                                                                />
                                                                <div className="flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-muted p-4 transition-all group-hover:border-primary/30 group-hover:bg-accent">
                                                                    <div className="brand-icon-chip-soft flex h-10 w-10 items-center justify-center rounded-xl shadow-sm">
                                                                        <Save size={20} />
                                                                    </div>
                                                                    <div className="text-left">
                                                                        <p className="text-[11px] font-bold uppercase tracking-tight text-foreground">
                                                                            {brandManualFile ? brandManualFile.name : (clientData.brandManualFileName || (t('placeholders.manualFile') || 'Seleccionar archivo manual'))}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </motion.div>
                                                    )}
                                                </div>

                                                <div>
                                                    <SectionTitle title={t('sections.platforms')} />
                                                    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
                                                        <table className="w-full text-left text-sm">
                                                            <thead className="border-b border-border bg-muted/60">
                                                                <tr>
                                                                    <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t('table.platform')}</th>
                                                                    <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t('table.user')}</th>
                                                                    <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t('table.password')}</th>
                                                                    <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t('table.email')}</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-border">
                                                                {clientData.platforms.map((p: any, idx: number) => (
                                                                    <tr key={idx} className="group transition-colors hover:bg-accent/60">
                                                                        <td className="bg-muted/20 px-6 py-3 text-xs font-bold uppercase text-foreground">{p.name}</td>
                                                                        <td className="px-6 py-3">
                                                                            <input
                                                                                className="w-full border-none bg-transparent p-0 text-xs font-medium uppercase text-foreground placeholder:text-muted-foreground focus:ring-0"
                                                                                placeholder="—"
                                                                                value={p.user}
                                                                                onChange={(e) => updatePlatform(idx, 'user', e.target.value)}
                                                                            />
                                                                        </td>
                                                                        <td className="px-6 py-3">
                                                                            <input
                                                                                className="w-full border-none bg-transparent p-0 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:ring-0"
                                                                                placeholder="••••••"
                                                                                type="text"
                                                                                value={p.password}
                                                                                onChange={(e) => updatePlatform(idx, 'password', e.target.value)}
                                                                            />
                                                                        </td>
                                                                        <td className="px-6 py-3">
                                                                            <input
                                                                                className="w-full border-none bg-transparent p-0 text-xs uppercase text-foreground placeholder:text-muted-foreground focus:ring-0"
                                                                                placeholder="—"
                                                                                value={p.email}
                                                                                onChange={(e) => updatePlatform(idx, 'email', e.target.value)}
                                                                            />
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </motion.div>
                                </AnimatePresence>
                            </div>
                        </CardContent>

                        {/* Footer Buttons */}
                        <div className="flex items-center justify-between border-t border-border bg-muted/20 p-6 md:px-8 md:py-6">
                            <Button
                                variant="ghost"
                                onClick={step === 1 ? () => router.back() : prevStep}
                                className="rounded-xl text-xs font-bold uppercase tracking-wider text-muted-foreground hover:bg-accent hover:text-foreground"
                            >
                                {step === 1 ? t('buttons.cancel') : (
                                    <span className="flex items-center gap-2"><ChevronLeft size={16} /> {t('buttons.back')}</span>
                                )}
                            </Button>

                            <div className="flex items-center gap-3">
                                {/* Early Finish Button - Visible if minimum data is filled (from step 2 onwards) */}
                                {step > 1 && step < totalSteps && clientData.name && clientData.clientType && (
                                    <Button
                                        onClick={handleSubmit}
                                        disabled={loading}
                                        variant="outline"
                                        className="h-12 px-6 rounded-xl border-emerald-200 text-emerald-600 font-bold hover:bg-emerald-50 hover:text-emerald-700 transition-all uppercase text-[10px] tracking-widest shadow-sm"
                                    >
                                        <span className="flex items-center gap-2">{t('buttons.finish')} <Save size={16} /></span>
                                    </Button>
                                )}

                                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                                    <Button
                                        onClick={step === totalSteps ? handleSubmit : nextStep}
                                        disabled={loading}
                                        className={`h-12 rounded-xl px-8 text-xs font-bold uppercase tracking-widest shadow-lg transition-all ${step === totalSteps ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-emerald-200 hover:from-emerald-600 hover:to-teal-700' : 'brand-anchor-gradient brand-shadow-medium'}`}
                                    >
                                        {loading ? t('loading') : step === totalSteps ? (
                                            <span className="flex items-center gap-2">{t('buttons.finish')} <Save size={16} /></span>
                                        ) : (
                                            <div className="flex items-center gap-2">
                                                <div className="flex flex-col items-start border-r border-white/20 py-0.5 pr-3 leading-none">
                                                    <span className="text-[7px] opacity-70 tracking-[0.2em] font-black">{t('buttons.next') || "SIGUIENTE"}</span>
                                                    <span className="text-[10px] font-black tracking-tight">{STEPS[step]?.title}</span>
                                                </div>
                                                <ChevronRight size={18} />
                                            </div>
                                        )}
                                    </Button>
                                </motion.div>
                            </div>
                        </div>
                    </Card>
                </div>
            </div>
        </DashboardLayout >
    )
}
