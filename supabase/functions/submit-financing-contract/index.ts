import { createClient } from "jsr:@supabase/supabase-js@2";
import { corsHeaders } from "jsr:@supabase/supabase-js@2/cors";

const MAX_TEXT = 500;
const MAX_LONG = 5000;
const MAX_SIG_BYTES = 200_000; // ~200KB per signature data URL

const isStr = (v: unknown, max = MAX_TEXT) =>
  typeof v === "string" && v.length > 0 && v.length <= max;
const optStr = (v: unknown, max = MAX_TEXT) =>
  v === null || v === undefined || (typeof v === "string" && v.length <= max);
const isNum = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e9;
const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, -1, -1, -1, -1, 0x49, 0x48, 0x44, 0x52];
/** Requires real PNG bytes (signature + IHDR), not just the data-URL label. */
const isPngDataUrl = (v: unknown) => {
  if (typeof v !== "string" || !v.startsWith("data:image/png;base64,") || v.length > MAX_SIG_BYTES) return false;
  const b64 = v.slice("data:image/png;base64,".length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return false;
  try {
    const head = atob(b64.slice(0, 24));
    return PNG_MAGIC.every((byte, i) => byte < 0 || head.charCodeAt(i) === byte);
  } catch {
    return false;
  }
};
const optPng = (v: unknown) => v === null || v === undefined || isPngDataUrl(v);
const optIso = (v: unknown) =>
  v === null || v === undefined || (typeof v === "string" && !Number.isNaN(Date.parse(v)));

function bad(msg: string, status = 400) {
  return new Response(JSON.stringify({ error: msg }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function uploadSignature(
  admin: ReturnType<typeof createClient>,
  dataUrl: string,
  type: "client" | "provider",
): Promise<string | null> {
  const base64 = dataUrl.replace(/^data:image\/png;base64,/, "");
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const fileName = `${type}-${Date.now()}-${crypto.randomUUID()}.png`;
  const { data, error } = await admin.storage
    .from("signatures")
    .upload(fileName, bytes, { contentType: "image/png" });
  if (error) throw error;
  return data.path;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return bad("Method not allowed", 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return bad("Invalid JSON");
  }

  // Validate required fields
  if (!isStr(body.client_name)) return bad("Invalid client_name");
  if (!isStr(body.client_address)) return bad("Invalid client_address");
  if (!isStr(body.client_contact)) return bad("Invalid client_contact");
  if (!isDate(body.agreement_date)) return bad("Invalid agreement_date");
  if (!isDate(body.first_payment_date)) return bad("Invalid first_payment_date");
  if (!isNum(body.total_service_price)) return bad("Invalid total_service_price");
  if (!isNum(body.down_payment)) return bad("Invalid down_payment");
  if (!isNum(body.principal)) return bad("Invalid principal");
  if (!isNum(body.interest)) return bad("Invalid interest");
  if (!isNum(body.total_financed)) return bad("Invalid total_financed");
  if (!isNum(body.monthly_payment)) return bad("Invalid monthly_payment");

  // Optional fields
  if (!optStr(body.vehicle_info)) return bad("Invalid vehicle_info");
  if (!optStr(body.service_description, MAX_LONG)) return bad("Invalid service_description");
  if (!optStr(body.status)) return bad("Invalid status");
  const allowedStatus = ["draft", "pending", "signed"];
  const status = (body.status as string) ?? "draft";
  if (!allowedStatus.includes(status)) return bad("Invalid status value");

  // Initials (short text)
  for (const k of [
    "initial_terms",
    "initial_security_interest",
    "initial_default_consequences",
    "initial_info_accuracy",
    "initial_received_copy",
  ]) {
    if (!optStr((body as Record<string, unknown>)[k], 200)) return bad(`Invalid ${k}`);
  }

  // Signatures: PNG data URLs only
  if (!optPng(body.client_signature)) return bad("Invalid client_signature");
  if (!optPng(body.provider_signature)) return bad("Invalid provider_signature");
  if (!optIso(body.client_signed_at)) return bad("Invalid client_signed_at");
  if (!optIso(body.provider_signed_at)) return bad("Invalid provider_signed_at");

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(SUPABASE_URL, SERVICE_KEY);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return bad("Authentication required", 401);

  const accessToken = authorization.slice("Bearer ".length);
  const { data: userData, error: userError } = await admin.auth.getUser(accessToken);
  const user = userData.user;
  if (userError || !user) return bad("Authentication required", 401);

  const { data: roleRows } = await admin
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  const isStaff = roleRows?.some(({ role }) => ["owner", "admin", "manager"].includes(role)) ?? false;

  let clientSigPath: string | null = null;
  let providerSigPath: string | null = null;
  try {
    if (body.client_signature) {
      clientSigPath = await uploadSignature(admin, body.client_signature as string, "client");
    }
    // Only the shop can supply the shop's signature.
    if (isStaff && body.provider_signature) {
      providerSigPath = await uploadSignature(admin, body.provider_signature as string, "provider");
    }
  } catch (e) {
    console.error("Signature upload failed", e);
    return bad("Failed to store signatures", 500);
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("cf-connecting-ip") ??
    null;
  const userAgent = req.headers.get("user-agent") ?? null;

  let customerId = typeof body.customer_id === "string" && /^[0-9a-f-]{36}$/i.test(body.customer_id) ? body.customer_id : null;
  const estimateId = typeof body.estimate_id === "string" && /^[0-9a-f-]{36}$/i.test(body.estimate_id) ? body.estimate_id : null;

  let financialTerms = {
    total_service_price: body.total_service_price,
    down_payment: body.down_payment,
    principal: body.principal,
    interest: body.interest,
    total_financed: body.total_financed,
    monthly_payment: body.monthly_payment,
  };

  if (!isStaff) {
    if (!estimateId) return bad("A linked estimate is required", 403);
    const { data: estimate, error: estimateError } = await admin
      .from("estimates")
      .select("customer_id, line_items, status")
      .eq("id", estimateId)
      .maybeSingle();
    if (estimateError || !estimate || estimate.customer_id !== user.id) {
      return bad("Estimate not found", 403);
    }
    if (!["approved", "partially_approved"].includes(estimate.status)) {
      return bad("The estimate must be approved before financing", 403);
    }

    const lines = Array.isArray(estimate.line_items)
      ? estimate.line_items as Array<Record<string, unknown>>
      : [];
    const approvedLines = lines.filter((line) => line.status !== "declined");
    const totalPrice = approvedLines.reduce((sum, line) => sum + Number(line.amount || 0), 0);
    const partsPrice = approvedLines
      .filter((line) => (line.kind ?? "part") === "part")
      .reduce((sum, line) => sum + Number(line.amount || 0), 0);
    const laborPrice = Math.max(totalPrice - partsPrice, 0);
    const downPayment = partsPrice + laborPrice * 0.5;
    const principal = Math.max(totalPrice - downPayment, 0);
    const interest = principal * 0.25;
    const totalFinanced = principal + interest;

    customerId = user.id;
    financialTerms = {
      total_service_price: totalPrice,
      down_payment: downPayment,
      principal,
      interest,
      total_financed: totalFinanced,
      monthly_payment: Math.floor((totalFinanced / 12) * 100) / 100,
    };
  }

  const { error } = await admin.from("financing_contracts").insert({
    customer_id: customerId,
    estimate_id: estimateId,
    client_name: body.client_name,
    client_address: body.client_address,
    client_contact: body.client_contact,
    agreement_date: body.agreement_date,
    vehicle_info: body.vehicle_info ?? null,
    service_description: body.service_description ?? null,
    total_service_price: financialTerms.total_service_price,
    first_payment_date: body.first_payment_date,
    down_payment: financialTerms.down_payment,
    principal: financialTerms.principal,
    interest: financialTerms.interest,
    total_financed: financialTerms.total_financed,
    monthly_payment: financialTerms.monthly_payment,
    client_signature_url: clientSigPath,
    client_signed_at: body.client_signed_at ?? null,
    provider_signature_url: providerSigPath,
    provider_signed_at: isStaff && providerSigPath ? body.provider_signed_at ?? null : null,
    initial_terms: body.initial_terms ?? null,
    initial_security_interest: body.initial_security_interest ?? null,
    initial_default_consequences: body.initial_default_consequences ?? null,
    initial_info_accuracy: body.initial_info_accuracy ?? null,
    initial_received_copy: body.initial_received_copy ?? null,
    status: !isStaff && status === "signed" ? "pending" : status,
    ip_address: ip,
    user_agent: userAgent,
  });

  if (error) {
    console.error("Insert failed", error);
    return bad("Failed to save contract", 500);
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status: 200,
  });
});
