// Shared, fail-closed eligibility gate. Never infer a subscription from a customer's claim.
const OIL = String.raw`(?:oil[\s-]*(?:(?:and|n|&|\+|\/)\s*filter[\s-]*)?change|oil\s*(?:and|n|&|\+|\/)\s*filter|change\s+(?:the\s+|my\s+)?oil|cambio\s+de\s+aceite)`;
const OIL_RE = new RegExp(String.raw`\b${OIL}\b`, 'i');
// "No oil change needed" declines the service; it is not a request. Mirrors public.is_oil_change_request.
const NEGATED_OIL_RE = new RegExp(String.raw`\b(?:no|not|without|never|don['’]?t|doesn['’]?t|didn['’]?t|isn['’]?t|sin)\b[^.,;!?\n]{0,20}?\b${OIL}\b`, 'gi');

export const withoutNegatedOil = (text: unknown) => String(text ?? '').replace(NEGATED_OIL_RE, ' ');
export const isOilChange = (...text: unknown[]) => OIL_RE.test(withoutNegatedOil(text.filter(Boolean).join('\n')));
/** Loose check of a customer's own words, used to confirm an AI summary that claims an oil change. */
export const mentionsOil = (text: unknown) => /\b(?:oil|aceite|lube)\b/i.test(withoutNegatedOil(text));

export const OIL_CHANGE_MEMBERSHIP_REPLY = "Oil changes are only available to active MMAR Care subscribers. We haven't verified an active subscription for you, so no appointment is scheduled. Would you like Mike to send the sign-up details?";
export const OIL_CHANGE_MEMBERSHIP_REPLY_ES = 'Los cambios de aceite son solo para suscriptores activos de MMAR Care. No hemos verificado una suscripción activa para usted, así que no hay una cita programada. ¿Quiere que Mike le envíe los detalles para inscribirse?';
export const isOilChangeReply = (body: unknown) => [OIL_CHANGE_MEMBERSHIP_REPLY, OIL_CHANGE_MEMBERSHIP_REPLY_ES].some(r => String(body ?? '').trim().startsWith(r.slice(0, 45)));

export async function hasOilChangeMembership(sb: any, phone?: string | null, customerId?: string | null): Promise<boolean> {
  try {
    const { data, error } = await sb.rpc('oil_change_eligible', { _phone: phone || '', _customer_id: customerId || null });
    return !error && data === true;
  } catch {
    return false;
  }
}

export async function oilChangeBlocked(sb: any, req: any, incoming = '') {
  if (!isOilChange(req.service_type, req.description, req.notes, incoming)) return false;
  return !(await hasOilChangeMembership(sb, req.customer_phone, req.customer_id));
}
