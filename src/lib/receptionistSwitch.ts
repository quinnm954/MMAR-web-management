// The owner's single AI receptionist switch covers calls and texts together.
export type ReceptionistFlags = { ai_enabled?: boolean | null; ai_sms_enabled?: boolean | null };

/** On only when both calls and texts are answered by the receptionist. */
export const receptionistOn = (s: ReceptionistFlags | null | undefined) => !!s?.ai_enabled && s?.ai_sms_enabled !== false;

/** The values the switch saves, so calls and texts never disagree. */
export const receptionistFlags = (on: boolean) => ({ ai_enabled: on, ai_sms_enabled: on });
