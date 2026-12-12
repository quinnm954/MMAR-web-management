// Office-only: emails the customer on a saved appointment that it is confirmed.
// The recipient and every detail come from the appointment record, never from the request.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@3.23.8'
import { sendAndLog } from '../_shared/send-and-log.ts'
import { corsHeaders, json, requireStaff } from '../_shared/staff-auth.ts'

const Body = z.object({ appointmentId: z.string().uuid() })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const auth = await requireStaff(req, ['owner', 'admin', 'manager', 'service_advisor'])
  if (auth instanceof Response) return auth
  const parsed = Body.safeParse(await req.json().catch(() => ({})))
  if (!parsed.success) return json({ error: 'Invalid appointment' }, 400)
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: appt, error } = await sb.from('appointments')
    .select('id, customer_id, scheduled_at, service_type, status, vehicle:vehicles(year, make, model)')
    .eq('id', parsed.data.appointmentId).maybeSingle()
  if (error) return json({ error: 'Could not load appointment' }, 503)
  if (!appt) return json({ error: 'Appointment not found' }, 404)
  if (!appt.scheduled_at || ['cancelled', 'canceled', 'completed'].includes(appt.status)) return json({ ok: true })
  const { data: p } = await sb.from('profiles').select('full_name, email').eq('id', appt.customer_id).maybeSingle()
  const email = (p?.email || '').trim().toLowerCase()
  if (!email) return json({ ok: true })
  const v = appt.vehicle as { year?: number | null; make?: string | null; model?: string | null } | null
  const vehicle = v ? `${v.year ?? ''} ${v.make ?? ''} ${v.model ?? ''}`.trim() : ''
  const appointmentDate = new Date(appt.scheduled_at).toLocaleString('en-US', {
    timeZone: 'America/New_York', weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
  const r = await sendAndLog({
    templateName: 'appointment-confirmed', recipientEmail: email,
    idempotencyKey: `appt-confirmed-${appt.id}-${appt.scheduled_at}`,
    templateData: { customerName: p?.full_name || undefined, appointmentDate, serviceType: appt.service_type ?? undefined, vehicle: vehicle || undefined },
  })
  // The reply never reveals whether a customer has turned contact off.
  return r.error ? json({ error: 'Could not send confirmation' }, 502) : json({ ok: true })
})
