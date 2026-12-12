import { phoneKey, savedPhone } from "../_shared/message-recipient.ts";
import { PAYMENT_ORIGIN } from '../_shared/payment-origin.ts';
import { contactBlocked } from '../_shared/contact-block.ts';
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import Stripe from "npm:stripe@18.5.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GATEWAY_URL = "https://connector-gateway.lovable.dev/twilio";
const SHOP_NAME = "MMAR Care";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    const user = userData?.user;
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const userId = user.id;

    // Admin check via has_role
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: roleRow } = await admin.from("user_roles").select("role").eq("user_id", userId).in("role", ["admin", "owner"]).limit(1).maybeSingle();
    const isAdmin = !!roleRow;

    const body = await req.json().catch(() => ({}));
    const invoiceId: string | undefined = body?.invoice_id;
    let phone: string | undefined = body?.phone;
    const copyOnly: boolean = body?.copy_only === true;
    if (!invoiceId) {
      return new Response(JSON.stringify({ error: "invoice_id required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { data: invoice, error: iErr } = await admin
      .from("invoices")
      .select("id, customer_id, total, amount_paid, status, invoice_number, appointment_id")
      .eq("id", invoiceId)
      .maybeSingle();
    if (iErr || !invoice) {
      return new Response(JSON.stringify({ error: "Invoice not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!isAdmin) {
      // Assigned technician may trigger the send for their own finished job (never sees price/link).
      const { data: appt } = invoice.appointment_id
        ? await admin.from("appointments").select("assigned_technician_id").eq("id", invoice.appointment_id).maybeSingle()
        : { data: null };
      if (!appt || appt.assigned_technician_id !== userId || copyOnly) {
        return new Response(JSON.stringify({ error: "Admin only" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      // A technician can trigger delivery, never choose a different recipient.
      phone = undefined;
    }
    if (invoice.status === "paid") {
      return new Response(JSON.stringify({ error: "Invoice already paid" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const due = Number(invoice.total) - Number(invoice.amount_paid || 0);
    if (due <= 0) {
      return new Response(JSON.stringify({ error: "Nothing due" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // The text may only go to a number already saved for this invoice's customer.
    let threadId: string | null = null;
    if (!copyOnly) {
      const [{ data: threads, error: tErr }, { data: prof, error: pErr }] = await Promise.all([
        admin.from("sms_threads").select("id, phone").eq("customer_id", invoice.customer_id).order("updated_at", { ascending: false }),
        admin.from("profiles").select("phone").eq("id", invoice.customer_id).maybeSingle(),
      ]);
      if (tErr || pErr) {
        return new Response(JSON.stringify({ error: "Could not verify customer phone" }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      // Saved numbers are compared by digits, whatever punctuation they were typed with.
      const saved = [...(threads || []).map((t: { phone: string }) => t.phone), prof?.phone]
        .map((value) => phoneKey(value)).filter((digits) => /^\d{10,15}$/.test(digits)).map((digits) => `+${digits}`);
      const match = savedPhone(phone, saved);
      if (!match) {
        return new Response(JSON.stringify({ error: "Payment texts can only go to a phone number saved for this customer. Save the number on their profile first." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      phone = `+${phoneKey(match)}`;
      threadId = (threads || []).find((t: { id: string; phone: string }) => phoneKey(t.phone) === phoneKey(match))?.id ?? null;
    }

    // Customer profile (for email + name)
    const { data: profile } = await admin.from("profiles").select("email, full_name").eq("id", invoice.customer_id).maybeSingle();

    // Create Stripe checkout session
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2025-08-27.basil" });
    const origin = PAYMENT_ORIGIN;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: profile?.email || undefined,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: { name: invoice.invoice_number || `Invoice ${invoice.id.slice(0, 8)}` },
            unit_amount: Math.round(due * 100),
          },
          quantity: 1,
        },
      ],
      success_url: `${origin}/portal/invoices?paid=1`,
      cancel_url: `${origin}/portal/invoices?canceled=1`,
      metadata: { invoice_id: invoice.id, customer_id: invoice.customer_id, source: "text_to_pay" },
    });

    await admin.from("invoices").update({ stripe_session_id: session.id }).eq("id", invoice.id);

    // Build message preview
    const greeting = profile?.full_name ? `Hi ${profile.full_name.split(" ")[0]}, ` : "";
    const msg = `${SHOP_NAME}: ${greeting}your invoice ${invoice.invoice_number || ""} for $${due.toFixed(2)} is ready. Pay securely: ${session.url} Cash is not accepted - please pay the invoice online, not the technician.`;

    if (copyOnly) {
      return new Response(JSON.stringify({ ok: true, url: session.url, message: msg }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (await contactBlocked({ phone, customerId: invoice.customer_id, jobIds: [invoice.id, (invoice as any).appointment_id] })) {
      return new Response(JSON.stringify({ error: "This customer said they were unhappy, so automated texts are off. Copy the link and text them yourself from the Phone screen if you choose.", url: session.url, message: msg }), { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Find / create thread for outbound logging
    if (!threadId) {
      const { data: existing } = await admin.from("sms_threads").select("id").eq("phone", phone!).maybeSingle();
      if (existing) {
        threadId = existing.id;
      } else {
        const { data: created } = await admin
          .from("sms_threads")
          .insert({ phone: phone!, customer_id: invoice.customer_id, last_message_preview: "Payment link sent" })
          .select("id")
          .single();
        threadId = created?.id || null;
      }
    }

    // Send SMS via Twilio gateway
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const TWILIO_API_KEY = Deno.env.get("TWILIO_API_KEY");
    const TWILIO_FROM = Deno.env.get("TWILIO_FROM_NUMBER");
    if (!LOVABLE_API_KEY || !TWILIO_API_KEY || !TWILIO_FROM) {
      return new Response(JSON.stringify({ error: "Twilio not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const tw = await fetch(`${GATEWAY_URL}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "X-Connection-Api-Key": TWILIO_API_KEY,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: phone!, From: TWILIO_FROM, Body: msg }),
    });
    const twData = await tw.json();
    if (!tw.ok) {
      return new Response(JSON.stringify({ error: twData?.message || "Twilio error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (threadId) {
      await admin.from("sms_messages").insert({
        thread_id: threadId,
        direction: "outbound",
        body: msg,
        twilio_sid: twData.sid,
        status: twData.status,
        invoice_id: invoice.id,
      });
      await admin.from("sms_threads").update({
        last_message_preview: msg.slice(0, 120),
        last_message_at: new Date().toISOString(),
        last_invoice_id: invoice.id,
        customer_id: invoice.customer_id,
      }).eq("id", threadId);
    }

    return new Response(JSON.stringify(isAdmin ? { ok: true, sid: twData.sid, url: session.url, phone } : { ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("send-invoice-payment-link error", e);
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
