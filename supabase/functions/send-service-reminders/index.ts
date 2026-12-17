import { requireInternal } from '../_shared/internal-auth.ts';
import { contactBlocked } from '../_shared/contact-block.ts';
import { enrollSuffix } from '../_shared/enroll.ts';
import { autoTextsPaused } from '../_shared/receptionist-switch.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.95.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/twilio';
const SHOP_NAME = 'MMAR Care';

async function sendSms(to: string, body: string): Promise<{ ok: boolean; error?: string; sid?: string }> {
  if (await contactBlocked({ phone: to })) return { ok: false, error: 'suppressed: unhappy customer' };
  const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
  const TWILIO_API_KEY = Deno.env.get('TWILIO_API_KEY');
  const TWILIO_FROM = Deno.env.get('TWILIO_FROM_NUMBER');
  if (!LOVABLE_API_KEY || !TWILIO_API_KEY || !TWILIO_FROM) {
    return { ok: false, error: 'Twilio not configured' };
  }
  const tw = await fetch(`${GATEWAY_URL}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      'X-Connection-Api-Key': TWILIO_API_KEY,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: to, From: TWILIO_FROM, Body: body }),
  });
  const data = await tw.json();
  if (!tw.ok) return { ok: false, error: data?.message || 'Twilio error' };
  return { ok: true, sid: data.sid };
}

Deno.serve(async (req) => {
  const denied = await requireInternal(req);
  if (denied) return denied;

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  if (await autoTextsPaused(sb)) return Response.json({ skipped: 'automatic texts paused' });
  const sent: any[] = [];
  const errors: any[] = [];

  // Appointment reminders live only in send-appointment-reminders (24h + 2h) to avoid double texts.
  const now = new Date();

  // 2) Service recommendations: due within next 14 days OR overdue mileage
  const in14 = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  const { data: recs } = await sb
    .from('service_recommendations')
    .select('id, customer_id, vehicle_id, recommendation, due_date, due_mileage, status')
    .eq('status', 'pending')
    .or(`due_date.lte.${in14.toISOString().split('T')[0]},due_mileage.not.is.null`);

  for (const rec of recs || []) {
    const { data: existing } = await sb
      .from('service_reminders_sent')
      .select('id')
      .eq('reminder_type', 'recommendation_due')
      .eq('reference_id', rec.id)
      .maybeSingle();
    if (existing) continue;

    // Mileage check: skip if due_mileage > current_mileage + 500
    if (rec.due_mileage && rec.vehicle_id) {
      const { data: v } = await sb.from('vehicles').select('current_mileage').eq('id', rec.vehicle_id).maybeSingle();
      if (v?.current_mileage && rec.due_mileage > v.current_mileage + 500) continue;
    }

    const { data: thread } = await sb
      .from('sms_threads')
      .select('phone')
      .eq('customer_id', rec.customer_id)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!thread?.phone) continue;

    const dueText = rec.due_date ? ` by ${rec.due_date}` : rec.due_mileage ? ` at ${rec.due_mileage} miles` : '';
    const msg = `${SHOP_NAME}: Your vehicle is due for ${rec.recommendation}${dueText}. Reply BOOK to schedule.${await enrollSuffix(sb, rec.customer_id)}`;
    const res = await sendSms(thread.phone, msg);
    await sb.from('service_reminders_sent').insert({
      customer_id: rec.customer_id,
      reminder_type: 'recommendation_due',
      reference_id: rec.id,
      phone: thread.phone,
      message: msg,
      status: res.ok ? 'sent' : 'failed',
      error: res.error,
    });
    if (res.ok) sent.push({ type: 'recommendation_due', id: rec.id }); else errors.push({ id: rec.id, error: res.error });
  }

  return new Response(JSON.stringify({ sent: sent.length, errors: errors.length, details: { sent, errors } }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
