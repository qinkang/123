import { serve } from 'https://deno.land/std@0.207.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.48.0'
import { corsHeaders } from '../_shared/cors.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const supabase = createClient(supabaseUrl, supabaseKey)

async function embed(text: string) {
  const resp = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ input: text, model: 'text-embedding-3-small' }),
  })
  const json = await resp.json()
  return json.data[0].embedding as number[]
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const { tenantId, conversationId, message, contactId } = await req.json()

  // 查找相关文档片段
  const queryEmbedding = await embed(message)
  const { data: chunks } = await supabase.rpc('match_document_chunks', {
    tenant_id: tenantId,
    embedding: queryEmbedding,
    match_count: 5,
  })

  const context = chunks?.map((c: any) => c.content).join('\n') ?? ''
  const prompt = `Use the swim school FAQ to answer parent messages. Context: ${context}. Question: ${message}`

  const chatResp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'You are a helpful swim school assistant. Answer concisely.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.3,
    }),
  })

  const chatJson = await chatResp.json()
  const answer = chatJson.choices?.[0]?.message?.content ?? ''
  const usage = chatJson.usage

  await supabase.from('messages').insert({
    tenant_id: tenantId,
    conversation_id: conversationId,
    direction: 'outbound',
    sender: 'ai-bot',
    body: answer,
    ai_confidence: chatJson.choices?.[0]?.finish_reason === 'stop' ? 0.8 : 0.5,
    ai_version: 'gpt-4o-mini',
    tags: ['ai:rag'],
  })

  // 通过 WATI REST 发送消息
  await fetch(`https://app.wati.io/api/v1/sendSessionMessage/${contactId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${Deno.env.get('WATI_API_KEY')}` },
    body: JSON.stringify({ messageText: answer }),
  })

  // 写入分析计数
  await supabase.from('analytics_daily').upsert({
    tenant_id: tenantId,
    day: new Date().toISOString().slice(0, 10),
    ai_replies: 1,
  }, { onConflict: 'tenant_id,day' })

  return new Response(JSON.stringify({ answer, usage }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
})
