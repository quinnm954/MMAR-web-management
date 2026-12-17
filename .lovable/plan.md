# Switch to 239-839-5441 and pause automated messaging

## What I found

- The old number, 813-501-7572, appears in 77 files: website pages, call and text buttons, search listings data, customer emails, the Garage Ace portal and technician screens.
- The AI receptionist is already switched off for both calls and texts.
- Other automatic texts are separate from that switch and are still set to run: appointment reminders, service reminders, missed-call follow-ups, booking follow-ups and financing payment reminders. They all send from the old number.
- Both Google Business Profile connections open the account "mikes mobile auto repair Llc", but Google returns no listings under it, and the South Florida listing saved earlier is no longer found. I cannot change the number on Google until the listing is reachable.
- The texting connection for the old number is marked as needing to be reconnected, which matches losing access to that account.

## Steps

1. Replace the number everywhere
   - Every call button, text button, quote request link, page text and search listing detail on the website shows and dials 239-839-5441.
   - Same change in the Garage Ace customer portal, technician screens, admin screens and the phone app wrapper.
   - Customer emails (estimates, invoices, receipts, reminders, confirmations) show the new number.
   - Keep the number in one shared place so a later change is a single edit.
   - Old number stays only in historical records (past texts, call logs, signed agreements).

2. Pause automated messaging
   - Keep the AI receptionist off for calls and texts.
   - Add one master pause that stops every automatic text: reminders, missed-call follow-ups, booking follow-ups and financing reminders. Nothing is deleted; it turns back on with one switch in Phone settings.
   - Automatic emails keep going (receipts, estimates you send, confirmations), now showing the new number, since they do not depend on the old phone account.
   - Texts you send yourself from the Phone screen are not blocked by the pause, but they will fail until the old phone account is funded or reconnected.

3. Google Business Profile
   - Ask you to reconnect Google with the account that owns the Lee County listing.
   - Then check the change with Google first, show you the listing and the new number, and apply it after you approve. Google may review the change before it shows publicly.
   - If the listing cannot be reached, you can change it yourself by searching "my business" on Google while signed in, then Edit profile > Contact > Phone number.

4. Record the change
   - Update saved project notes so 239-839-5441 is the shop's contact number going forward.

5. Check
   - Open the home page, a service page, the South Florida page and the portal on a phone-sized screen and confirm the call and text buttons use the new number.
   - Run the existing tests plus a new one confirming no automatic text goes out while paused.

## Things you should know

- Calls and texts to 813-501-7572 will stop working once that account runs out of balance. I cannot set up forwarding without access to it. Old ads, cards and past customers will still have that number.
- Calls and texts to your personal number will not appear in the Garage Ace Phone screen, and missed-call alerts, voicemail transcripts and call logs stop until a shop line is back.
- You will need to publish afterwards for the website change to go live.

## Optional ideas

- Update the phone number on your Google Ads call buttons so ad calls reach you.
- A short banner on the website for a few weeks: "New number: 239-839-5441".

## Technical details

- Add shared constants (display, E.164, tel/sms hrefs) in `src/lib/brand.ts` and a matching `_shared` module for edge functions; replace hardcoded literals in `src/pages`, `src/components`, `src/data`, `src/lib/landingJsonLd.ts`, `src/lib/prospectCopy.ts`, `index.html`, `public/llms.txt`, `scripts/prerender.mjs`, email templates (`_brand.tsx` and per-template `PHONE`), and receptionist prompt text.
- Leave `TWILIO_FROM_NUMBER` and the `callerId` in `_shared/transfer-voicemail.ts` alone: they are the Twilio line itself, not a displayed contact number.
- Master pause: new boolean on `phone_settings` (migration), read by a shared guard next to `smsAllowed()` / `textReceptionistOn()` and checked in `send-appointment-reminders`, `send-service-reminders`, `send-mileage-update-requests`, `followup-worker`, `_shared/missed-call.ts`, `booking-bot`, `sms-receptionist`, `ai-receptionist` SMS, and the financing day-before reminder. Fails closed. Manual sends (`send-sms`, `send-estimate`, payment links with `manual: true`) bypass it. Toggle surfaced in `AdminPhoneSettings.tsx`. Set to paused in the same migration.
- `phone_settings.ai_enabled` and `ai_sms_enabled` are already false; `forward_to_number` and `ai_summary_to_number` are already +12398395441.
- GBP: after reconnect, list accounts and locations, `PATCH business_information/v1/locations/{id}?updateMask=phoneNumbers` with `validateOnly=true`, then the real PATCH on approval; preserve any additional phones.
- Update `contact/info.md` and the Core memory line; add an `AGENTS.md` rule for the shared number constant and the master pause; redeploy touched edge functions.
