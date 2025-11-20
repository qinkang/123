import { serve } from 'https://deno.land/std@0.207.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.48.0'
import { corsHeaders } from '../_shared/cors.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const watiSecret = Deno.env.get('WATI_WEBHOOK_SECRET')!

const supabase = createClient(supabaseUrl, supabaseKey)

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const signature = req.headers.get('x-wati-signature')
  const payload = await req.text()

  if (!signature || signature !== watiSecret) {
    return new Response('unauthorized', { status: 401, headers: corsHeaders })
  }

  const body = JSON.parse(payload)
  const { eventType, message, waId, tenantSlug } = body

  // 根据租户 slug 获取租户并附带 tenant_id 以供 RLS 使用
  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, wati_api_key')
    .eq('slug', tenantSlug)
    .single()

  if (!tenant) return new Response('tenant not found', { status: 404, headers: corsHeaders })

  // upsert 联系人
  const { data: contact } = await supabase
    .from('contacts')
    .upsert({ tenant_id: tenant.id, phone: waId, name: message?.senderName }, { onConflict: 'tenant_id,phone' })
    .select('id')
    .single()

  // 确保会话存在
  const { data: conversation } = await supabase
    .from('conversations')
    .upsert({ tenant_id: tenant.id, contact_id: contact!.id, session_tag: body.sessionTag }, { onConflict: 'tenant_id,contact_id' })
    .select('id, session_tag')
    .single()

  if (eventType === 'message') {
    await supabase.from('messages').insert({
      tenant_id: tenant.id,
      conversation_id: conversation!.id,
      direction: 'inbound',
      sender: waId,
      body: message.text,
      tags: ['wati:webhook'],
      wati_message_id: message.id,
    })

    // 入站消息入队，触发 AI 回复
    await supabase.functions.invoke('rag-reply', {
      body: { tenantId: tenant.id, conversationId: conversation!.id, message: message.text, contactId: contact!.id },
      headers: { Authorization: `Bearer ${supabaseKey}` },
    })
  }

  return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
})
