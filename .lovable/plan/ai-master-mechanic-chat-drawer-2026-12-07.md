# AI Master Mechanic chat drawer

A slide-over assistant for staff, opened from the main navigation or from inside a work order (repair order). Customers never see it.

## What you will get

**Opening it**
- A "Master Mechanic" button in the admin header and in the technician header (visible on phone and desktop).
- An "Ask Master Mechanic" button inside the admin repair order detail and on each open job in the technician Jobs screen.

**Inside the drawer**
- Mode switcher at the top: "Technician Mode" and "Admin / Service Writer Mode". Technician-only accounts start in Technician Mode; owner, admin, manager and service advisor accounts start in Admin Mode. Anyone on staff can switch.
- When opened from a work order, a badge at the top shows Year, Make, Model, Engine, VIN and the logged fault codes. That information is sent with every message.
- Quick-action chips above the input, changing with the mode:
  - Technician: "Diagnostic test plan for these codes", "Common failure points on this engine", "Verify before replacing part"
  - Admin: "Translate repair for customer approval", "Pre-dispatch triage questions", "Check fleet PM items due"
- Replies appear word by word as they are written, with a Stop button.
- Thumbs-up / thumbs-down under each AI reply; the choice is saved and can be changed.
- Each work order keeps one saved conversation that reopens where it left off. Opened from the navigation, each staff member has their own general conversation.

**Fault codes**
Work orders have no place to record fault codes today. The plan adds one: codes (for example P0301, P0420) can be typed into the badge in the drawer and are saved on the work order for everyone who opens it.

**Kept rules**
- Prices, invoice totals and payment details are never sent to the assistant in either mode, so technicians still never see pricing.
- "Check fleet PM items due" uses the saved maintenance checklist of the work order's vehicle (items marked as needing attention). Opened without a work order, the assistant asks which vehicle or fleet to look at.
- This is a staff tool only and does not bring back customer chat; customer communication stays in Phone.

## Assistant behaviour

- Technician Mode: answers as an ASE Master Technician. Root-cause testing first (power, ground, mechanical integrity, live data PIDs) instead of guessing at parts. Never invents exact factory torque specs or wiring pinouts, and says when OEM service data (ALLDATA / ProDemand) must be checked.
- Admin Mode: answers as an experienced service advisor. Turns technical findings into clear, trustworthy customer explanations, writes pre-dispatch intake questions and flags safety-critical issues.

The two instruction sets live only on the server; the app sends just the chosen mode.

## Technical details

**Database (one migration, additive)**
- `appointments.fault_codes text[] not null default '{}'`.
- `ai_mechanic_threads`: `appointment_id` (nullable, unique when set), `created_by`, timestamps; partial unique index on `created_by` where `appointment_id is null` for the general thread.
- `ai_mechanic_messages`: `thread_id`, `role` (user/assistant), `mode` (technician/admin), `content`, `created_by`, `created_at`; index `(thread_id, created_at)`.
- `ai_mechanic_feedback`: `message_id`, `user_id`, `rating` (up/down), optional `note`; unique `(message_id, user_id)`.
- Grants to `authenticated` and `service_role`, RLS on all three, policies `to authenticated`:
  - office staff (`is_office_staff`) read all work-order threads;
  - a technician reads threads of appointments assigned to them;
  - general threads are readable only by their creator;
  - feedback: users insert/update/read their own rows; office staff read all.
  - Messages are written only by the backend function (service role), so replies cannot be forged from the browser.
- Technicians update fault codes through a small `set_job_fault_codes` RPC limited to their assigned jobs (existing guard triggers on `appointments` stay untouched).

**Backend function `ai-master-mechanic`**
- Verifies the signed-in user and requires a staff role (`requireStaff`); customers get 403.
- Input validated with zod: `mode`, `message`, optional `appointment_id`, `thread_id`.
- Checks the caller may access that work order (office staff, or assigned technician), then loads vehicle (year, make, model, engine, VIN), fault codes, service type, description, technician notes and, for Admin Mode, the vehicle's attention-needed maintenance items without prices. Context is built server-side, never trusted from the browser.
- Saves the user message, calls the built-in AI through `@lovable.dev/ai-gateway` `streamResponse` with the default chat model (`openai/gpt-6-astra`), forwards the stream to the browser as SSE, and saves the full assistant reply (with its message id sent in the final event so thumbs can attach to it).
- Recent thread history (bounded) is included for continuity. No timeouts; aborts only on the user's Stop. Gateway errors (credits, rate limit) return a plain message shown in the drawer.

**Frontend**
- `src/components/mechanic/`: `MasterMechanicDrawer` (shadcn Sheet, right side, full width on phones), `MechanicContextBadge` (with fault-code editing), `MechanicMessage` (markdown + thumbs), `useMasterMechanic` hook (thread load, SSE reading, stop, feedback).
- A small provider mounted in the admin and technician layouts exposes `openMechanic({ appointmentId? })`, used by the header buttons, `RepairOrderDetail` and `TechJobs`.
- Mode defaults and chip lists live in `src/lib/masterMechanic.ts`.
- Uses existing theme tokens (sky blue primary, yellow accent); no hardcoded colors.

**Checks**
- Unit tests for the role-to-default-mode rule and the per-mode chip lists.
- Edge test that a customer role and an unassigned technician are refused, and that the context sent contains no price fields.
- Deploy the function, send a real streamed question from a work order in the preview, confirm the reply, saved thread and a thumbs rating row.
- Add an `AGENTS.md` rule: the assistant's context is assembled server-side and never includes pricing.
