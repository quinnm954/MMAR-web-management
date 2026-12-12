import { legacyAgreementSections, LEGACY_INITIAL_LABELS, COMPANY_DBA as LEGACY_DBA } from './legacyTechAgreement';
import agreementV2 from './techAgreementV2.json';

export const COMPANY_LEGAL = 'Capital Services Management, INC.';
export const COMPANY_DBA = "Mike’s Mobile Auto Repair (MMAR)";
export const AGREEMENT_VERSION = 3;
export const CONTRACTOR_RATE = 50;
export const PAYMENT_METHODS = ['Cash App', 'Venmo'] as const;
export type PaymentMethod = typeof PAYMENT_METHODS[number];
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export type AgreementSection = { title: string; paragraphs: string[]; initialKey?: string };
export const INITIAL_LABELS: Record<string, string> = {
  contractor: 'Independent-contractor relationship',
  pay: 'Weekly flat-rate pay; no payment holds',
  authorized: 'Customer approval and authorized repairs',
  rework: 'Workmanship and correction process',
  damage: 'Customer property and safety',
  insurance: 'Insurance and responsibility for harm',
  nda: 'Confidentiality and customer privacy',
  nonsolicit: 'Customer non-solicitation and non-diversion',
};

export type AgreementSnapshot = {
  version: number;
  title: string;
  companyLegal: string;
  companyDba: string;
  initialLabels: Record<string, string>;
  sections: AgreementSection[];
  customerProtection?: {
    directAndIndirect: true;
    coveredBusinessRelationships: readonly string[];
    intermediariesCovered: true;
    postTerminationMonths: 12;
    protectedCustomersOnly: true;
    unrelatedIndependentWorkAllowed: true;
    exceptions: readonly string[];
    technicianPersonallyBound: true;
    separateEntityAutomaticallyBound: false;
  };
  compensation?: {
    rate: number;
    basis: 'assigned_job_approved_labor_hours';
    frequency: 'weekly';
    methods: readonly PaymentMethod[];
    withholdingAllowed: false;
    customerPaymentRequired: false;
    paperworkPaymentHoldAllowed: false;
    unilateralDeductionsAllowed: false;
  };
};

export function agreementSections(): AgreementSection[] {
  return [
    { title: '1. Engagement, Scope and Independent Business', initialKey: 'contractor', paragraphs: [
      'Company engages Technician to perform individual mobile automotive diagnostic, maintenance and repair assignments accepted by Technician. Each accepted assignment identifies the vehicle, authorized scope and approved labor lines in Garage Ace. There is no promise of a minimum number of assignments, exclusive engagement or guaranteed volume of work. Work is limited to Company-authorized, staffed service areas identified for each assignment.',
      'The parties intend an independent-contractor relationship. Technician may accept or decline offered assignments and, for accepted work, determines the lawful manner and means of performance, using independent professional judgment and Technician’s own business resources. Customer authorization, safety requirements and agreed completion commitments are conditions of the result, not permission for Company to control every method of work. Technician may operate an independent business and serve other clients subject to the narrowly defined confidentiality and non-diversion obligations below.',
      'Actual working practices and applicable law determine employment status; this Agreement alone does not establish classification. Nothing waives minimum wages, overtime, workers’ compensation or other rights where applicable law requires them. No provision creates a partnership, joint venture or agency. Technician cannot bind Company, promise warranty coverage, change prices or enter contracts for Company without express written authority.',
    ] },
    { title: '2. Qualifications, Tools and Expenses', paragraphs: [
      'Technician represents that Technician possesses the competence and any licenses, registrations and certifications legally required for the accepted work. Technician will truthfully disclose qualifications and limitations, maintain a valid driver’s license when driving is required, and decline or stop work that cannot be performed safely or competently. Specialized work, including high-voltage, refrigerant and safety-system work, may be performed only with required training, equipment and lawful authorization.',
      'Unless separately agreed in writing, Technician supplies and maintains a reliable service vehicle, fuel, business-use insurance, diagnostic equipment, hand and power tools, appropriately rated lifting/support equipment, fluid containment materials and personal protective equipment, and bears ordinary independent-business expenses. Company supplies or authorizes customer parts and reimbursable purchases only as agreed in the assignment; Technician may not incur charges in Company’s name without written approval.',
      'Technician is responsible for applicable business and self-employment taxes and will provide a properly completed Form W-9 through a secure channel. Company will make tax reporting and withholding required by law. This does not transfer Company’s own legal obligations or create a waiver of mandatory worker protections.',
    ] },
    { title: '3. Flat-Rate Compensation and Weekly Payment', initialKey: 'pay', paragraphs: [
      'The agreed rate is $50.00 per flat-rate labor hour for completed authorized work on assigned jobs. Compensable hours are the approved labor hours on the assigned jobs’ labor lines for work actually performed by Technician, including any additional labor approved through Company. Compensation equals those labor hours multiplied by $50.00; it is not actual clock time, a percentage of the customer’s invoice, or a rate derived from customer pricing. Hours must not be duplicated between technicians, assignments or repeated labor lines. Partial completion and split assignments must have their completed labor allocation documented and agreed; no unilateral retroactive reduction of an approved allocation is permitted.',
      'Company pays weekly by the Cash App or Venmo method and recipient handle selected in the payment schedule below, on the agreed payment day for the agreed covered work period. Company initiates the transfer on that day and supplies a weekly statement showing assigned jobs, completed approved labor hours, the $50.00 rate, total earned pay and transfer reference. The payment schedule and recipient must be completed before either party signs. No separate drive-time, waiting-time or expense compensation is implied unless agreed in writing or required by law.',
      'There are no payment holds, reserves or unilateral deductions from earned compensation. Payment is not contingent on customer collection, invoice status, inspection forms, photos, mileage, job sign-offs, a damage allegation, a disputed workmanship claim or termination. Documentation remains a separate performance duty; missing paperwork must be addressed without delaying earned pay. Any rework, indemnity or damage recovery claim must be pursued separately through written agreement or lawful dispute resolution, not by offsetting or withholding weekly compensation. Mandatory tax withholding required by law is not a discretionary payment hold.',
      'The company payment method in this schedule is for paying Technician only. It never authorizes Technician to collect a customer’s repair payment. Company bears its outgoing transfer fees; optional instant-transfer fees chosen by Technician are not a deduction by Company. A failed or misdirected transfer must be promptly investigated and corrected; the parties will securely verify a corrected recipient without forfeiting earned compensation.',
    ] },
    { title: '4. Customer Authorization and Honest Repairs', initialKey: 'authorized', paragraphs: [
      'Before beginning work, Technician verifies the assigned vehicle and customer-approved scope. Only authorized diagnostic steps and repairs may be performed. Technician sends additional findings and proposed work to Company; Company obtains any required revised estimate and customer authorization before added work or charges. Technician may explain factual findings but may not quote or change Company prices, guarantee results, obtain unofficial approvals, accept direct customer payments, or make side arrangements for Company work.',
      'Technician must not misrepresent conditions, fabricate findings, install unauthorized or misrepresented parts, conceal damage, pad labor allocations, or use fear or pressure to obtain unnecessary repairs. Applicable Florida motor vehicle repair requirements, including customer estimates, authorization, invoices and records, remain in force. Nothing in this contractor agreement limits the customer’s statutory rights, Company’s customer warranty, or Company’s own compliance responsibilities.',
      'If the authorized work is unsafe, unsuitable or cannot resolve the documented concern, stop the affected work and report findings to Company before proceeding. Explain safety-critical findings accurately, without making unsupported diagnoses or promises. All official pricing, customer approvals, billing and warranty decisions remain with Company.',
    ] },
    { title: '5. Diagnostic Standards and Service Records', paragraphs: [
      'Use reasonable root-cause testing appropriate to the concern, vehicle and approved scope, rather than replacing parts without supporting evidence. Verify applicable manufacturer procedures, torque specifications, fluid requirements and safety precautions using reliable service information. AI suggestions and generic internet information are not substitutes for verified vehicle-specific procedures. Do not invent test results, specifications or diagnostic codes.',
      'Record the concern, relevant findings, tests, completed work, installed parts, mileage, photos and quality checks in Garage Ace as appropriate to the assignment. Document pre-existing damage before work and avoid including unrelated customer or household information. Fault codes are optional: record codes the customer volunteers or diagnostics actually identify; neither customers nor jobs must have a code to receive service. Technician does not require a customer to supply fault codes.',
      'Provide timely, accurate records and report delays or unresolved issues to Company. Records are a separate contractual duty, not a condition for release of weekly earned pay. Customer communications must be factual, respectful and limited to authorized service matters.',
    ] },
    { title: '6. Vehicle, Property and Personal Safety', initialKey: 'damage', paragraphs: [
      'Protect the customer’s vehicle, driveway, premises and belongings. Use appropriate mats, covers, drip pans and containment; manage spills promptly and dispose of fluids, batteries and parts lawfully. Secure keys and access information. Do not enter unrelated areas, remove personal property, use a customer vehicle for personal purposes, or permit unauthorized access or passengers.',
      'Never work beneath a vehicle supported only by a jack. Use rated stands and safe lifting points, wheel restraints, protective equipment and appropriate high-voltage isolation where applicable. No impairment, threats, harassment, unsafe shortcuts or unlawful conduct are permitted during assignments. Stop unsafe work and notify Company immediately; no instruction requires Technician to violate law or safety procedures.',
      'Move or road-test a customer vehicle only with documented authorization, appropriate license and insurance, and only as reasonably needed for the approved work. Report collisions, injuries, spills, lost keys, newly caused damage and safety-critical defects immediately when safe to do so; preserve evidence, assist emergency responders and notify Company without delaying required legal or insurance reports. Do not conceal an incident or make unauthorized admissions or settlements.',
    ] },
    { title: '7. Workmanship, Quality Checks and Corrections', initialKey: 'rework', paragraphs: [
      'Perform work with the skill, care and workmanship reasonably expected of a qualified automotive professional. Complete appropriate leak, function, fastener and safety checks before reporting completion. Notify Company of any unresolved condition and clearly document any customer-declined recommendation; do not report a vehicle safe when the available findings do not support that conclusion.',
      'For a workmanship failure reported within 90 days after completion of the affected repair, Company will give Technician the complaint and supporting information and a reasonable opportunity to inspect and correct the proven workmanship defect at no additional labor compensation. Technician will respond promptly and cooperate on an agreed correction appointment. Emergencies or unreasonable delay may require Company to arrange another qualified repairer to protect the customer.',
      'This correction duty applies only to a substantiated defect in Technician’s workmanship, not an unrelated fault, ordinary wear, customer misuse, or a part defect not caused by Technician’s work. Disputed causation may be reviewed by a mutually acceptable qualified independent professional. Any reasonable, documented correction cost attributable to Technician must be addressed as a separate claim; Company may not deduct it from earned pay. This internal allocation does not shorten or replace any warranty or remedy owed to the customer.',
    ] },
    { title: '8. Insurance and Evidence of Coverage', initialKey: 'insurance', paragraphs: [
      'Before accepting work and throughout accepted assignments, Technician must maintain coverage required by law and coverage appropriate to the work: business-use automobile liability when driving; commercial general liability for operations; and appropriate garagekeepers or equivalent coverage for customer vehicles in Technician’s care, custody or control. Technician and Company must confirm with their insurance professionals that the actual mobile work, road tests, tools, vehicles and customer-property exposures are covered, including relevant exclusions.',
      'Any negotiated coverage limits and additional-insured requirements must be documented in a written insurance schedule before the affected assignment. No unspecified numeric limit is implied. Provide evidence of coverage upon request and promptly report cancellation, nonrenewal, material exclusions or lapses. Do not accept affected work while required coverage is absent. Insurance does not excuse unsafe work or eliminate liability otherwise imposed by law.',
      'Workers’ compensation coverage or any lawful exemption must be determined under applicable law and actual classification. This Agreement does not create an exemption or relieve Company of coverage duties that legally apply. Company may decline future assignments pending appropriate proof without holding compensation already earned.',
    ] },
    { title: '9. Responsibility for Claims and Cooperation', paragraphs: [
      'To the extent permitted by law, Technician will indemnify Company against third-party claims, including customer claims, and reasonable losses and defense costs, only to the extent caused by Technician’s negligent acts or omissions, willful misconduct or material breach in performing accepted assignments. Technician is not responsible under this clause for Company’s own negligence, misconduct, nondelegable duties or unrelated acts of others; responsibility for shared fault must be proportionate.',
      'Company will provide reasonably prompt notice and available supporting information, allow reasonable participation in the defense through appropriately qualified counsel and cooperate with applicable insurers. No settlement imposing an admission, payment obligation or nonmonetary duty on another party may be made without that party’s written consent, not unreasonably withheld. Emergency steps necessary to protect persons or property are not prohibited. Reasonable, documented claims will be resolved separately from weekly pay, without unilateral deductions, payment holds or double recovery.',
      'This Agreement allocates responsibilities between Company and Technician only. It does not bind customers to indemnities, waive customer claims, or eliminate Company’s responsibility to its customers under applicable law and customer agreements.',
    ] },
    { title: '10. Confidentiality, Customer Privacy and Garage Ace', initialKey: 'nda', paragraphs: [
      'Confidential Information includes nonpublic customer and fleet identities, contact details, addresses, VINs, vehicle and service histories, photos, access details, Company pricing and margins, business processes, credentials and nonpublic Garage Ace information. Use it only for accepted Company work; access only records reasonably needed for the assignment. No sale, unrelated use, unauthorized export, personal marketing, public posting, screenshots for unrelated purposes or disclosure to unauthorized people is permitted.',
      'Use individual authorized access, secure devices and reasonable safeguards; do not share credentials or upload customer records to unapproved AI tools or personal services. Report suspected disclosure, device loss or unauthorized access to Company immediately after discovery and cooperate with containment and lawful notification. Do not contact customers about a security incident on Company’s behalf without authorization unless law requires otherwise.',
      'Confidentiality does not cover information demonstrably public without breach, lawfully known before disclosure, independently developed, or lawfully received without a confidentiality duty. Lawful compelled disclosures must be limited to what is required, with advance notice where permitted. Nothing restricts reporting suspected violations to authorities, protected whistleblowing, legally protected worker activity or consultation with legal counsel.',
      'Under 18 U.S.C. § 1833(b), an individual is not liable under federal or state trade-secret law for a confidential disclosure of a trade secret to a government official or attorney solely to report or investigate a suspected legal violation, or in a complaint or other document filed under seal. An individual bringing a retaliation lawsuit may disclose the trade secret to an attorney and use it in court if documents containing it are filed under seal and it is not otherwise disclosed except by court order.',
    ] },
    { title: '11. Records, Work Product and Return of Access', paragraphs: [
      'As between the parties, assignment-specific inspections, photos, test results, service records and customer communications created for Company belong to Company, subject to customer privacy and applicable legal rights. To the extent needed, Technician assigns rights in that work product to Company. Technician retains pre-existing tools, general professional knowledge and independently developed materials, granting only the rights reasonably needed to use anything intentionally incorporated into an assignment record.',
      'Upon termination or request, promptly hand over unfinished-job records, customer property, keys and Company materials, cease unauthorized access, and return or securely delete Company information on personal devices and accounts. Retain only copies legally required or reasonably necessary for a bona fide legal or insurance claim, securely restricted to that purpose and protected by continuing confidentiality. Company must not require destruction of evidence or legally required records. No customer property or records may be retained to pressure payment.',
    ] },
    { title: '12. Limited Customer Non-Solicitation and Non-Diversion', initialKey: 'nonsolicit', paragraphs: [
      'During the engagement, Technician must not divert Company assignments, secretly arrange direct payment, use Company information to steer customers away, or solicit personal side work from Company customers in connection with an assignment. Other independent work remains permitted if it does not misuse confidential information or interfere with accepted Company commitments.',
      'For 12 months after termination, Technician will not directly target or solicit competing automotive repair business from a Company customer or fleet account with whom Technician had material dealings through Company during the preceding 12 months, or whose nonpublic service needs Technician learned through authorized Company access, within the Florida service area in which those dealings occurred. The restriction protects specific customer relationships and confidential information, not all potential customers or Technician’s ability to earn a living.',
      'Documented pre-existing customer relationships, untargeted general advertising and unsolicited customer contact not induced by a prohibited solicitation are excluded, provided Company confidential information is not used. This is not a blanket prohibition on accepting all work or competing throughout Florida. Any restraint must be limited to what applicable law permits and legitimate business interests justify. Company may seek proven damages and legally available injunctive relief, subject to proof and court requirements; no automatic per-customer penalty or guaranteed injunction applies. The parties will obtain Florida attorney review of this restriction before relying on it.',
      'The restrictions in this section apply to Technician’s conduct both directly and indirectly, including conduct through any business Technician owns, operates, controls, manages, works for or assists. Technician must not use such a business, another person, a referral arrangement or an intermediary to carry out customer solicitation, assignment diversion or misuse of Company confidential information that this section prohibits Technician from undertaking personally. This includes arranging for a protected customer or fleet account to move Company work to Technician’s business through prohibited solicitation or diversion.',
      'These obligations bind Technician personally and do not, by themselves, make a separate business entity a party to this Agreement. They do not prohibit lawful unrelated independent work, documented pre-existing customer relationships, untargeted general advertising or genuinely unsolicited customer contact that falls within the existing exceptions and does not involve prohibited diversion or misuse of Company information.',
    ] },
    { title: '13. Termination and Orderly Customer Handoff', paragraphs: [
      'This Agreement begins on the effective date and continues until either party gives written notice of termination; text or email to the designated business contact is acceptable. Company may stop offering assignments immediately for safety concerns, coverage lapses, serious misconduct or material breach. Technician must promptly disclose any accepted work that cannot be completed and cooperate in an orderly handoff without abandoning a vehicle in an unsafe condition.',
      'Termination does not erase earned compensation, permit payment holds or authorize deductions. Company pays completed authorized work on the agreed weekly schedule, including a documented allocation for performed portions of unfinished jobs. Customer property, records and access must be handed over independently of any payment dispute. Accrued rights and obligations concerning workmanship, claims, confidentiality, records, limited customer restrictions and dispute resolution survive for their stated duration or as required by law.',
    ] },
    { title: '14. Notices, Disputes and Governing Law', paragraphs: [
      'The parties will first exchange written notice of a dispute and reasonably available supporting information and attempt a good-faith resolution. This does not delay emergency customer protection, legally required payments, filing deadlines or requests for lawful interim relief. There is no mandatory arbitration or waiver of a jury or statutory remedy under this Agreement.',
      'Florida law governs, with venue in the state courts located in Lee County, Florida, or the federal court having jurisdiction over Lee County, to the extent applicable law permits. Attorneys’ fees and costs may be awarded only where a statute or enforceable written provision permits; this Agreement does not promise automatic fee recovery. Notices may be delivered by text, email or another documented written method to the contacts identified by the parties.',
    ] },
    { title: '15. Entire Agreement and Lawful Changes', paragraphs: [
      'This Agreement and any signed assignment, payment or insurance schedule form the parties’ agreement on this engagement and supersede earlier terms only as expressly agreed prospectively. They do not retroactively change earned pay or previously accrued rights. Material amendments require both parties’ written assent; a later change to Garage Ace screens or templates does not amend a signed agreement.',
      'If a provision is invalid, the remaining provisions continue to the extent lawful. Any court modification of a restrictive covenant must comply with applicable law; the parties do not presume enforceability. No waiver is implied by delay. Technician may not substitute another person for accepted work without Company’s written authorization, verified qualifications and insurance, customer authorization where needed, and confidentiality safeguards; Company remains responsible for its own legal duties.',
    ] },
    { title: '16. Review, Initials and Electronic Signatures', paragraphs: [
      'Each party acknowledges an opportunity to read this Agreement, ask questions and seek independent legal and insurance advice before signing. The compensation schedule must be complete and agreed. Required initials confirm review of the identified sections but do not waive rights that cannot legally be waived. No customer signs or loses rights under this contractor agreement.',
      'The parties consent to electronic records, initials and signatures to the extent permitted by the federal E-SIGN Act and applicable Florida electronic-signature law. Each receives access to a printable copy of the exact version signed, including its compensation schedule and signatures. Counterparts and electronic copies may form one agreement. Changes to signed material terms require a separate amendment or replacement agreement signed by both parties.',
    ] },
  ];
}

export function buildAgreementSnapshot(version = AGREEMENT_VERSION, legacyRate = 40): AgreementSnapshot {
  if (version === 1) return {
    version: 1, title: 'Independent Technician Subcontractor Agreement & Non-Disclosure Agreement',
    companyLegal: COMPANY_LEGAL, companyDba: LEGACY_DBA, initialLabels: LEGACY_INITIAL_LABELS,
    sections: legacyAgreementSections(legacyRate),
  };
  if (version === 2) return structuredClone(agreementV2) as AgreementSnapshot;
  if (version !== AGREEMENT_VERSION) throw new Error('Unsupported agreement version');
  return {
    version: AGREEMENT_VERSION, title: 'Independent Automotive Technician Contractor Agreement',
    companyLegal: COMPANY_LEGAL, companyDba: COMPANY_DBA, initialLabels: INITIAL_LABELS,
    sections: agreementSections(),
    customerProtection: { directAndIndirect: true,
      coveredBusinessRelationships: ['owns', 'operates', 'controls', 'manages', 'works_for', 'assists'],
      intermediariesCovered: true, postTerminationMonths: 12, protectedCustomersOnly: true,
      unrelatedIndependentWorkAllowed: true,
      exceptions: ['documented_pre_existing_relationships', 'untargeted_general_advertising', 'genuinely_unsolicited_contact_without_prohibited_conduct'],
      technicianPersonallyBound: true, separateEntityAutomaticallyBound: false },
    compensation: { rate: CONTRACTOR_RATE, basis: 'assigned_job_approved_labor_hours', frequency: 'weekly',
      methods: PAYMENT_METHODS, withholdingAllowed: false, customerPaymentRequired: false,
      paperworkPaymentHoldAllowed: false, unilateralDeductionsAllowed: false },
  };
}

export function readAgreementSnapshot(value: unknown): AgreementSnapshot | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Partial<AgreementSnapshot>;
  if (typeof v.version !== 'number' || typeof v.title !== 'string' || typeof v.companyLegal !== 'string' || typeof v.companyDba !== 'string'
    || !v.initialLabels || typeof v.initialLabels !== 'object' || Array.isArray(v.initialLabels)
    || !Object.values(v.initialLabels).every(x => typeof x === 'string') || !Array.isArray(v.sections)
    || !v.sections.every(s => s && typeof s.title === 'string' && Array.isArray(s.paragraphs) && s.paragraphs.every(p => typeof p === 'string')
      && (s.initialKey === undefined || typeof s.initialKey === 'string'))) return null;
  return v as AgreementSnapshot;
}

export type PaymentSchedule = { agreement_version?: number; payment_method?: string | null; payment_handle?: string | null; payment_day?: string | null; pay_period?: string | null };
export function paymentScheduleComplete(a: PaymentSchedule): boolean {
  return a.agreement_version === 1 || (PAYMENT_METHODS.some(m => m === a.payment_method) && Boolean(a.payment_handle?.trim())
    && WEEKDAYS.some(d => d === a.payment_day) && Boolean(a.pay_period?.trim()));
}

export function materialAgreementLocked(a: { tech_signed_at?: string | null; company_signed_at?: string | null }): boolean {
  return Boolean(a.tech_signed_at || a.company_signed_at);
}
