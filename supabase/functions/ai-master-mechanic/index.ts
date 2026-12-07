// Staff-only AI Master Mechanic chat. Streams the reply as SSE and saves both sides of the thread.
// Prompts and the work-order context live on the server; the browser only sends mode + message.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@3.23.8'
import { streamResponse, GatewayError } from 'npm:@lovable.dev/ai-gateway@0.1.22'
import type {} from '../_shared/ai-gateway/models.d.ts'
import { corsHeaders, json, requireStaff } from '../_shared/staff-auth.ts'
import { SYSTEM_PROMPTS, buildJobContext, canAccessJob } from '../_shared/master-mechanic.ts'

const Body = z.object({
  mode: z.enum(['technician', 'admin']),
  message: z.string().trim().min(1).max(4000),
  appointment_id: z.string().uuid().nullish(),
})

const HISTORY_LIMIT = 24

function friendlyError(e: unknown): string {
  if (e instanceof GatewayError) {
    console.error('ai-master-mechanic gateway error', JSON.stringify(e.toJSON()))
    if (e.code === 'payment_required') return 'The shop is out of AI credits. Add credits in Settings, then ask again.'
    if (e.code === 'rate_limited') return 'The assistant is busy right now. Wait a minute and ask again.'
    return 'The assistant could not answer just now. Your question is saved — try again.'
  }
  console.error('ai-master-mechanic error', e)
  return 'Something went wrong while answering. Your question is saved — try again.'
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const auth = await requireStaff(req)
  if (auth instanceof Response) return auth
  const userId = auth.userId

  const parsed = Body.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400)
  const { mode, message } = parsed.data
  const appointmentId = parsed.data.appointment_id ?? null

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: roleRows } = await db.from('user_roles').select('role').eq('user_id', userId)
  const roles = (roleRows ?? []).map((r: { role: string }) => r.role)

  let context = ''
  if (appointmentId) {
    const { data: job } = await db.from('appointments')
      .select('id, repair_order_number, service_type, description, technician_notes, status, fault_codes, vehicle_id, assigned_technician_id')
      .eq('id', appointmentId).maybeSingle()
    if (!job || !canAccessJob(roles, userId, job)) return json({ error: 'You do not have access to this work order' }, 403)
    const { data: vehicle } = job.vehicle_id
      ? await db.from('vehicles').select('year, make, model, engine, trim, vin, current_mileage').eq('id', job.vehicle_id).maybeSingle()
      : { data: null }
    let maintenance: unknown[] = []
    if (mode === 'admin' && job.vehicle_id) {
      const { data } = await db.from('vehicle_master_checklist_items')
        .select('category, label, status, measurement, severity_note')
        .eq('vehicle_id', job.vehicle_id).eq('is_hidden', false).in('status', ['urgent', 'due_soon'])
        .order('sort_order').limit(40)
      maintenance = data ?? []
    }
    context = buildJobContext({ job, vehicle, maintenance: maintenance as never })
  }

  // One shared thread per work order; one private general thread per staff member.
  const findThread = () => {
    const q = db.from('ai_mechanic_threads').select('id')
    return (appointmentId ? q.eq('appointment_id', appointmentId) : q.is('appointment_id', null).eq('created_by', userId)).maybeSingle()
  }
  let { data: thread } = await findThread()
  if (!thread) {
    const ins = await db.from('ai_mechanic_threads').insert({ appointment_id: appointmentId, created_by: userId }).select('id').maybeSingle()
    thread = ins.data ?? (await findThread()).data
  }
  if (!thread) return json({ error: 'Could not open the conversation' }, 500)
  const threadId = thread.id as string

  const { data: prior } = await db.from('ai_mechanic_messages').select('role, content')
    .eq('thread_id', threadId).order('created_at', { ascending: false }).limit(HISTORY_LIMIT)
  const history = (prior ?? []).reverse().map((m: { role: string; content: string }) => ({
    role: m.role === 'assistant' ? 'assistant' as const : 'user' as const,
    content: m.content.slice(0, 6000),
  }))

  const { data: userMsg, error: userErr } = await db.from('ai_mechanic_messages')
    .insert({ thread_id: threadId, role: 'user', mode, content: message, created_by: userId }).select('id').single()
  if (userErr) return json({ error: 'Could not save your message' }, 500)
  await db.from('ai_mechanic_threads').update({ updated_at: new Date().toISOString() }).eq('id', threadId)

  const encoder = new TextEncoder()
  const stop = new AbortController() // fired only when the user presses Stop (the browser cancels the request)
  let full = ''
  let saved = false
  const saveReply = async () => {
    if (saved || !full.trim()) return null
    saved = true
    const { data } = await db.from('ai_mechanic_messages')
      .insert({ thread_id: threadId, role: 'assistant', mode, content: full }).select('id').single()
    return (data?.id as string | undefined) ?? null
  }

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: unknown) => {
        try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)) } catch { /* client left */ }
      }
      send({ type: 'meta', thread_id: threadId, user_message_id: userMsg.id })
      try {
        const stream = await streamResponse({
          model: 'openai/gpt-6-astra',
          instructions: context ? `${SYSTEM_PROMPTS[mode]}\n\n${context}` : SYSTEM_PROMPTS[mode],
          input: [...history, { role: 'user', content: message }],
          reasoning: { effort: 'low' },
        }, { signal: stop.signal, metadata: { feature: 'ai-master-mechanic', mode } })
        for await (const event of stream) {
          if (event.type === 'response.output_text.delta' && event.delta) {
            full += event.delta
            send({ type: 'delta', text: event.delta })
          } else if (event.type === 'response.refusal.delta' && event.delta) {
            full += event.delta
            send({ type: 'delta', text: event.delta })
          }
        }
        const id = await saveReply()
        send({ type: 'done', message_id: id })
      } catch (e) {
        if (stop.signal.aborted) { await saveReply(); return }
        const id = await saveReply()
        send({ type: 'error', message: friendlyError(e), message_id: id })
      } finally {
        try { controller.close() } catch { /* already closed */ }
      }
    },
    async cancel() {
      stop.abort()
      await saveReply()
    },
  })

  return new Response(body, {
    headers: { ...corsHeaders, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no' },
  })
})
