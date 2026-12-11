## Things that stay the same

- Your business hours, ring time, forwarding number and voicemail transcription.
- Customers marked do-not-contact are still never answered by the receptionist.
- Appointment reminders, invoices, estimates and receipts still send; the switch only covers the receptionist's conversations.
- Turning it back on needs no re-setup.

## Technical details

- **Data:** add one text column `receptionist_off_message` to `phone_settings` (with the default wording above). No new flag: the master switch writes the existing `ai_enabled` and `ai_sms_enabled` together, so the two can never disagree from this control. The two separate toggles in Phone settings are replaced by the single switch plus the editable message.
- **Calls (`twilio-voice-incoming`):** when `ai_enabled` is false, both voicemail branches (outside hours / no forward number, and missed after dial) say `receptionist_off_message` instead of `voicemail_greeting`, then record as today. Ring-first already happens in this state, so the dial path is unchanged. The decision of which greeting to play moves into a small pure helper so it can be tested.
- **Texts (`twilio-inbound-sms`):** today only the general text receptionist checks `ai_sms_enabled`; the booking-time bot and the open-repair check-in run before that check. Read the flag once in the inbound handler and skip all three automated reply paths when off, while still saving the message, unread count and staff alert.
- **First step of the build:** confirm whether the first automated text after a website booking request, and the repair check-in, send a customer reply; gate any that do with the same flag.
- **UI:** switch row at the top of the Calls and Texts lists in `AdminPhoneHub` (reads/updates `phone_settings`, admin-only by existing access rule), with an "off" banner; `AdminPhoneSettings` gets the same switch and the message textarea.
- **Tests:** off uses the "under a car" message and still records voicemail; off sends no automated text reply; on is unchanged.
- Record the rule in `supabase/functions/AGENTS.md` and the owner's wording in project memory. No live voice-agent re-sync is needed since the agent's own instructions do not change.
