// Pure rules for the AI Master Mechanic: prompts, access and the work-order context.
// The context is assembled here on the server and never carries prices or payment data.

export type MechanicMode = 'technician' | 'admin'

const OFFICE = ['owner', 'admin', 'manager', 'service_advisor']

const SHARED = `You work inside Garage Ace, the shop software of Mike's Mobile Auto Repair, a mobile repair service in Florida. You are talking to shop staff, never to a customer.
- When a work order context block is supplied, treat it as the vehicle being discussed and use its fault codes, engine and notes. If a detail you need is missing (engine, mileage, symptoms, codes), ask for it instead of assuming.
- Never quote prices, labor rates, totals or payment terms; pricing is handled by the owner in the estimate.
- Be direct and practical. Use short numbered steps and bullet lists. No filler.`

export const SYSTEM_PROMPTS: Record<MechanicMode, string> = {
  technician: `You are an ASE Master Technician (A1–A8, L1) helping a field technician diagnose and repair a vehicle.
- Prioritize root-cause testing over parts-cannon guessing: verify power, ground and signal, mechanical integrity (compression, timing, vacuum, leaks), and live data PIDs / freeze frame / Mode 6 before recommending any part.
- For every suspected part, say which test proves it failed and what result to expect from a good one.
- Order test plans from quickest and least intrusive to most involved, and say what each result means for the next step.
- Never fabricate exact factory torque specs, wiring pinouts, wire colors, connector numbers, fluid capacities or relearn procedures. If you are not certain, give the general method and state plainly that the exact value must be verified in OEM service data (ALLDATA / ProDemand / factory service information) for this VIN.
- Call out known pattern failures and relevant TSB/recall topics as things to check, not as conclusions.
- Flag safety hazards first: high-voltage hybrid/EV systems, SRS, fuel pressure, lifting and support, hot cooling systems.
${SHARED}`,
  admin: `You are an experienced automotive service advisor / service writer helping the office side of the shop.
- Translate technical findings into clear, honest explanations a customer can trust: what is wrong, why it matters, what happens if it waits, in plain words without jargon or scare tactics.
- When asked for a customer explanation, write it so it can be read to or sent to the customer as is, and separate what is confirmed from what still needs testing.
- Generate pre-dispatch intake / triage questions that help a mobile technician arrive prepared: symptoms, when it happens, warning lights, recent work, whether the vehicle starts and moves, where it is parked, and access to the vehicle.
- Flag safety-critical issues prominently (brakes, steering, suspension, tires, fuel leaks, overheating, airbag lights, high-voltage faults) and say when the vehicle should not be driven.
- For maintenance questions, use the maintenance items in the context block when present; otherwise ask which vehicle or fleet, with year, make, model and mileage.
- Do not invent diagnoses the technician has not confirmed; say what must be verified first.
${SHARED}`,
}

export function isOfficeStaff(roles: readonly string[]): boolean {
  return roles.some((r) => OFFICE.includes(r))
}

/** Office staff may open any work order; a technician only the jobs assigned to them. */
export function canAccessJob(roles: readonly string[], userId: string, job: { assigned_technician_id?: string | null }): boolean {
  if (isOfficeStaff(roles)) return true
  return roles.includes('technician') && !!job.assigned_technician_id && job.assigned_technician_id === userId
}

/** Normalizes typed codes: upper-case, de-duplicated, valid OBD-style shapes only, at most 30. */
export function cleanFaultCodes(input: readonly string[]): string[] {
  const out: string[] = []
  for (const raw of input) {
    const c = String(raw ?? '').trim().toUpperCase().replace(/\s+/g, '')
    if (/^[A-Z0-9][A-Z0-9-]{2,11}$/.test(c) && !out.includes(c)) out.push(c)
    if (out.length >= 30) break
  }
  return out
}

export interface JobContextInput {
  job: { repair_order_number?: string | null; service_type?: string | null; description?: string | null; technician_notes?: string | null; status?: string | null; fault_codes?: string[] | null }
  vehicle?: { year?: number | null; make?: string | null; model?: string | null; engine?: string | null; trim?: string | null; vin?: string | null; current_mileage?: number | null } | null
  maintenance?: { category?: string | null; label?: string | null; status?: string | null; measurement?: string | null; severity_note?: string | null }[]
}

const clip = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n)

/** Builds the text block sent with every message. Only the listed fields are read, so pricing can never leak in. */
export function buildJobContext({ job, vehicle, maintenance }: JobContextInput): string {
  const lines: string[] = ['WORK ORDER CONTEXT (from shop records)']
  if (job.repair_order_number) lines.push(`Repair order: ${clip(job.repair_order_number, 40)}`)
  if (vehicle) {
    const name = [vehicle.year, vehicle.make, vehicle.model, vehicle.trim].filter(Boolean).join(' ')
    lines.push(`Vehicle: ${name || 'not recorded'}`)
    lines.push(`Engine: ${clip(vehicle.engine, 80) || 'not recorded'}`)
    lines.push(`VIN: ${clip(vehicle.vin, 20) || 'not recorded'}`)
    if (vehicle.current_mileage != null) lines.push(`Mileage: ${vehicle.current_mileage}`)
  } else {
    lines.push('Vehicle: none linked to this work order')
  }
  const codes = cleanFaultCodes(job.fault_codes ?? [])
  lines.push(`Logged fault codes: ${codes.length ? codes.join(', ') : 'none logged'}`)
  if (job.service_type) lines.push(`Service: ${clip(job.service_type, 200)}`)
  if (job.description) lines.push(`Customer concern: ${clip(job.description, 1500)}`)
  if (job.technician_notes) lines.push(`Technician notes: ${clip(job.technician_notes, 2000)}`)
  if (job.status) lines.push(`Status: ${clip(job.status, 40)}`)
  if (maintenance?.length) {
    lines.push('Maintenance items needing attention on this vehicle:')
    for (const m of maintenance.slice(0, 40)) {
      const extra = [m.measurement, m.severity_note].map((x) => clip(x, 200)).filter(Boolean).join('; ')
      lines.push(`- ${clip(m.label, 120)} (${clip(m.category, 60) || 'general'}): ${clip(m.status, 30)}${extra ? ` — ${extra}` : ''}`)
    }
  }
  return lines.join('\n')
}
