// Owner's on/off switch for the AI receptionist (phone_settings.ai_enabled for calls, ai_sms_enabled for texts).
export const DEFAULT_OFF_MESSAGE =
  "Thanks for calling Mike's Mobile Auto Repair. Mike is probably under a car right now. Please send a text to this number with a short description of the problem and your vehicle info, and he'll call you back as soon as possible. You can also leave a message after the tone.";

const DEFAULT_VOICEMAIL = 'Please leave a message after the tone.';

type CallSettings = { ai_enabled?: boolean | null; voicemail_greeting?: string | null; receptionist_off_message?: string | null } | null | undefined;

/** What an unanswered caller hears before the voicemail beep. */
export function unansweredGreeting(settings: CallSettings): string {
  if (settings?.ai_enabled) return settings.voicemail_greeting?.trim() || DEFAULT_VOICEMAIL;
  return settings?.receptionist_off_message?.trim() || DEFAULT_OFF_MESSAGE;
}

/** False when the owner switched automated text conversations off. A failed read stays quiet: staff still see the text. */
export async function textReceptionistOn(sb: any): Promise<boolean> {
  const { data, error } = await sb.from('phone_settings').select('ai_sms_enabled').eq('id', 1).maybeSingle();
  if (error) return false;
  return !(data && data.ai_sms_enabled === false);
}
