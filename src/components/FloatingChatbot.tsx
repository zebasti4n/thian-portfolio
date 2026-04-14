'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Bot, Expand, Loader2, Minus, Send, Sparkles, X } from 'lucide-react'
import { useLocale } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useBranding } from '@/components/BrandingProvider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type ChatRole = 'assistant' | 'user'

type ChatMessage = {
  id: string
  role: ChatRole
  content: string
}

type CompanyResponse = {
  role?: string
  userName?: string | null
  currentCompanyId?: string | null
  companies?: Array<{ id: string; name: string }>
}

function brandMix(color: string, percent: number, base = 'white') {
  return `color-mix(in srgb, ${color} ${percent}%, ${base})`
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
      return `Hola ${firstName}, soy el asistente IA de ${appName} para ${company}. Estoy listo para ayudarte por este chat.`
    }
    if (firstName) {
      return `Hola ${firstName}, soy el asistente IA de ${appName}. Estoy listo para ayudarte por este chat.`
    }
    return `Hola, soy el asistente IA de ${appName}. Estoy listo para ayudarte por este chat.`
  }

  if (firstName && company) {
    return `Hi ${firstName}, I am ${appName}'s AI assistant for ${company}. I am ready to help you through this chat.`
  }
  if (firstName) {
    return `Hi ${firstName}, I am ${appName}'s AI assistant. I am ready to help you through this chat.`
  }
  return `Hi, I am ${appName}'s AI assistant. I am ready to help you through this chat.`
}

function buildConversationTitle(message: string, locale: string) {
  const compact = message.trim().replace(/\s+/g, ' ')
  if (!compact) return locale.startsWith('es') ? 'Nueva conversaciÃ³n' : 'New conversation'
  return compact.length > 42 ? `${compact.slice(0, 42)}...` : compact
}

function generateRequestNameFromDescription(description: string, locale: string): string {
  const clean = description.trim().replace(/\s+/g, ' ')
  if (!clean) {
    return locale.startsWith('es') ? 'Solicitud sin titulo' : 'Untitled request'
  }

  const words = clean.split(' ').slice(0, 8).join(' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export default function FloatingChatbot() {
  const locale = useLocale()
  const router = useRouter()
  const branding = useBranding()
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const pendingConversationPromiseRef = useRef<Promise<string> | null>(null)

  const [isOpen, setIsOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [conversationId, setConversationId] = useState('')
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null)
  const [userName, setUserName] = useState('')
  const [companyName, setCompanyName] = useState('')
  const brandPrimary = branding.primaryColor
  const brandSecondary = branding.secondaryColor
  const brandCanvas = 'var(--brand-canvas)'

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isSubmitting])

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()

    const loadContext = async () => {
      try {
        const response = await fetch('/api/chatbot/companies', {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (!response.ok) return
        const data: CompanyResponse = await response.json()
        if (cancelled) return

        const companyId = typeof data.currentCompanyId === 'string' && data.currentCompanyId.trim()
          ? data.currentCompanyId
          : null
        const companies = Array.isArray(data.companies) ? data.companies : []
        const resolvedCompanyName = companyId
          ? companies.find((company) => company.id === companyId)?.name || ''
          : ''

        setSelectedCompanyId(companyId)
        setUserName(typeof data.userName === 'string' ? data.userName : '')
        setCompanyName(resolvedCompanyName)
      } catch (error) {
        if (cancelled) return
        if (error instanceof DOMException && error.name === 'AbortError') return
        // The floating chatbot can work with default context if this request fails.
      }
    }

    void loadContext()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [])

  useEffect(() => {
    const chatbotPath = `/${locale}/dashboard/chatbot`
    router.prefetch(chatbotPath)
  }, [locale, router])

  const welcomeMessage = useMemo(
    () => buildWelcomeMessage(locale, branding.appName, userName, companyName),
    [branding.appName, companyName, locale, userName]
  )

  const persistConversation = async (nextConversationId: string, nextTitle: string, nextMessages: ChatMessage[]) => {
    await fetch(`/api/chatbot/conversations/${nextConversationId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companyId: selectedCompanyId,
        title: nextTitle,
        messages: nextMessages,
      }),
    })
  }

  const createConversation = async (initialMessagesOverride?: ChatMessage[]) => {
    const id = `conversation-${Date.now()}`
    const initialMessages: ChatMessage[] = initialMessagesOverride || [
      {
        id: 'welcome',
        role: 'assistant',
        content: welcomeMessage,
      },
    ]

    const response = await fetch('/api/chatbot/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        title: locale.startsWith('es') ? 'Nueva conversaciÃ³n' : 'New conversation',
        locale,
        companyId: selectedCompanyId,
        messages: initialMessages,
      }),
    })

    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(typeof data?.error === 'string' ? data.error : 'Conversation creation failed')
    }

    setConversationId(id)
    return id
  }

  const handleToggle = async () => {
    if (isOpen) {
      setIsOpen(false)
      return
    }

    if (messages.length > 0) {
      setIsOpen(true)
      return
    }

    const initialMessages: ChatMessage[] = [
      {
        id: 'welcome',
        role: 'assistant',
        content: welcomeMessage,
      },
    ]

    setIsOpen(true)
    setInputValue('')
    setConversationId('')
    setMessages(initialMessages)

    pendingConversationPromiseRef.current = createConversation(initialMessages)
      .catch((error) => {
        console.error('Error creating floating conversation:', error)
        return ''
      })
      .finally(() => {
        pendingConversationPromiseRef.current = null
      })
  }

  const handleCloseChat = () => {
    setIsOpen(false)
    setInputValue('')
    setMessages([])
    setConversationId('')
    pendingConversationPromiseRef.current = null
  }

  const handleSend = async () => {
    const text = inputValue.trim()
    if (!text || isSubmitting) return

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
    }

    const historyForRequest = [...messages, userMessage]
    const provisionalTitle = buildConversationTitle(text, locale)

    setMessages(historyForRequest)
    setInputValue('')
    setIsSubmitting(true)

    try {
      let currentConversationId = conversationId
      if (!currentConversationId && pendingConversationPromiseRef.current) {
        currentConversationId = await pendingConversationPromiseRef.current
      }
      if (!currentConversationId) {
        currentConversationId = await createConversation(historyForRequest)
      }

      const response = await fetch('/api/chatbot/ticket-inbox', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestDescription: text,
          requestName: generateRequestNameFromDescription(text, locale),
          chatHistory: historyForRequest,
          selectedCompanyId,
          locale,
        }),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(typeof data?.error === 'string' ? data.error : 'Send failed')
      }

      const assistantReply =
        typeof data?.assistant?.reply === 'string' && data.assistant.reply.trim()
          ? data.assistant.reply.trim()
          : typeof data?.reply === 'string' && data.reply.trim()
            ? data.reply.trim()
            : (locale.startsWith('es')
              ? 'RecibÃ­ tu mensaje, pero el asistente no devolviÃ³ una respuesta vÃ¡lida.'
              : 'I received your message, but the assistant did not return a valid reply.')

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: assistantReply,
      }

      const nextMessages = [...historyForRequest, assistantMessage]
      const nextTitle = buildConversationTitle(text, locale)
      setMessages(nextMessages)
      await persistConversation(currentConversationId, nextTitle, nextMessages)
    } catch (error) {
      console.error('Error sending floating chatbot message:', error)
      const fallbackMessage: ChatMessage = {
        id: `assistant-error-${Date.now()}`,
        role: 'assistant',
        content: locale.startsWith('es')
          ? 'No pude procesar tu mensaje en este momento. Puedes intentarlo otra vez o usar "Ver mÃ¡s".'
          : 'I could not process your message right now. You can try again or use "See more".',
      }
      const nextMessages = [...historyForRequest, fallbackMessage]
      setMessages(nextMessages)
      if (conversationId) {
        await persistConversation(conversationId, provisionalTitle, nextMessages).catch((persistError) => {
          console.error('Error saving fallback floating conversation:', persistError)
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleOpenFullChat = () => {
    if (!conversationId) {
      router.push(`/${locale}/dashboard/chatbot?new=1`)
      return
    }

    router.push(`/${locale}/dashboard/chatbot?conversationId=${encodeURIComponent(conversationId)}`)
  }

  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-[9999] flex flex-col items-end gap-3">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96, transformOrigin: 'bottom right' }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            className="pointer-events-auto mb-2 flex h-[500px] w-[90vw] max-w-[380px] flex-col overflow-hidden rounded-[2rem] border border-border bg-card"
            style={{ boxShadow: `0 28px 70px -26px ${brandMix(brandSecondary, 56, 'transparent')}` }}
          >
            <div
              className="flex items-center justify-between p-5"
              style={{ background: 'linear-gradient(135deg, var(--brand-secondary), color-mix(in srgb, var(--brand-secondary) 74%, var(--brand-primary)))' }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-2xl shadow-lg"
                  style={{ backgroundColor: 'var(--brand-primary)' }}
                >
                  <Bot className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-white">{locale.startsWith('es') ? 'Asistente IA' : 'AI Assistant'}</h4>
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--brand-tertiary)' }} />
                    <span
                      className="text-[10px] font-bold uppercase tracking-[0.18em]"
                      style={{ color: brandMix(brandCanvas, 72) }}
                    >
                      {locale.startsWith('es') ? 'Chat nuevo' : 'New chat'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleOpenFullChat}
                  className="h-8 w-8 rounded-full hover:text-white"
                  style={{ color: brandMix(brandCanvas, 72) }}
                  title={locale.startsWith('es') ? 'Ver más' : 'See more'}
                >
                  <Expand className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsOpen(false)}
                  className="h-8 w-8 rounded-full hover:text-white"
                  style={{ color: brandMix(brandCanvas, 72) }}
                  title={locale.startsWith('es') ? 'Minimizar' : 'Minimize'}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleCloseChat}
                  className="h-8 w-8 rounded-full hover:text-white"
                  style={{ color: brandMix(brandCanvas, 72) }}
                  title={locale.startsWith('es') ? 'Cerrar chat' : 'Close chat'}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5" style={{ backgroundColor: 'color-mix(in srgb, var(--brand-canvas) 74%, white)' }}>
              {messages.map((message) => (
                <div key={message.id} className={cn('flex', message.role === 'user' ? 'justify-end' : 'justify-start')}>
                  <div
                    className={cn(
                      'max-w-[86%] rounded-2xl p-3.5 text-[13px] leading-relaxed shadow-sm',
                      message.role === 'user'
                        ? 'rounded-tr-md bg-primary font-medium text-white'
                        : 'rounded-tl-md border bg-white text-foreground'
                    )}
                    style={message.role === 'assistant'
                      ? { borderColor: brandMix(brandSecondary, 14) }
                      : undefined}
                  >
                    {message.content}
                  </div>
                </div>
              ))}

              {isSubmitting && (
                <div className="flex justify-start">
                  <div
                    className="inline-flex items-center gap-2 rounded-2xl border bg-white px-4 py-3 text-sm shadow-sm"
                    style={{
                      borderColor: brandMix(brandSecondary, 14),
                      color: brandSecondary,
                    }}
                  >
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {locale.startsWith('es') ? 'Pensando respuesta...' : 'Thinking...'}
                  </div>
                </div>
              )}
            </div>

            <div
              className="border-t bg-white p-4"
              style={{ borderColor: brandMix(brandSecondary, 10) }}
            >
              <div className="mb-3 flex items-center">
                <button
                  type="button"
                  onClick={handleOpenFullChat}
                  className="text-xs font-bold uppercase tracking-[0.18em] text-primary transition-colors hover:opacity-80"
                >
                  {locale.startsWith('es') ? 'Ver más' : 'See more'}
                </button>
              </div>

              <div className="relative flex items-center gap-2">
                <Input
                  value={inputValue}
                  onChange={(event) => setInputValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      void handleSend()
                    }
                  }}
                  placeholder={locale.startsWith('es') ? 'Escribe tu mensaje...' : 'Type your message...'}
                  className="h-11 rounded-xl border-border bg-muted/60 pr-12 text-[13px] focus-visible:ring-primary"
                  disabled={isSubmitting}
                />
                <Button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={!inputValue.trim() || isSubmitting}
                  className="absolute right-1 h-9 w-9 rounded-lg bg-primary p-0 hover:opacity-90"
                  style={{ backgroundColor: brandPrimary }}
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => void handleToggle()}
        className={cn(
          'pointer-events-auto relative flex h-16 w-16 items-center justify-center rounded-full ring-4 ring-white transition-all duration-300'
        )}
        style={{
          backgroundColor: isOpen ? brandSecondary : brandPrimary,
          boxShadow: `0 24px 50px -18px ${brandMix(brandPrimary, 72, 'transparent')}`,
        }}
        aria-label={locale.startsWith('es') ? 'Abrir chat IA' : 'Open AI chat'}
        title={locale.startsWith('es') ? 'Abrir chat IA' : 'Open AI chat'}
      >
        {isOpen ? <Minus className="h-6 w-6 text-white" /> : <Bot className="h-6 w-6 text-white" />}

        {!isOpen && (
          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white" style={{ backgroundColor: 'var(--brand-tertiary)' }}>
            <Sparkles className="h-2.5 w-2.5 text-white" />
          </span>
        )}
      </motion.button>
    </div>
  )
}
