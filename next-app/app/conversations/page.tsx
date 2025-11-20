'use client'

import { useEffect, useState } from 'react'
import { createClient } from '../../lib/supabaseClient'

type Message = {
  id: string
  conversation_id: string
  direction: 'inbound' | 'outbound'
  body: string
  created_at: string
  ai_confidence: number | null
}

type Conversation = {
  id: string
  session_tag: string | null
  contact_id: string
}

export default function Conversations() {
  const supabase = createClient()
  const [messages, setMessages] = useState<Message[]>([])

  useEffect(() => {
    supabase
      .from('messages')
      .select('id, conversation_id, direction, body, created_at, ai_confidence')
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data }) => setMessages(data ?? []))

    const channel = supabase
      .channel('messages-stream')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload) => {
        setMessages((prev) => [payload.new as Message, ...prev].slice(0, 100))
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase])

  return (
    <div className="max-w-4xl mx-auto py-10 space-y-4">
      <h1 className="text-2xl font-bold">实时会话</h1>
      <div className="space-y-2">
        {messages.map((m) => (
          <div key={m.id} className={`p-3 border rounded ${m.direction === 'outbound' ? 'bg-green-50' : 'bg-white'}`}>
            <div className="text-xs text-slate-500">{new Date(m.created_at).toLocaleString()} • {m.direction}</div>
            <div className="text-sm">{m.body}</div>
            {m.ai_confidence && (
              <div className="text-xs text-slate-500">AI 置信度: {m.ai_confidence.toFixed(2)}</div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
