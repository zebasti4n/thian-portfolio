'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Clock3, Loader2, MessageSquareText, Plus, SendHorizontal, Sparkles, Trash2 } from 'lucide-react'
import { toast } from 'react-hot-toast'
import { useBranding } from '@/components/BrandingProvider'
import DashboardLayout from '@/components/DashboardLayout'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'

type ChatRole = 'assistant' | 'user'

interface ChatMessage {
  id: string
  role: ChatRole
  content: string
}

interface ChatConversation {
  id: string
  title: string
  created_at?: string
  updated_at?: string
  createdAt?: string
  updatedAt?: string
  messages: ChatMessage[]
}

interface CompanyOption {
  id: string
  name: string
}

interface ChatbotCompaniesResponse {
  role?: string
  userName?: string | null
  currentCompanyId?: string | null
  companies?: CompanyOption[]
}

interface ChatbotConversationResponse {
  conversation?: ChatConversation
  conversations?: ChatConversation[]
}

function brandMix(color: string, percent: number, base = 'white') {
  return `color-mix(in srgb, ${color} ${percent}%, ${base})`
}

function repairMojibakeText(value?: string | null): string {
  const text = String(value || '')
  if (!text) return ''
  return text
    .replace(/conversaciÃ³n/g, 'conversación')
    .replace(/Solicitud sin titulo/g, 'Solicitud sin título')
}

function normalizeFirstName(name?: string | null): string {
  const raw = String(name || '').trim()
  if (!raw) return ''
  const first = raw.split(/\s+/)[0] || ''
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase()
}

function buildWelcomeMessage(locale: string, appName: string, userName?: string | null, companyName?: string | null): string {
  const firstName = normalizeFirstName(userName)
  const company = String(companyName || '').trim()

  if (locale.startsWith('es')) {
    if (firstName && company) {
      return `Hola ${firstName}, soy el asistente IA de ${appName} para ${company}. Estoy listo para orientarte y darte una respuesta clara en este momento.`
    }
    if (firstName) {
      return `Hola ${firstName}, soy el asistente IA de ${appName}. Estoy listo para orientarte y darte una respuesta clara en este momento.`
    }
    return `Hola, soy el asistente IA de ${appName}. Estoy listo para orientarte y darte una respuesta clara en este momento.`
  }

  if (firstName && company) {
    return `Hi ${firstName}, I am ${appName}'s AI assistant for ${company}. I am ready to guide you and provide a clear answer right away.`
  }
  if (firstName) {
    return `Hi ${firstName}, I am ${appName}'s AI assistant. I am ready to guide you and provide a clear answer right away.`
  }
  return `Hi, I am ${appName}'s AI assistant. I am ready to guide you and provide a clear answer right away.`
}

function generateRequestNameFromDescription(description: string, locale: string): string {
  const clean = description.trim().replace(/\s+/g, ' ')
  if (!clean) {
    return locale.startsWith('es') ? 'Solicitud sin titulo' : 'Untitled request'
  }

  const words = clean.split(' ').slice(0, 8).join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function buildConversationTitle(messages: ChatMessage[], locale: string) {
  const firstUserMessage = messages.find((message) => message.role === 'user')?.content?.trim() || ''
  if (!firstUserMessage) {
    return locale.startsWith('es') ? 'Nueva conversación' : 'New conversation'
  }

  const compact = firstUserMessage.replace(/\s+/g, ' ')
  return compact.length > 42 ? `${compact.slice(0, 42)}...` : compact
}

function formatConversationDate(rawDate: string | undefined, locale: string) {
  if (!rawDate) return ''
  const date = new Date(rawDate)
  return new Intl.DateTimeFormat(locale.startsWith('es') ? 'es-CO' : 'en-US', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function createConversation(locale: string, appName: string, userName?: string | null, companyName?: string | null): ChatConversation {
  const now = new Date().toISOString()
  return {
    id: `conversation-${Date.now()}`,
    title: locale.startsWith('es') ? 'Nueva conversación' : 'New conversation',
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        id: 'welcome',
        role: 'assistant',
        content: buildWelcomeMessage(locale, appName, userName, companyName),
      },
    ],
  }
}

function normalizeConversation(conversation: ChatConversation): ChatConversation {
  return {
    ...conversation,
    title: repairMojibakeText(conversation.title),
    messages: Array.isArray(conversation.messages)
      ? conversation.messages.map((message) => ({
          ...message,
          content: repairMojibakeText(message.content),
        }))
      : [],
    createdAt: conversation.createdAt || conversation.created_at,
    updatedAt: conversation.updatedAt || conversation.updated_at,
  }
}

export default function ChatbotPage() {
  const t = useTranslations('chatbotPage')
  const locale = useLocale()
  const branding = useBranding()
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const chatEndRef = useRef<HTMLDivElement | null>(null)

  const [inputMessage, setInputMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [isRoleResolved, setIsRoleResolved] = useState(false)
  const [userRole, setUserRole] = useState<'administrador' | 'agente' | 'cliente'>('cliente')
  const [companies, setCompanies] = useState<CompanyOption[]>([])
  const [selectedCompanyId, setSelectedCompanyId] = useState('')
  const [userName, setUserName] = useState('')
  const [conversations, setConversations] = useState<ChatConversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState('')
  const newConversationRequestKeyRef = useRef<string | null>(null)
  const brandPrimary = branding.primaryColor
  const brandSecondary = branding.secondaryColor
  const brandTertiary = branding.tertiaryColor
  const brandCanvas = 'var(--brand-canvas)'

  const newChatRequested = searchParams.get('new') === '1'
  const requestedConversationId = searchParams.get('conversationId') || ''

  const selectedCompanyName = useMemo(
    () => companies.find((company) => company.id === selectedCompanyId)?.name || '',
    [companies, selectedCompanyId]
  )

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeConversationId) || null,
    [conversations, activeConversationId]
  )

  useEffect(() => {
    const loadChatbotCompanies = async () => {
      try {
        const res = await fetch('/api/chatbot/companies')
        if (!res.ok) return
        const data: ChatbotCompaniesResponse = await res.json()
        const role = data?.role === 'administrador' || data?.role === 'agente' || data?.role === 'cliente'
          ? data.role
          : 'cliente'
        const list = Array.isArray(data?.companies) ? data.companies : []
        const currentCompanyId = typeof data?.currentCompanyId === 'string' ? data.currentCompanyId : ''
        const apiUserName = typeof data?.userName === 'string' ? data.userName : ''

        setUserRole(role)
        setCompanies(list)
        setUserName(apiUserName)
        if (currentCompanyId) setSelectedCompanyId(currentCompanyId)
        else if (list.length > 0) setSelectedCompanyId(list[0].id)
      } catch (error) {
        console.error('Error loading chatbot companies:', error)
      } finally {
        setIsRoleResolved(true)
      }
    }

    loadChatbotCompanies()
  }, [])

  useEffect(() => {
    const currentSearchParams = searchParams.toString()

    const clearNewChatFlag = () => {
      if (!newChatRequested) return

      const nextParams = new URLSearchParams(currentSearchParams)
      nextParams.delete('new')
      const nextQuery = nextParams.toString()
      router.replace(nextQuery ? `${pathname}?${nextQuery}` : pathname, { scroll: false })
    }

    const createAndStoreConversation = async (existingConversations: ChatConversation[] = []) => {
      const nextConversation = createConversation(locale, branding.appName, userName, selectedCompanyName)
      setInputMessage('')

      try {
        const response = await fetch('/api/chatbot/conversations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: nextConversation.id,
            title: nextConversation.title,
            locale,
            companyId: selectedCompanyId || null,
            messages: nextConversation.messages,
          }),
        })
        const data: ChatbotConversationResponse = await response.json().catch(() => ({}))
        const savedConversation = data?.conversation ? normalizeConversation(data.conversation) : normalizeConversation(nextConversation)
        setConversations([savedConversation, ...existingConversations])
        setActiveConversationId(savedConversation.id)
        return savedConversation
      } catch (error) {
        console.error('Error creating conversation:', error)
        const normalizedConversation = normalizeConversation(nextConversation)
        setConversations([normalizedConversation, ...existingConversations])
        setActiveConversationId(normalizedConversation.id)
        return normalizedConversation
      }
    }

    const loadHistory = async () => {
      setIsLoadingHistory(true)
      try {
        const query = selectedCompanyId ? `?companyId=${encodeURIComponent(selectedCompanyId)}` : ''
        const response = await fetch(`/api/chatbot/conversations${query}`)
        const data: ChatbotConversationResponse = await response.json().catch(() => ({}))

        if (response.ok && Array.isArray(data?.conversations) && data.conversations.length > 0) {
          const normalized = data.conversations.map(normalizeConversation)
          if (newChatRequested) {
            await createAndStoreConversation(normalized)
            clearNewChatFlag()
          } else {
            setConversations(normalized)
            const requestedConversation = requestedConversationId
              ? normalized.find((conversation) => conversation.id === requestedConversationId)
              : null
            setActiveConversationId(requestedConversation?.id || normalized[0].id)
          }
          return
        }
      } catch (error) {
        console.error('Error loading conversation history:', error)
      } finally {
        setIsLoadingHistory(false)
      }

      await createAndStoreConversation()
      clearNewChatFlag()
    }

    const requestKey = `${selectedCompanyId || 'personal'}:${newChatRequested ? 'new' : 'default'}:${requestedConversationId || 'first'}:${locale}`
    if (newConversationRequestKeyRef.current === requestKey) return

    if (isRoleResolved && (userRole === 'cliente' || Boolean(selectedCompanyId))) {
      newConversationRequestKeyRef.current = requestKey
      void loadHistory()
    }
  }, [branding.appName, isRoleResolved, locale, newChatRequested, pathname, requestedConversationId, router, searchParams, selectedCompanyId, selectedCompanyName, userName, userRole])

  useEffect(() => {
    setConversations((prev) => prev.map((conversation) => {
      if (!conversation.messages.length || conversation.messages[0]?.id !== 'welcome') return conversation
      const updatedWelcome = buildWelcomeMessage(locale, branding.appName, userName, selectedCompanyName)
      const nextMessages = [...conversation.messages]
      nextMessages[0] = { ...nextMessages[0], content: updatedWelcome }
      return { ...conversation, messages: nextMessages }
    }))
  }, [branding.appName, locale, selectedCompanyName, userName])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeConversation, isSubmitting])

  const replaceActiveConversation = (updater: (conversation: ChatConversation) => ChatConversation) => {
    setConversations((prev) => prev.map((conversation) => (
      conversation.id === activeConversationId ? updater(conversation) : conversation
    )))
  }

  const persistConversation = async (conversation: ChatConversation) => {
    await fetch(`/api/chatbot/conversations/${conversation.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companyId: selectedCompanyId || null,
        title: conversation.title,
        messages: conversation.messages,
      }),
    })
  }

  const handleCreateConversation = async () => {
    const nextConversation = createConversation(locale, branding.appName, userName, selectedCompanyName)
    setInputMessage('')

    try {
      const response = await fetch('/api/chatbot/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: nextConversation.id,
          title: nextConversation.title,
          locale,
          companyId: selectedCompanyId || null,
          messages: nextConversation.messages,
        }),
      })
      const data: ChatbotConversationResponse = await response.json().catch(() => ({}))
      const savedConversation = data?.conversation ? normalizeConversation(data.conversation) : nextConversation
      setConversations((prev) => [savedConversation, ...prev])
      setActiveConversationId(savedConversation.id)
    } catch (error) {
      console.error('Error creating conversation:', error)
      setConversations((prev) => [nextConversation, ...prev])
      setActiveConversationId(nextConversation.id)
    }
  }

  const handleDeleteConversation = async (conversationId: string) => {
    const target = conversations.find((conversation) => conversation.id === conversationId)
    if (!target) return

    const confirmed = window.confirm(
      locale.startsWith('es')
        ? `¿Eliminar la conversación "${target.title}"?`
        : `Delete the conversation "${target.title}"?`
    )

    if (!confirmed) return

    try {
      const query = selectedCompanyId ? `?companyId=${encodeURIComponent(selectedCompanyId)}` : ''
      const response = await fetch(`/api/chatbot/conversations/${conversationId}${query}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data?.error || 'Delete failed')
      }

      const nextConversations = conversations.filter((conversation) => conversation.id !== conversationId)
      setConversations(nextConversations)

      if (activeConversationId === conversationId) {
        if (nextConversations.length > 0) {
          setActiveConversationId(nextConversations[0].id)
        } else {
          await handleCreateConversation()
        }
      }
    } catch (error) {
      console.error('Error deleting conversation:', error)
      toast.error(locale.startsWith('es') ? 'No se pudo eliminar la conversación.' : 'Could not delete the conversation.')
    }
  }

  const handleSend = async () => {
    const text = inputMessage.trim()
    if (!text || isSubmitting || !activeConversation) return

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
    }

    const historyForRequest = [...activeConversation.messages, userMessage]
    const provisionalConversation: ChatConversation = {
      ...activeConversation,
      title: buildConversationTitle(historyForRequest, locale),
      updatedAt: new Date().toISOString(),
      messages: historyForRequest,
    }

    replaceActiveConversation(() => provisionalConversation)
    setInputMessage('')

    try {
      setIsSubmitting(true)

      const response = await fetch('/api/chatbot/ticket-inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestDescription: text,
          requestName: generateRequestNameFromDescription(text, locale),
          chatHistory: historyForRequest,
          selectedCompanyId: selectedCompanyId || null,
          locale,
        }),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(data?.error || t('messages.sendError'))
      }

      const assistantReply =
        typeof data?.assistant?.reply === 'string' && data.assistant.reply.trim()
          ? data.assistant.reply.trim()
          : ''

      const reply = assistantReply || (typeof data?.reply === 'string' && data.reply.trim()
        ? data.reply.trim()
        : (locale.startsWith('es')
          ? 'Recibi tu mensaje, pero el asistente no devolvio una respuesta valida.'
          : 'I received your message, but the assistant did not return a valid reply.'))

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: reply,
      }

      const finalConversation: ChatConversation = {
        ...provisionalConversation,
        updatedAt: new Date().toISOString(),
        title: buildConversationTitle([...provisionalConversation.messages, assistantMessage], locale),
        messages: [...provisionalConversation.messages, assistantMessage],
      }

      replaceActiveConversation(() => finalConversation)
      void persistConversation(finalConversation).catch((error) => {
        console.error('Error saving conversation on server:', error)
      })
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : t('messages.sendError')
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isRoleResolved) {
    return (
      <DashboardLayout>
        <div className="mx-auto flex min-h-[60vh] max-w-3xl items-center justify-center">
          <div
            className="inline-flex items-center gap-2 rounded-2xl border px-5 py-4 text-sm shadow-sm"
            style={{
              borderColor: brandMix(brandSecondary, 14),
              backgroundColor: 'white',
              color: brandSecondary,
            }}
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            {locale.startsWith('es') ? 'Cargando módulo...' : 'Loading module...'}
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Card
            className="overflow-hidden border backdrop-blur"
            style={{
              borderColor: brandMix(brandSecondary, 16),
              backgroundColor: brandMix(brandCanvas, 92),
              boxShadow: `0 24px 80px -48px ${brandMix(brandSecondary, 50, 'transparent')}`,
            }}
          >
            <CardHeader
              className="border-b"
              style={{
                borderColor: brandMix(brandCanvas, 12, 'transparent'),
                color: brandCanvas,
                background: `radial-gradient(circle at top left, ${brandMix(brandTertiary, 22, 'transparent')}, transparent 38%), linear-gradient(135deg, ${brandSecondary}, ${brandMix(brandPrimary, 70, brandSecondary)} 55%, ${brandPrimary})`,
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <Sparkles className="h-5 w-5" style={{ color: brandTertiary }} />
                    {t('title')}
                  </CardTitle>
                  <CardDescription className="mt-2" style={{ color: brandMix(brandCanvas, 76) }}>
                    {locale.startsWith('es')
                      ? 'Histórico de conversaciones y accesos rápidos.'
                      : 'Conversation history and quick actions.'}
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  onClick={() => void handleCreateConversation()}
                  className="rounded-xl px-3 backdrop-blur"
                  style={{
                    backgroundColor: brandMix(brandCanvas, 12, 'transparent'),
                    color: 'white',
                  }}
                >
                  <Plus className="mr-1 h-4 w-4" />
                  {locale.startsWith('es') ? 'Nuevo' : 'New'}
                </Button>
              </div>
            </CardHeader>

            <CardContent
              className="space-y-4 p-4"
              style={{ backgroundColor: brandMix(brandCanvas, 78) }}
            >
              {(userRole === 'administrador' || userRole === 'agente') && companies.length > 0 && (
                <div
                  className="rounded-2xl border p-3 shadow-sm"
                  style={{
                    borderColor: brandMix(brandSecondary, 14),
                    backgroundColor: 'white',
                  }}
                >
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: brandMix(brandSecondary, 70) }}>
                    {locale.startsWith('es') ? 'Hablar como empresa' : 'Speak as company'}
                  </p>
                  <select
                    value={selectedCompanyId}
                    onChange={(event) => setSelectedCompanyId(event.target.value)}
                    className="h-11 w-full rounded-xl border bg-white px-3 text-sm outline-none"
                    style={{
                      borderColor: brandMix(brandSecondary, 18),
                      color: brandSecondary,
                    }}
                  >
                    {companies.map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className={`grid gap-3 ${userRole === 'cliente' ? 'grid-cols-1' : 'grid-cols-2'}`}>
                <div
                  className="rounded-2xl border p-3 shadow-sm"
                  style={{
                    borderColor: brandMix(brandSecondary, 14),
                    backgroundColor: 'white',
                  }}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: brandMix(brandSecondary, 70) }}>
                    {locale.startsWith('es') ? 'Conversaciones' : 'Conversations'}
                  </p>
                  <p className="mt-2 text-2xl font-semibold" style={{ color: brandSecondary }}>{conversations.length}</p>
                </div>
                {userRole !== 'cliente' && (
                  <div
                    className="rounded-2xl border p-3 shadow-sm"
                    style={{
                      borderColor: brandMix(brandSecondary, 14),
                      backgroundColor: 'white',
                    }}
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: brandMix(brandSecondary, 70) }}>
                      {locale.startsWith('es') ? 'Empresa activa' : 'Active company'}
                    </p>
                    <p className="mt-2 truncate text-sm font-semibold" style={{ color: brandSecondary }}>
                      {selectedCompanyName || (locale.startsWith('es') ? 'General' : 'General')}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: brandMix(brandSecondary, 70) }}>
                  {locale.startsWith('es') ? 'Histórico' : 'History'}
                </p>

                <div className="space-y-2">
                  {conversations.map((conversation) => {
                    const isActive = conversation.id === activeConversationId
                    return (
                      <div
                        key={conversation.id}
                        className="w-full rounded-2xl border px-3 py-3 text-left transition-all"
                        style={isActive ? {
                          borderColor: brandSecondary,
                          backgroundColor: brandSecondary,
                          color: 'white',
                          boxShadow: `0 18px 40px -24px ${brandMix(brandSecondary, 68, 'transparent')}`,
                        } : {
                          borderColor: brandMix(brandSecondary, 14),
                          backgroundColor: 'white',
                          color: brandSecondary,
                        }}
                      >
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => setActiveConversationId(conversation.id)}
                            className="flex min-w-0 flex-1 items-start gap-3 text-left"
                          >
                            <div
                              className="mt-0.5 rounded-xl p-2"
                              style={isActive ? {
                                backgroundColor: brandMix(brandCanvas, 12, 'transparent'),
                                color: brandTertiary,
                              } : {
                                backgroundColor: brandMix(brandPrimary, 12),
                                color: brandSecondary,
                              }}
                            >
                              <MessageSquareText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold">{conversation.title}</p>
                              <div
                                className="mt-2 flex items-center gap-2 text-xs"
                                style={{ color: isActive ? brandMix(brandCanvas, 76) : brandMix(brandSecondary, 70) }}
                              >
                                <Clock3 className="h-3.5 w-3.5" />
                                {formatConversationDate(conversation.updatedAt || conversation.updated_at, locale)}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleDeleteConversation(conversation.id)}
                            className="rounded-xl p-2 transition-colors"
                            style={{
                              color: isActive ? brandMix(brandCanvas, 76) : brandMix(brandSecondary, 60),
                              backgroundColor: 'transparent',
                            }}
                            aria-label={locale.startsWith('es') ? 'Eliminar conversación' : 'Delete conversation'}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card
            className="overflow-hidden border"
            style={{
              borderColor: brandMix(brandSecondary, 16),
              backgroundColor: brandMix(brandCanvas, 94),
              boxShadow: `0 24px 80px -48px ${brandMix(brandSecondary, 50, 'transparent')}`,
            }}
          >
            <CardHeader
              className="border-b"
              style={{
                borderColor: brandMix(brandCanvas, 12, 'transparent'),
                color: brandCanvas,
                background: `radial-gradient(circle at top left, ${brandMix(brandTertiary, 18, 'transparent')}, transparent 30%), linear-gradient(135deg, ${brandSecondary}, ${brandMix(brandPrimary, 68, brandSecondary)} 55%, ${brandPrimary})`,
              }}
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-2xl">
                    <Sparkles className="h-5 w-5" style={{ color: brandTertiary }} />
                    {t('title')}
                  </CardTitle>
                  <CardDescription className="mt-2 max-w-2xl" style={{ color: brandMix(brandCanvas, 76) }}>
                    {t('subtitle')}
                  </CardDescription>
                </div>

                <div
                  className="rounded-2xl border px-4 py-3 text-sm backdrop-blur"
                  style={{
                    borderColor: brandMix(brandCanvas, 14, 'transparent'),
                    backgroundColor: brandMix(brandCanvas, 10, 'transparent'),
                    color: brandMix(brandCanvas, 88),
                  }}
                >
                  <p className="text-[11px] uppercase tracking-[0.18em]" style={{ color: brandMix(brandCanvas, 70) }}>
                    {locale.startsWith('es') ? 'Conversación activa' : 'Active conversation'}
                  </p>
                  <p className="mt-1 font-semibold text-white">
                    {activeConversation?.title || (locale.startsWith('es') ? 'Nueva conversación' : 'New conversation')}
                  </p>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div
                className="h-[64vh] min-h-[520px] overflow-y-auto p-5 md:p-7"
                style={{
                  background: `linear-gradient(180deg, ${brandMix(brandCanvas, 92)} 0%, ${brandMix(brandPrimary, 8)} 100%)`,
                }}
              >
                <div className="space-y-4">
                  {isLoadingHistory && (
                    <div className="flex justify-start">
                      <div
                        className="inline-flex items-center gap-2 rounded-[24px] border px-4 py-3 text-sm shadow-sm"
                        style={{
                          borderColor: brandMix(brandSecondary, 14),
                          backgroundColor: 'white',
                          color: brandSecondary,
                        }}
                      >
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {locale.startsWith('es') ? 'Cargando conversaciones...' : 'Loading conversations...'}
                      </div>
                    </div>
                  )}

                  {activeConversation?.messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className="max-w-[90%] rounded-[24px] px-5 py-4 text-sm leading-7 shadow-sm md:max-w-[76%]"
                        style={message.role === 'user' ? {
                          borderBottomRightRadius: '0.5rem',
                          color: 'white',
                          background: `linear-gradient(135deg, ${brandSecondary}, ${brandMix(brandPrimary, 78, brandSecondary)} 70%, ${brandPrimary})`,
                          boxShadow: `0 18px 40px -24px ${brandMix(brandSecondary, 72, 'transparent')}`,
                        } : {
                          borderBottomLeftRadius: '0.5rem',
                          border: `1px solid ${brandMix(brandSecondary, 12)}`,
                          backgroundColor: 'white',
                          color: brandSecondary,
                          boxShadow: `0 18px 36px -28px ${brandMix(brandSecondary, 32, 'transparent')}`,
                        }}
                      >
                        {message.content}
                      </div>
                    </div>
                  ))}

                  {isSubmitting && (
                    <div className="flex justify-start">
                      <div
                        className="inline-flex items-center gap-2 rounded-[24px] rounded-bl-md border px-4 py-3 text-sm shadow-sm"
                        style={{
                          borderColor: brandMix(brandSecondary, 14),
                          backgroundColor: 'white',
                          color: brandSecondary,
                        }}
                      >
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {locale.startsWith('es') ? 'Pensando la respuesta...' : 'Thinking...'}
                      </div>
                    </div>
                  )}

                  <div ref={chatEndRef} />
                </div>
              </div>

              <div
                className="border-t bg-white p-4 md:p-5"
                style={{ borderColor: brandMix(brandSecondary, 14) }}
              >
                <div
                  className="rounded-[28px] border p-3 shadow-inner"
                  style={{
                    borderColor: brandMix(brandSecondary, 14),
                    backgroundColor: brandMix(brandCanvas, 72),
                  }}
                >
                  <div className="flex items-end gap-3">
                    <Textarea
                      value={inputMessage}
                      onChange={(event) => setInputMessage(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.shiftKey) {
                          event.preventDefault()
                          void handleSend()
                        }
                      }}
                      placeholder={locale.startsWith('es') ? 'Escribe tu mensaje...' : 'Type your message...'}
                      className="min-h-[72px] max-h-44 rounded-2xl border-0 bg-transparent text-foreground placeholder:text-muted-foreground focus-visible:ring-0"
                    />

                    <div className="flex flex-col gap-2">
                      <Button
                        type="button"
                        onClick={() => void handleCreateConversation()}
                        variant="outline"
                        className="h-11 rounded-2xl bg-white px-4 hover:opacity-90"
                        style={{
                          borderColor: brandMix(brandSecondary, 16),
                          color: brandSecondary,
                        }}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        onClick={() => void handleSend()}
                        disabled={isSubmitting || !inputMessage.trim()}
                        className="h-11 rounded-2xl px-4 text-white hover:opacity-90"
                        style={{
                          backgroundColor: brandSecondary,
                        }}
                      >
                        {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <SendHorizontal className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  )
}
