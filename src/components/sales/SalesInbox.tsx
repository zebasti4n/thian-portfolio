'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { MessageSquare, Send, Bot, User, Loader2, Phone, Mail, Globe, MapPin, Tag, Wifi, WifiOff, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import toast from 'react-hot-toast'

interface SalesInboxProps {
  clientId: string
  isAdmin: boolean
  openLeadId?: string | null
}

interface Conversation {
  id: string
  lead_id: string
  channel: 'whatsapp' | 'messenger' | 'instagram'
  unread_count: number
  last_message_at: string
  lead: { first_name: string; last_name: string; score: number; phone?: string; email?: string; country?: string; source_channel: string; assigned_agent?: { name: string } | null }
}

interface Message {
  id: string
  sender_type: 'lead' | 'agent' | 'ai' | 'system'
  content: string
  created_at: string
}

const CHANNEL_ICONS: Record<string, React.ReactNode> = {
  whatsapp: <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-[#25D366]"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 00-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>,
  messenger: <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-[#0084FF]"><path d="M12 0C5.373 0 0 4.974 0 11.111c0 3.498 1.744 6.614 4.469 8.654V24l4.088-2.243c1.093.301 2.246.465 3.443.465 6.627 0 12-4.974 12-11.111C24 4.974 18.627 0 12 0zm1.19 14.962l-3.056-3.259-5.95 3.259 6.555-6.963 3.13 3.259 5.882-3.259-6.561 6.963z" /></svg>,
  instagram: <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-[#E1306C]"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" /></svg>,
}

const SCORE_COLOR = (s: number) =>
  s >= 70 ? 'bg-green-100 text-green-700' :
    s >= 40 ? 'bg-yellow-100 text-yellow-700' :
      'bg-red-100 text-red-700'

const MOCK_CONVERSATIONS: Conversation[] = [
  {
    id: 'c1', lead_id: 'l1', channel: 'whatsapp', unread_count: 2, last_message_at: new Date(Date.now() - 60000).toISOString(),
    lead: { first_name: 'Margret', last_name: 'Hoppe', score: 85, phone: '+5732051396', country: 'España', source_channel: 'whatsapp' }
  },
  {
    id: 'c2', lead_id: 'l2', channel: 'instagram', unread_count: 0, last_message_at: new Date(Date.now() - 3600000).toISOString(),
    lead: { first_name: 'Carlos', last_name: 'López', score: 42, email: 'carlos@test.com', source_channel: 'instagram' }
  },
  {
    id: 'c3', lead_id: 'l3', channel: 'messenger', unread_count: 1, last_message_at: new Date(Date.now() - 7200000).toISOString(),
    lead: { first_name: 'Ana', last_name: 'Martínez', score: 71, phone: '+57300123456', source_channel: 'messenger' }
  },
]

const MOCK_MESSAGES: Message[] = [
  { id: 'm1', sender_type: 'lead', content: 'Hola, quiero información sobre sus servicios', created_at: new Date(Date.now() - 600000).toISOString() },
  { id: 'm2', sender_type: 'ai', content: 'Hola! Soy el asistente virtual. Con gusto te ayudaré. ¿Qué servicio te interesa conocer?', created_at: new Date(Date.now() - 590000).toISOString() },
  { id: 'm3', sender_type: 'lead', content: 'Me interesa el CRM y el marketing digital', created_at: new Date(Date.now() - 580000).toISOString() },
  { id: 'm4', sender_type: 'ai', content: 'Perfecto. Ofrecemos CRM personalizado y marketing digital completo. Para darte una cotización a medida, ¿te gustaría agendar una llamada con uno de nuestros asesores?', created_at: new Date(Date.now() - 570000).toISOString() },
  { id: 'm5', sender_type: 'lead', content: 'Sí, me gustaría hablar con alguien', created_at: new Date(Date.now() - 560000).toISOString() },
  { id: 'm6', sender_type: 'ai', content: 'Perfecto. He asignado un agente humano que se pondrá en contacto contigo pronto. ¡Hasta pronto!', created_at: new Date(Date.now() - 550000).toISOString() },
  { id: 'm7', sender_type: 'lead', content: 'Hola', created_at: new Date(Date.now() - 60000).toISOString() },
  { id: 'm8', sender_type: 'ai', content: 'Hola, ¿en qué puedo asistirte hoy?', created_at: new Date(Date.now() - 55000).toISOString() },
]

function formatTime(iso: string) {
  const d = new Date(iso)
  return d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })
}

export default function SalesInbox({ clientId, openLeadId }: SalesInboxProps) {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [aiActive, setAiActive] = useState(true)
  const [loadingConvs, setLoadingConvs] = useState(true)
  const [loadingMsgs, setLoadingMsgs] = useState(false)
  const [sending, setSending] = useState(false)
  const [filterChannel, setFilterChannel] = useState<string>('all')
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const fetchConversations = useCallback(async () => {
    setLoadingConvs(true)
    try {
      const res = await fetch(`/api/sales/conversations?client_id=${clientId}`)
      const data = await res.json()
      if (!data.conversations || data.conversations.length === 0) {
        setConversations(MOCK_CONVERSATIONS)
      } else {
        setConversations(data.conversations)
      }
    } catch {
      setConversations(MOCK_CONVERSATIONS)
    } finally { setLoadingConvs(false) }
  }, [clientId])

  useEffect(() => { fetchConversations() }, [fetchConversations])

  useEffect(() => {
    if (openLeadId && conversations.length > 0) {
      const targetConv = conversations.find(c => c.lead_id === openLeadId)
      if (targetConv && targetConv.id !== selectedConv?.id) {
        selectConversation(targetConv)
      }
    }
  }, [openLeadId, conversations])

  const selectConversation = async (conv: Conversation) => {
    setSelectedConv(conv)
    setLoadingMsgs(true)
    try {
      const res = await fetch(`/api/sales/messages?conversation_id=${conv.id}`)
      const data = await res.json()
      if (!data.messages || data.messages.length === 0) {
        setMessages(MOCK_MESSAGES)
      } else {
        setMessages(data.messages)
      }
    } catch {
      setMessages(MOCK_MESSAGES)
    } finally { setLoadingMsgs(false) }
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    if (!input.trim() || !selectedConv) return
    const tempMsg: Message = { id: Date.now().toString(), sender_type: 'agent', content: input, created_at: new Date().toISOString() }
    setMessages(prev => [...prev, tempMsg])
    setInput('')
    setSending(true)
    try {
      await fetch('/api/sales/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation_id: selectedConv.id, content: input, sender_type: 'agent' }),
      })
      // Refresh silently after sending
      const res = await fetch(`/api/sales/messages?conversation_id=${selectedConv.id}`)
      const data = await res.json()
      if (data.messages?.length > 0) setMessages(data.messages)
    } catch { toast.error('Error al enviar') } finally { setSending(false) }
  }

  // --- REAL-TIME POLLING: Auto-refresh inbox and selected conversation silently ---
  useEffect(() => {
    const interval = setInterval(() => {
      fetchConversations()
      if (selectedConv) {
        fetch(`/api/sales/messages?conversation_id=${selectedConv.id}`)
          .then(res => res.json())
          .then(data => {
            if (data.messages && data.messages.length > 0) {
              // Only update if array length or last message ID changes to avoid rapid re-rendering
              setMessages(prev => {
                if (prev.length !== data.messages.length) return data.messages;
                if (prev.length > 0 && prev[prev.length - 1].id !== data.messages[data.messages.length - 1].id) return data.messages;
                return prev;
              })
            }
          })
          .catch(() => { })
      }
    }, 3000) // Poll every 5 seconds

    return () => clearInterval(interval)
  }, [fetchConversations, selectedConv])

  const filteredConvs = filterChannel === 'all'
    ? conversations
    : conversations.filter(c => c.channel === filterChannel)

  return (
    <div className="flex h-[calc(100vh-250px)] min-h-[600px] border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">

      {/* LEFT PANEL – Conversation list */}
      <div className="w-[340px] flex-shrink-0 border-r border-slate-200 flex flex-col bg-white">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-bold text-slate-800 text-lg">All Conversation</h2>
          <div className="flex gap-1.5">
            <button className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-500 transition">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 103 10.5a7.5 7.5 0 0013.65 6.15z" /></svg>
            </button>
            <button className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" /></svg>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-4 py-3 border-b border-slate-100">
          <div className="flex bg-slate-100 p-1 rounded-xl">
            {['all', 'whatsapp', 'messenger', 'instagram'].map(ch => (
              <button
                key={ch}
                onClick={() => setFilterChannel(ch)}
                className={cn(
                  'flex-1 text-[11px] font-semibold py-1.5 rounded-lg capitalize transition-all',
                  filterChannel === ch ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                )}
              >
                {ch === 'all' ? 'All' : ch}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {loadingConvs ? (
            <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-slate-300" /></div>
          ) : filteredConvs.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-400">Sin conversaciones</div>
          ) : filteredConvs.map(conv => {
            const isSelected = selectedConv?.id === conv.id
            const isUnread = conv.unread_count > 0
            return (
              <button
                key={conv.id}
                onClick={() => selectConversation(conv)}
                className={cn(
                  'w-full text-left px-5 py-3.5 border-b border-slate-50 hover:bg-slate-50 transition relative',
                  isSelected ? 'bg-slate-50/80 before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-slate-800' : ''
                )}
              >
                <div className="flex gap-3 relative">
                  {/* Unread Dot */}
                  {isUnread && (
                    <div className="absolute -left-2 top-2 w-2 h-2 rounded-full bg-blue-500" />
                  )}
                  {/* Avatar */}
                  <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-sm font-bold text-slate-600">
                    {conv.lead.first_name[0]}{conv.lead.last_name[0]}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <p className={cn("text-sm truncate", isUnread ? "font-bold text-slate-900" : "font-semibold text-slate-800")}>
                        {conv.lead.first_name} {conv.lead.last_name}
                      </p>
                      <span className="text-[10px] text-slate-400 flex-shrink-0">{formatTime(conv.last_message_at)}</span>
                    </div>

                    {/* Channel Tag inline */}
                    <div className="flex items-center gap-1 mb-1.5">
                      <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium flex items-center gap-1.5 capitalize">
                        {CHANNEL_ICONS[conv.channel]}
                        {conv.channel}
                      </span>
                    </div>

                    {/* Message Preview Snippet */}
                    <p className="text-[12px] text-slate-500 truncate mt-0.5 leading-snug">
                      {isUnread ? <span className="font-medium text-slate-700">Nuevo mensaje entrante...</span> : "Último mensaje de la conversación..."}
                    </p>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* CENTER PANEL – Chat */}
      {selectedConv ? (
        <div className="flex-1 flex flex-col bg-[#f8fafc] relative">
          {/* Chat Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white">
            <div className="flex items-center gap-4">
              <h3 className="text-lg font-bold text-slate-800">
                {selectedConv.lead.first_name} {selectedConv.lead.last_name}
              </h3>
              <span className="bg-slate-100 text-slate-600 text-xs px-2 py-1 rounded-md capitalize font-medium">
                {selectedConv.channel}
              </span>
            </div>
          </div>

          {/* Messages Container */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {loadingMsgs ? (
              <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-slate-300" /></div>
            ) : messages.map((msg, idx) => {
              const isFromLead = msg.sender_type === 'lead'
              const isAI = msg.sender_type === 'ai'
              const isSystem = msg.sender_type === 'system'

              if (isSystem) return (
                <div key={msg.id} className="text-center text-xs text-slate-400 py-2">
                  <span className="bg-slate-100 px-3 py-1 rounded-full">{msg.content}</span>
                </div>
              )

              return (
                <div key={msg.id} className={cn('flex gap-3', isFromLead ? 'justify-start' : 'justify-end')}>
                  {isFromLead && (
                    <div className="w-8 h-8 rounded-full bg-[#cbd5e1] flex items-center justify-center text-xs font-bold text-white flex-shrink-0 mt-1">
                      {selectedConv.lead.first_name[0]}
                    </div>
                  )}

                  <div className={cn(
                    'max-w-[70%] flex flex-col',
                    isFromLead ? 'items-start' : 'items-end'
                  )}>
                    <div className={cn(
                      'px-5 py-3 text-[14px] leading-relaxed shadow-[0_1px_2px_rgba(0,0,0,0.05)] relative',
                      isFromLead ? 'bg-[#f1f5f9] text-slate-800 rounded-2xl rounded-tl-sm' :
                        isAI ? 'bg-[#f3e8ff] text-[#581c87] rounded-2xl rounded-tr-sm' :
                          'bg-[#e0e7ff] text-[#1e3a8a] rounded-2xl rounded-tr-sm'
                    )}>
                      {isAI && (
                        <div className="flex items-center gap-1.5 mb-1 bg-[#ede9fe] w-fit px-2 py-0.5 rounded-md">
                          <Bot className="w-3 h-3 text-purple-600" />
                          <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wide">AI Copilot</span>
                        </div>
                      )}

                      <div className="whitespace-pre-wrap">{msg.content}</div>

                      <div className={cn(
                        "flex items-center gap-1 min-w-[50px] justify-end mt-1",
                        isFromLead ? "text-slate-400" : isAI ? "text-purple-400" : "text-blue-400"
                      )}>
                        <span className="text-[10px]">{formatTime(msg.created_at)}</span>
                        {!isFromLead && <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
            <div ref={messagesEndRef} className="h-4" />
          </div>

          {/* Floating Input Card Card */}
          <div className="p-6 pt-0 mt-auto bg-gradient-to-t from-[#f8fafc] via-[#f8fafc] to-transparent">
            {aiActive && (
              <div className="mb-3 mx-auto w-fit bg-purple-100 text-purple-800 text-xs font-medium px-4 py-1.5 rounded-full flex items-center gap-2 shadow-sm">
                <Bot className="w-4 h-4" /> El Agente IA está gestionando este chat
                <button onClick={() => setAiActive(false)} className="ml-2 underline hover:text-purple-900">Desactivar</button>
              </div>
            )}

            <div className={cn(
              "bg-white rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-slate-200 overflow-hidden flex flex-col transition-all",
              aiActive ? "opacity-50 pointer-events-none" : ""
            )}>
              {/* Top toolbar */}
              <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-100">
                <button className="flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Reply
                  <ChevronDown className="w-3 h-3 opacity-50" />
                </button>
              </div>

              <textarea
                className="w-full resize-none p-4 text-sm text-slate-800 focus:outline-none min-h-[80px]"
                placeholder="Escribe tu mensaje..."
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
              />

              {/* Bottom toolbar */}
              <div className="flex items-center justify-between px-4 py-3 bg-white">
                <div className="flex gap-1 text-slate-400">
                  <button className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 transition"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"></path></svg></button>
                  <button className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 transition"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"></path></svg></button>
                  <button className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 transition"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg></button>
                  <button className="w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 transition"><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"></path></svg></button>
                </div>
                <button
                  onClick={handleSend}
                  disabled={sending || !input.trim()}
                  className="bg-slate-900 text-white font-medium text-sm rounded-xl px-5 py-2 hover:bg-slate-800 disabled:opacity-50 transition flex items-center gap-2"
                >
                  {sending ? 'Enviando...' : 'Send'}
                  {!sending && <ChevronDown className="w-3.5 h-3.5 opacity-70" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-gray-400">
          <div className="text-center">
            <MessageSquare className="w-12 h-12 mx-auto mb-3 text-gray-200" />
            <p className="text-sm">Selecciona una conversación</p>
          </div>
        </div>
      )}

      {/* RIGHT PANEL – Lead details */}
      {selectedConv ? (
        <div className="w-[300px] flex-shrink-0 border-l border-slate-200 overflow-y-auto bg-white flex flex-col">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-800">Details</h3>
            <button
              onClick={() => setAiActive(!aiActive)}
              className={cn(
                "flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md transition",
                aiActive ? "text-purple-600 bg-purple-50" : "text-slate-500 bg-slate-100"
              )}
            >
              <Bot className="w-3.5 h-3.5" /> AI Copilot
            </button>
          </div>

          {/* Accordion 1: Information */}
          <div className="border-b border-slate-100">
            <button className="w-full flex items-center justify-between p-4 text-sm font-bold text-slate-800">
              Information
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </button>
            <div className="px-4 pb-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Assignee</span>
                <span className="font-medium flex items-center gap-2">
                  <div className="w-5 h-5 bg-slate-200 rounded-full flex items-center justify-center text-[8px]">A</div>
                  {selectedConv.lead.assigned_agent?.name || 'Unassigned'}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Priority</span>
                <span className="font-medium text-green-600 flex items-center gap-1">
                  <div className="w-3 flex gap-0.5 items-end h-3">
                    <div className="w-1 h-1 bg-green-500 rounded-sm"></div>
                    <div className="w-1 h-2 bg-green-500 rounded-sm"></div>
                    <div className="w-1 h-3 bg-slate-200 rounded-sm"></div>
                  </div>
                  Low
                </span>
              </div>
            </div>
          </div>

          {/* Accordion 2: Contact */}
          <div className="border-b border-slate-100">
            <button className="w-full flex items-center justify-between p-4 text-sm font-bold text-slate-800">
              Contact
              <ChevronDown className="w-4 h-4 text-slate-400 rotate-180" />
            </button>
            <div className="px-4 pb-4 space-y-3">
              <div className="grid grid-cols-[80px_1fr] text-sm items-start">
                <span className="text-slate-500 pt-0.5">Name</span>
                <span className="font-medium text-slate-900">{selectedConv.lead.first_name} {selectedConv.lead.last_name}</span>
              </div>
              <div className="grid grid-cols-[80px_1fr] text-sm items-start">
                <span className="text-slate-500 pt-0.5">Email</span>
                <span className="font-medium text-slate-900 break-all">{selectedConv.lead.email || '—'}</span>
              </div>
              <div className="grid grid-cols-[80px_1fr] text-sm items-start">
                <span className="text-slate-500 pt-0.5">Location</span>
                <span className="font-medium text-slate-900">{selectedConv.lead.country || '—'}</span>
              </div>
              <div className="grid grid-cols-[80px_1fr] text-sm items-start">
                <span className="text-slate-500 pt-0.5">Phone</span>
                <span className="font-medium text-slate-900">{selectedConv.lead.phone || '—'}</span>
              </div>
              <p className="text-sm font-bold text-slate-800 mt-2 cursor-pointer hover:underline">Show all</p>
            </div>
          </div>

          {/* Other accordion headers (mocked visually) */}
          {['Files', 'Recent Conversations', 'Notes', 'Automations'].map(title => (
            <button key={title} className="w-full flex items-center justify-between p-4 text-sm font-bold text-slate-800 border-b border-slate-100 hover:bg-slate-50">
              {title}
              <svg className="w-4 h-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
