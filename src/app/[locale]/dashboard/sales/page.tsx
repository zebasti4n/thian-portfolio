'use client'

import React, { useState, useEffect } from 'react'
import DashboardLayout from '@/components/DashboardLayout'
import {
  BarChart3,
  Users,
  KanbanSquare,
  MessageSquare,
  CheckSquare,
  Bot,
  Plug,
  Workflow,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import SalesOverview from '@/components/sales/SalesOverview'
import SalesLeadsList from '@/components/sales/SalesLeadsList'
import SalesCRMBoard from '@/components/sales/SalesCRMBoard'
import SalesInbox from '@/components/sales/SalesInbox'
import SalesTasks from '@/components/sales/SalesTasks'
import SalesAIAgents from '@/components/sales/SalesAIAgents'
import SalesChannels from '@/components/sales/SalesChannels'
import SalesWorkflows from '@/components/sales/SalesWorkflows'

type TabId = 'overview' | 'leads' | 'crm' | 'inbox' | 'tasks' | 'ai-agents' | 'channels' | 'workflows'

interface ClientOption {
  id: string
  name: string
}

const TABS: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: 'overview',   label: 'Overview',      icon: BarChart3 },
  { id: 'leads',      label: 'Leads',         icon: Users },
  { id: 'crm',        label: 'CRM Board',     icon: KanbanSquare },
  { id: 'inbox',      label: 'Inbox',         icon: MessageSquare },
  { id: 'tasks',      label: 'Tareas',        icon: CheckSquare },
  { id: 'workflows',  label: 'Workflows',     icon: Workflow },
  { id: 'ai-agents',  label: 'Agentes IA',    icon: Bot },
  { id: 'channels',   label: 'Canales',       icon: Plug },
]

export default function SalesPage() {
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isClient, setIsClient] = useState(false)
  const [clients, setClients] = useState<ClientOption[]>([])
  const [selectedClientId, setSelectedClientId] = useState<string>('')
  const [chatLeadId, setChatLeadId] = useState<string | null>(null)

  useEffect(() => {
    async function init() {
      try {
        setLoading(true)
        const res = await fetch('/api/auth/me')
        const data = await res.json()
        const user = data?.user
        if (!user) return

        const role = user.role?.toLowerCase()
        const admin = ['administrador', 'admin', 'super_admin'].includes(role)
        const client = ['cliente', 'customer'].includes(role)
        setIsAdmin(admin)
        setIsClient(client)

        if (client) {
          const clientId = user.client_id || user.companyId
          if (clientId) setSelectedClientId(clientId)
        } else {
          const resClients = await fetch('/api/admin/clients')
          const dataClients = await resClients.json()
          if (dataClients.clients) setClients(dataClients.clients)
        }
      } catch (e) {
        console.error('Error initializing sales page', e)
      } finally {
        setLoading(false)
      }
    }
    init()
  }, [])

  const handleOpenInbox = (leadId: string) => {
    setChatLeadId(leadId)
    setActiveTab('inbox')
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">

        {/* ── HEADER CARD with premium gradient ── */}
        <div className="rounded-2xl overflow-hidden shadow-lg">
          {/* Title + client selector */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6
            bg-[radial-gradient(circle_at_top_left,_rgba(56,189,248,0.18),_transparent_38%),linear-gradient(135deg,_#0f172a,_#1e293b_55%,_#334155)]
            text-slate-100">
            <div className="space-y-1">
              <h1 className="text-3xl font-bold tracking-tight">Sales Center</h1>
              <p className="text-slate-400 text-sm">Gestión completa del ciclo de ventas y leads</p>
            </div>

            {/* Client Selector — Admin/Agent only */}
            {!isClient && clients.length > 0 && (
              <div className="w-full md:w-72">
                <select
                  className="w-full bg-slate-800/70 border border-slate-600 text-slate-100 text-sm rounded-lg
                    focus:ring-sky-400 focus:border-sky-400 block p-2.5 backdrop-blur-sm"
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                >
                  <option value="">Selecciona un cliente...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Tab Navigation — dark strip */}
          {selectedClientId && (
            <div className="flex flex-wrap gap-0 px-2 border-b border-slate-700/60
              bg-[radial-gradient(circle_at_top_left,_rgba(56,189,248,0.12),_transparent_38%),linear-gradient(135deg,_#0f172a,_#1e293b_55%,_#334155)]
              text-slate-100 overflow-x-auto">
              {TABS.map((tab) => {
                const Icon = tab.icon
                const active = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      'flex items-center gap-2 px-4 py-3 text-sm font-medium transition-all border-b-2 -mb-px whitespace-nowrap',
                      active
                        ? 'border-sky-400 text-sky-300'
                        : 'border-transparent text-slate-300 hover:text-white hover:bg-white/5'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* No client selected prompt */}
        {!isClient && !selectedClientId && (
          <div className="flex flex-col items-center justify-center min-h-[400px] text-center border-2 border-dashed border-gray-200 rounded-xl py-16">
            <AlertCircle className="w-12 h-12 text-gray-300 mb-4" />
            <p className="text-gray-500">Selecciona un cliente para acceder al Sales Center</p>
          </div>
        )}

        {/* Main content when a client is selected */}
        {selectedClientId && (
          <div className="min-h-[500px] -mt-2">
            {activeTab === 'overview' && (
              <SalesOverview clientId={selectedClientId} isAdmin={isAdmin} />
            )}
            {activeTab === 'leads' && (
              <SalesLeadsList
                clientId={selectedClientId}
                isAdmin={isAdmin}
                onOpenInbox={handleOpenInbox}
              />
            )}
            {activeTab === 'crm' && (
              <SalesCRMBoard
                clientId={selectedClientId}
                isAdmin={isAdmin}
                onOpenChat={handleOpenInbox}
              />
            )}
            {activeTab === 'inbox' && (
              <SalesInbox
                clientId={selectedClientId}
                isAdmin={isAdmin}
                openLeadId={chatLeadId}
              />
            )}
            {activeTab === 'tasks' && (
              <SalesTasks clientId={selectedClientId} isAdmin={isAdmin} />
            )}
            {activeTab === 'ai-agents' && (
              <SalesAIAgents clientId={selectedClientId} isAdmin={isAdmin} />
            )}
            {activeTab === 'channels' && (
              <SalesChannels clientId={selectedClientId} isAdmin={isAdmin} />
            )}
            {activeTab === 'workflows' && (
              <SalesWorkflows clientId={selectedClientId} isAdmin={isAdmin} />
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
