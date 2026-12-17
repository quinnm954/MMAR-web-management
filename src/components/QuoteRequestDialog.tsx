import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CalendarCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { trackConversion, getAttribution } from "@/lib/gtag";
import { SERVICE_TYPES } from "@/lib/serviceTypes";
import { useAuth } from "@/hooks/useAuth";

const currentYear = new Date().getFullYear();
const digitsOnly = (v: string) => v.replace(/\D/g, "");
const TIME_WINDOWS = [
  "Morning (10am – 12pm)",
  "Early Afternoon (12pm – 3pm)",
  "Late Afternoon (3pm – 5pm)",
  "Evening (5pm – 8pm)",
];

interface QuoteRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  serviceName: string | null;
}

const QuoteRequestDialog = ({
  open,
  onOpenChange,
  serviceName,
}: QuoteRequestDialogProps) => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [year, setYear] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [engine, setEngine] = useState("");
  const [mileage, setMileage] = useState("");
  const [location, setLocation] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoAsking, setGeoAsking] = useState(false);
  const askLocation = () => {
    if (!navigator.geolocation || coords) return;
    setGeoAsking(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: p.coords.latitude, lng: p.coords.longitude }); setGeoAsking(false); },
      () => { setGeoAsking(false); toast.message("No problem — we'll use the address you typed."); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };
  // Ask once when the form opens; booking works the same if they decline.
  useEffect(() => { if (open && !coords) askLocation(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const [notes, setNotes] = useState("");
  const [requestedDate, setRequestedDate] = useState("");
  const [timeWindow, setTimeWindow] = useState("");
  const [serviceTypeOverride, setServiceTypeOverride] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [smsConsent, setSmsConsent] = useState(false);

  const STORAGE_KEY = "quoteRequest:contactInfo";
  const isSignedIn = !!user;

  useEffect(() => {
    if (!open) return;
    setErrors({});

    // Signed-in: pull contact info from the user's profile and skip localStorage.
    if (user) {
      setProfileLoaded(false);
      (async () => {
        const { data } = await supabase
          .from("profiles")
          .select("full_name, phone, email")
          .eq("id", user.id)
          .maybeSingle();
        setName((data?.full_name ?? "").trim());
        setPhone((data?.phone ?? "").trim());
        setEmail((data?.email ?? user.email ?? "").trim());
        setProfileLoaded(true);
      })();
      return;
    }

    // Signed-out: restore last-used contact info from localStorage.
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const v = JSON.parse(saved);
        setName(v.name ?? "");
        setPhone(v.phone ?? "");
        setEmail(v.email ?? "");
        setYear(v.year ?? "");
        setMake(v.make ?? "");
        setModel(v.model ?? "");
        setMileage(v.mileage ?? "");
        setLocation(v.location ?? "");
      }
    } catch {
      // ignore
    }
  }, [open, user]);

  const handleSubmit = async () => {
    const next: Record<string, string> = {};
    const finalService = serviceName ?? serviceTypeOverride.trim();
    if (!finalService) next.service = "Tell us what service you need";
    if (!name.trim() || name.trim().length < 2) next.name = "Your name is required";
    if (digitsOnly(phone).length < 10) next.phone = "Enter a valid phone number";
    if (!email.trim()) {
      next.email = isSignedIn
        ? "Your account is missing an email — please update your profile"
        : "Email is required so we can set up your account";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = "Enter a valid email";
    }
    if (year) {
      const y = Number(year);
      if (!/^\d{4}$/.test(year) || y < 1900 || y > currentYear + 1) {
        next.year = `Enter a 4-digit year (1900–${currentYear + 1})`;
      }
    }
    if (mileage) {
      const m = Number(digitsOnly(mileage));
      if (!Number.isFinite(m) || m < 0 || m > 1_000_000) {
        next.mileage = "Enter a mileage between 0 and 1,000,000";
      }
    }
    if (notes.length > 1000) next.notes = "Notes are too long (1000 max)";
    setErrors(next);
    if (Object.keys(next).length > 0) {
      toast.error("Please fix the highlighted fields");
      return;
    }

    const vehicle = [year, make, model, engine.trim().slice(0, 30)].filter(Boolean).join(" ").trim();
    const description = [
      mileage ? `Mileage: ${mileage}` : "",
      notes ? notes : "",
    ].filter(Boolean).join("\n");

    setBusy(true);
    const { data, error } = await supabase.rpc("submit_booking_request", {
      _name: name.trim(),
      _phone: phone.trim(),
      _email: email.trim() || null,
      _service_type: finalService,
      _description: description || null,
      _service_address: location.trim() || null,
      _vehicle_info: vehicle || null,
      _requested_date: requestedDate || null,
      _requested_time_window: timeWindow || null,
      _source: "in_app",
    });
    setBusy(false);

    if (error || !data) {
      toast.error(error?.message ?? "Could not submit. Please call (239) 839-5441.");
      return;
    }

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ name, phone, email, year, make, model, mileage, location }),
      );
    } catch {
      // ignore
    }

    const token = (data as { token?: string })?.token;
    const requestId = (data as { id?: string })?.id;

    // Attach Google Ads attribution (gclid / utm) for offline conversion uploads
    if (token) {
      const attr = { ...getAttribution(), user_agent: navigator.userAgent };
      void supabase.rpc("set_booking_attribution", { _token: token, _attribution: attr }).then(() => {}, () => {});
      if (coords) await supabase.rpc("set_booking_location", { _token: token, _lat: coords.lat, _lng: coords.lng }).then(() => {}, () => {});

      // Auto-create a customer account (profile + login). We await this so we
      // can email the new user a set-password link. Failures are non-blocking.
      let bootstrapCreated = false;
      if (email.trim() && !isSignedIn) {
        try {
          const { data: bootstrap } = await supabase.functions.invoke(
            "bootstrap-customer-from-booking",
            { body: { token } },
          );
          bootstrapCreated = !!(bootstrap as { created?: boolean } | null)?.created;
        } catch {
          // ignore — booking is already submitted
        }

        // Only send a set-password email for brand-new accounts. If the email
        // matches an existing account, we don't want strangers to trigger a
        // password reset by typing someone else's email into a booking.
        if (bootstrapCreated) {
          try {
            await supabase.auth.resetPasswordForEmail(email.trim(), {
              redirectTo: `${window.location.origin}/set-password`,
            });
          } catch {
            // Non-blocking — they can still use "Forgot password" from login.
          }
        }
      }
    }

    // Confirmation + shop alert emails (fire-and-forget, sent server-side).
    if (token) {
      void supabase.functions.invoke("notify-booking-request", { body: { token } }).then(() => {}, () => {});
    }

    // Fire Google Ads "quote submit" conversion
    trackConversion("quote_submit");

    toast.success(
      isSignedIn
        ? "Booking request received — not confirmed yet. Mike will text you to confirm."
        : "Request received! Check your email to finish setting up your account.",
    );
    onOpenChange(false);
    if (token) navigate(`/appointments/${token}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-wide">
            <span className="text-sky">REQUEST</span>{" "}
            <span className="text-gold">SERVICE</span>
          </DialogTitle>
          <DialogDescription>
            {serviceName ? (
              <>
                Service: <span className="font-semibold text-foreground">{serviceName}</span>. We'll review and text you to confirm.
              </>
            ) : (
              "Tell us what you need — we'll review and text you to confirm a time."
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!serviceName && (
            <div className="space-y-1.5">
              <Label htmlFor="service">Service needed</Label>
              <Select
                value={serviceTypeOverride}
                onValueChange={(v) => {
                  setServiceTypeOverride(v);
                  if (errors.service) setErrors((p) => ({ ...p, service: "" }));
                }}
              >
                <SelectTrigger
                  id="service"
                  aria-invalid={!!errors.service}
                  className={errors.service ? "border-destructive focus-visible:ring-destructive" : ""}
                >
                  <SelectValue placeholder="Choose a service" />
                </SelectTrigger>
                <SelectContent>
                  {SERVICE_TYPES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.service && <p className="text-xs text-destructive">{errors.service}</p>}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="name">Your name</Label>
              <Input
                id="name"
                value={name}
                aria-invalid={!!errors.name}
                className={errors.name ? "border-destructive focus-visible:ring-destructive" : ""}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((p) => ({ ...p, name: "" }));
                }}
              />
              {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">Mobile</Label>
              <Input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                aria-invalid={!!errors.phone}
                className={errors.phone ? "border-destructive focus-visible:ring-destructive" : ""}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) setErrors((p) => ({ ...p, phone: "" }));
                }}
              />
              {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
            </div>
          </div>

          {isSignedIn ? (
            <div className="rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-sm">
              <div className="text-muted-foreground">Booking as</div>
              <div className="font-medium truncate">
                {name || email || "your account"}
                {email && name ? (
                  <span className="text-muted-foreground font-normal"> · {email}</span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => {
                  void signOut();
                }}
                className="mt-1 text-xs text-primary hover:underline"
              >
                Not you? Sign out
              </button>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                aria-invalid={!!errors.email}
                className={errors.email ? "border-destructive focus-visible:ring-destructive" : ""}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((p) => ({ ...p, email: "" }));
                }}
              />
              {errors.email ? (
                <p className="text-xs text-destructive">{errors.email}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  We'll email you a link to set a password so you can track this booking.
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="year">Year</Label>
              <Input
                id="year"
                inputMode="numeric"
                pattern="\d*"
                maxLength={4}
                placeholder="2018"
                value={year}
                aria-invalid={!!errors.year}
                className={errors.year ? "border-destructive focus-visible:ring-destructive" : ""}
                onChange={(e) => {
                  setYear(digitsOnly(e.target.value).slice(0, 4));
                  if (errors.year) setErrors((p) => ({ ...p, year: "" }));
                }}
              />
              {errors.year && <p className="text-xs text-destructive">{errors.year}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="make">Make</Label>
              <Input id="make" placeholder="Toyota" value={make} onChange={(e) => setMake(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="model">Model</Label>
              <Input id="model" placeholder="Camry" value={model} onChange={(e) => setModel(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="engine">Engine size (helps us quote right)</Label>
            <Input id="engine" placeholder="e.g. 1.4L, 2.0L, V6 — not sure? leave blank" maxLength={30} value={engine} onChange={(e) => setEngine(e.target.value)} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="mileage">Mileage (optional)</Label>
              <Input
                id="mileage"
                inputMode="numeric"
                pattern="\d*"
                maxLength={7}
                placeholder="85000"
                value={mileage}
                aria-invalid={!!errors.mileage}
                className={errors.mileage ? "border-destructive focus-visible:ring-destructive" : ""}
                onChange={(e) => {
                  setMileage(digitsOnly(e.target.value).slice(0, 7));
                  if (errors.mileage) setErrors((p) => ({ ...p, mileage: "" }));
                }}
              />
              {errors.mileage && <p className="text-xs text-destructive">{errors.mileage}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="location">Service address (optional)</Label>
              <Input id="location" placeholder="Fort Myers, FL" value={location} onChange={(e) => setLocation(e.target.value)} />
              <button type="button" onClick={askLocation} className="text-xs text-primary underline">
                {coords ? "Location shared ✓" : geoAsking ? "Getting your location…" : "Share your location so we send the right mechanic"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="requested_date">Preferred date (optional)</Label>
              <Input
                id="requested_date"
                type="date"
                value={requestedDate}
                onChange={(e) => setRequestedDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="time_window">Time window (optional)</Label>
              <Select value={timeWindow} onValueChange={setTimeWindow}>
                <SelectTrigger id="time_window"><SelectValue placeholder="Anytime" /></SelectTrigger>
                <SelectContent>
                  {TIME_WINDOWS.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">What's going on? (part to replace or symptoms)</Label>
            <p className="text-xs text-muted-foreground">We're labor only — you supply the parts and we install them.</p>
            <Textarea
              id="notes"
              placeholder="e.g. replace front brake pads, or clunking over bumps / loose steering…"
              rows={3}
              value={notes}
              aria-invalid={!!errors.notes}
              className={errors.notes ? "border-destructive focus-visible:ring-destructive" : ""}
              onChange={(e) => {
                setNotes(e.target.value);
                if (errors.notes) setErrors((p) => ({ ...p, notes: "" }));
              }}
            />
            {errors.notes && <p className="text-xs text-destructive">{errors.notes}</p>}
          </div>

          <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 accent-primary shrink-0"
              checked={smsConsent}
              onChange={(e) => setSmsConsent(e.target.checked)}
            />
            <span>
              I agree to receive text messages from Mike's Mobile Auto Repair about my appointments,
              service updates, estimates, and invoices. Message frequency varies. Msg &amp; data rates may
              apply. Reply STOP to opt out, HELP for help. Consent is not a condition of purchase. See our{" "}
              <a href="/privacy" target="_blank" className="text-primary hover:underline">Privacy Policy</a> and{" "}
              <a href="/terms" target="_blank" className="text-primary hover:underline">Terms</a>.
            </span>
          </label>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button variant="hero" onClick={handleSubmit} disabled={busy} className="gap-2">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarCheck className="w-4 h-4" />}
            Request Service
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default QuoteRequestDialog;
