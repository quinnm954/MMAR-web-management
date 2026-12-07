// AI text receptionist: answers any inbound text that the booking bot isn't already handling.
import { sendSms, digits, openSlots, label12, isSlotOpen, friendlyDate } from './booking-bot.ts';
import { receptionistSlots, receptionistFromDate, requestsMorning } from './receptionist-times.ts';
import { smsAllowed } from './missed-call.ts';
import { oilChangeBlocked, isOilChange, isOilChangeReply, mentionsOil, withoutNegatedOil, OIL_CHANGE_MEMBERSHIP_REPLY, OIL_CHANGE_MEMBERSHIP_REPLY_ES } from './oil-change-eligibility.ts';
import { withCustomerCodes, FAULT_CODE_RULE } from './fault-codes.ts';
import { checkedTextSlot, saveTextBookingRequest, resolvedTextBooking, missingTextIntake, deferKnownCustomerDetails, type TextBooking, type OpenDay } from './sms-booking-request.ts';

const AI_URL = 'https://ai.gateway.lovable.dev/v1/responses';

async function askAi(system: string, input: { role: string; content: string }[]) {
  const r = await fetch(AI_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('LOVABLE_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'openai/gpt-6-astra', store: false, reasoning: { effort: 'low' }, instructions: system, input }),
  });
  if (!r.ok) throw new Error(`AI ${r.status}: ${await r.text()}`);
  const j = await r.json();
  const text = j.output_text ?? (j.output || []).flatMap((o: any) => o.content || []).map((c: any) => c.text || '').join('');
  const m = String(text).match(/\{[\s\S]*\}/);
  if (!m) throw new Error('AI returned no JSON');
  return JSON.parse(m[0]) as {
    reply: string; handoff?: boolean;
    booking?: TextBooking | null;
    slot?: { date: string; time: string; accepted: boolean } | null;
  };
}

const OIL_CHANGE_FOLLOW_UP = 'Thanks — Mike will follow up with you directly.';
const OIL_CHANGE_FOLLOW_UP_ES = 'Gracias, Mike se comunicará con usted directamente.';

const nowEt = () => new Date().toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export async function handleReceptionistText(sb: any, from: string, body: string, threadId: string) {
  const text = body.trim();
  if (!text || /^\s*(stop|stopall|unsubscribe|cancel|end|quit|start|unstop|help)\s*$/i.test(text)) return;
  const { data: ps } = await sb.from('phone_settings').select('ai_sms_enabled').eq('id', 1).maybeSingle();
  if (ps && ps.ai_sms_enabled === false) return;
  const key = digits(from);
  if (key.length !== 10) return; // short codes / automated senders

  // Skip staff/techs
  const { data: profs } = await sb.from('profiles').select('*').not('phone', 'is', null);
  const prof = (profs || []).find((p: any) => digits(p.phone) === key);
  const { data: emps } = await sb.from('employees').select('phone');
  if ((emps || []).some((e: any) => digits(e.phone) === key)) return;
  if (prof) {
    const { data: roles } = await sb.from('user_roles').select('role').eq('user_id', prof.id);
    if ((roles || []).some((r: any) => r.role !== 'customer' && r.role !== 'user')) return;
  }

  // Don't talk over Mike: skip if a human (non-receptionist) outbound text went out in the last 2h.
  const { data: recent } = await sb.from('sms_messages').select('direction, body, status, created_at')
    .eq('thread_id', threadId).order('created_at', { ascending: false }).limit(20);
  const twoH = Date.now() - 2 * 3600_000;
  if ((recent || []).some((m: any) => m.direction === 'outbound' && m.status !== 'ai' && new Date(m.created_at).getTime() > twoH)) return;

  // Customer context
  let ctx = 'Unknown number (not a saved customer).';
  if (prof) {
    const { data: veh } = await sb.from('vehicles').select('year, make, model, engine').eq('owner_id', prof.id).limit(5);
    ctx = `Saved customer: ${prof.full_name || 'name unknown'}; address: ${[prof.address_line1, prof.address_line2].filter(Boolean).join(', ') || 'none on file'}; vehicles: ${(veh || []).map((v: any) => [v.year, v.make, v.model, v.engine].filter(Boolean).join(' ')).join('; ') || 'none'}. Greet them by first name and confirm saved details instead of asking again.`;
  }
  const { data: regions } = await sb.from('service_regions').select('name, cities, active, slug');
  const { data: techRegions } = await sb.from('user_service_regions').select('region_slug');
  const staffed = new Set((techRegions || []).map((r: any) => r.region_slug));
  const regionText = (regions || []).filter((r: any) => r.active).map((r: any) =>
    `${r.name}${staffed.has(r.slug) ? '' : ' (WAITLIST ONLY: no tech yet — take details, no prices or times)'}: ${(r.cities || []).join(', ')}`).join('\n') || 'Fort Myers, Lehigh Acres';

  const rawHistory = [...(recent || [])].reverse().slice(-14).map((m: any) => ({
    role: m.direction === 'inbound' ? 'user' : 'assistant', content: String(m.body || '').slice(0, 800),
  })).filter((m) => m.content);
  if (!rawHistory.length || rawHistory[rawHistory.length - 1].role !== 'user') rawHistory.push({ role: 'user', content: text });
  // Oil-change decisions rest on the customer's own words, never on our earlier replies or an AI summary.
  const customerWords = rawHistory.filter(m => m.role === 'user').map(m => m.content);
  const askedOil = customerWords.some(m => mentionsOil(m));
  const priorOilReplies = rawHistory.filter(m => m.role === 'assistant' && isOilChangeReply(m.content)).length;
  // Earlier oil-change replies the customer never asked for were misreads; keep them out of the AI's context.
  const history = askedOil ? rawHistory : rawHistory.filter(m => !(m.role === 'assistant' && isOilChangeReply(m.content)));
  const deferDetails = history.some(m => m.role === 'user' && deferKnownCustomerDetails(m.content, Boolean(prof)));

  const flagStaff = (title: string) => sb.rpc('_notify_staff_customer_action', { _title: title, _body: `${prof?.full_name || from}: ${text.slice(0, 120)}`, _link: '/admin/phone' }).then(() => {}, () => {});
  const blockOilChange = async (description: string) => {
    if (!(await oilChangeBlocked(sb, { customer_phone: from, customer_id: prof?.id, description }))) return false;
    const es = /aceite|cambio/i.test(text);
    if (priorOilReplies) {
      // Never loop the same canned reply: a repeat means this customer needs a person.
      await flagStaff('Check texter: oil-change reply repeating');
      const followUp = es ? OIL_CHANGE_FOLLOW_UP_ES : OIL_CHANGE_FOLLOW_UP;
      const lastReply = [...rawHistory].reverse().find(m => m.role === 'assistant')?.content;
      if (lastReply !== OIL_CHANGE_FOLLOW_UP && lastReply !== OIL_CHANGE_FOLLOW_UP_ES && await smsAllowed()) await sendSms(sb, from, followUp, 'ai');
      return true;
    }
    if (await smsAllowed()) {
      await sendSms(sb, from, es ? OIL_CHANGE_MEMBERSHIP_REPLY_ES : OIL_CHANGE_MEMBERSHIP_REPLY, 'ai');
    }
    await flagStaff('Oil change — subscription required');
    return true;
  };
  if (await blockOilChange(text)) return;

  const morningRequested = history.some(m => m.role === 'user' && requestsMorning(m.content));
  let availability = 'Availability could not be checked. Take the preferred day and ask Mike to follow up; do not invent a time.';
  let days: OpenDay[] = [];
  try {
    days = receptionistSlots(await openSlots(sb, receptionistFromDate(null), 10), morningRequested);
    availability = days.map(day => `${day.date}: ${day.slots.length ? day.slots.map(label12).join(', ') : 'no openings'}`).join('\n');
  } catch (error) { console.error('sms availability', error); }

  const system = `You are the text receptionist for MMAR — Mike's Mobile Auto Repair, a mobile mechanic (we come to the customer). Now: ${nowEt()} Eastern.
Reply in the customer's language (English or Spanish). Warm, casual, very brief: 1–2 short sentences. Never claim to be Mike; you text for the shop.
Service areas:
${regionText}
Rules:
- Do not mention Mike's service vehicle being down or waiting on parts, even if earlier messages mention it. That notice has ended.
- Never offer appointments before Monday Nov 2, 2026. After that date, continue the next-day minimum, not a rolling next-week delay.
- Sunday closure applies ONLY to the service appointment date, not the day someone contacts us. Answer texts, help customers, collect details, and accept booking requests on Sundays for service Monday through Saturday. NEVER offer or accept service scheduled for Sunday, even if requested. If they want Sunday service, explain that service is closed Sundays and offer the next checked Monday–Saturday opening, no earlier than tomorrow, for Mike to approve. Do not tell Sunday texters to contact us another day just because it is Sunday.
- We do NOT offer tire work, alignments, or pre-purchase inspections. Say so briefly.
- Oil changes ONLY for MMAR Care members (our maintenance plan); pitch it briefly and offer to have Mike text sign-up details.
- Parts sourcing: whenever parts come up, FIRST suggest they order from the Advance Auto Parts website (advanceautoparts.com) with same-day delivery, and we install. If they insist we provide the parts, agree — we'll source them and Mike includes them in the written quote.
- Competitor quotes: if someone mentions a price or quote from another shop or service (e.g. Valyou), say Mike can review it and ask them to text a photo or screenshot of the itemized quote (line items showing parts and labor) to 813-501-7572. Never promise to match or beat it, and never state a matched price; Mike decides.
- The only price you may give is the diagnosis fee, only for unknown problems (warning light, noise, no-start, "not sure"): $100, with $50 credited to repair labor if they go ahead. Never quote labor, parts or repair prices — Mike sends a written quote.
- Default to noon–5 PM Eastern, except from Monday Nov 2, 2026 on the default is 10 AM–5 PM; before that, morning times only when the customer explicitly asks. When asked for tomorrow (or another day), OFFER the earliest checked time on that day in the same reply as any missing-detail question. Do not just call it a preferred day or wait for a name/address before offering. If that day has no openings, say so and offer the next listed day. All offers are pending Mike's final approval, NOT confirmed appointments. Call them booking requests; never say booked, scheduled, confirmed, "you're set" or "see you" about a request. Appointments start the next day at the earliest. If availability failed, do not invent a time.
- Whenever offering or discussing a specific time, fill "slot" with its OPEN date/time. Set accepted=true ONLY when the customer chooses or agrees to that specific time, never just because they ask for tomorrow. Save an accepted time as a pending booking request even while collecting missing details. Never say a request was saved before it is saved. Use natural dates/times in the reply, not raw JSON formats.
OPEN times (Eastern, accounting for appointments, travel and blocked time):
${availability}
- For every potential customer requesting service, collect their actual name, service street address with city and ZIP (city alone is NOT an address), vehicle year/make/model, problem and preferred day. Ask engine size once; if unknown, move on. Ask the next missing detail in each reply and continue intake after a time is chosen; do not end with just a time acknowledgment. Don't re-ask known details. Always fill "booking" with ALL details known from the conversation on each service-intake turn, even when incomplete, so new answers are saved. Never use a city as the name or invent details. Mike must review and confirm every request.
- For a saved customer who says Mike already knows their details, acknowledge that and leave missing details to Mike. Do not ask the same intake questions again or invent their address. ${deferDetails ? 'This customer already said Mike knows: do not ask for name or address again; hand off missing details to Mike.' : ''}
- ${FAULT_CODE_RULE}
- If they ask for Mike/a person, are upset, or it's urgent/unsafe, set handoff=true and say Mike will reach out shortly.
- Payment: cash is not accepted; customers pay the invoice, not the technician.
- If the message needs no reply (e.g. "thanks", "ok", emoji), reply with an empty string.
Customer: ${ctx}
Respond ONLY with JSON: {"reply": string, "handoff": boolean, "slot": null or {"date": "YYYY-MM-DD", "time": "HH:MM", "accepted": boolean}, "booking": null or {"customer_name": string, "vehicle_info": string, "description": string, "service_address": string, "preferred_day": string}}`;

  let ai;
  try { ai = await askAi(system, history); }
  catch (e) { console.error('sms receptionist ai', e); return; }

  if (ai.booking?.description && isOilChange(ai.booking.description)) {
    if (askedOil) {
      if (await blockOilChange(ai.booking.description)) return;
    } else {
      // The AI summary claims an oil change the customer never asked for: keep their request moving on their own words and flag it.
      await flagStaff('Check texter: possible oil-change misread');
      ai.booking.description = withoutNegatedOil(customerWords.slice(-3).join(' ')).replace(/\s+/g, ' ').trim().slice(0, 500) || 'Service request (see texts)';
    }
  }

  // Codes the customer texted are recorded even when the AI summary leaves them out.
  if (ai.booking?.description) ai.booking.description = withCustomerCodes(ai.booking.description, customerWords.join(' ')).slice(0, 2000);

  const slot = checkedTextSlot(ai.slot, days);
  let reply = String(ai.reply || '').trim();
  const spanish = /mañana|puedes|nombre|dirección|ya sabe|ya lo sabe/i.test(text);
  const contactQuestion = (booking: TextBooking) => {
    const missing = missingTextIntake(booking);
    if (deferDetails || !missing.length) return '';
    return spanish ? ` ¿Me das ${missing.map(f => f === 'name' ? 'tu nombre' : f === 'service street address' ? 'la dirección donde está el vehículo' : 'el año, marca y modelo del vehículo').join(' y ')}?`
      : ` What's your ${missing.join(' and ')}?`;
  };
  if (ai.slot && (!slot || !(await isSlotOpen(sb, slot.date, slot.time).catch(() => false)))) {
    reply = (spanish ? 'No pude verificar ese horario; Mike revisará la disponibilidad.'
      : "I couldn't verify that time; Mike will check availability.") + contactQuestion(resolvedTextBooking(ai.booking || {}, prof));
  } else if (ai.booking?.description) {
    try {
      const saved = await saveTextBookingRequest(sb, from, ai.booking, slot, prof);
      if (slot?.accepted) {
        const time = label12(Number(slot.time.slice(0, 2)) * 60 + Number(slot.time.slice(3)));
        reply = /mañana|puedes|nombre|dirección/i.test(text)
          ? `Listo, envié una solicitud de cita para ${friendlyDate(slot.date)} a las ${time}. Todavía no es una cita confirmada; Mike le enviará un texto para confirmar.`
          : `Got it — I've sent a booking request for ${friendlyDate(slot.date)} at ${time}. This is not a confirmed appointment yet; Mike will text you to confirm.`;
        reply += contactQuestion(saved);
      } else if (!ai.handoff && !deferDetails && missingTextIntake(saved).length) {
        // Keep answers and checked offers; add intake only when no intake question is present.
        if (!/\b(?:name|address|year|make|model|nombre|direcci[oó]n|año|marca|modelo)\b[^?]*\?/i.test(reply)) {
          reply = (reply + contactQuestion(saved)).trim();
        }
      }
    } catch (error) {
      console.error('sms booking save', error);
      reply = "I couldn't save your request yet; Mike will follow up to confirm availability.";
    }
  } else if (slot?.accepted) {
    reply = "Mike will follow up about that time; it isn't confirmed yet." + contactQuestion(resolvedTextBooking({}, prof));
  }
  if (deferKnownCustomerDetails(text, Boolean(prof))) {
    reply = spanish ? 'Entendido, dejaré que Mike revise los detalles que faltan y te confirme.'
      : "Got it—I'll leave the remaining details to Mike and have him follow up to confirm.";
    ai.handoff = true;
  }
  if (ai.handoff) {
    await sb.rpc('_notify_staff_customer_action', { _title: 'Texter wants Mike', _body: `${prof?.full_name || from}: ${text.slice(0, 120)}`, _link: '/admin/phone' }).then(() => {}, () => {});
  }
  if (!reply || !(await smsAllowed())) return;
  await sendSms(sb, from, reply, 'ai');
}
