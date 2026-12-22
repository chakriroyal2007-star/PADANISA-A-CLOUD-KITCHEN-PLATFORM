"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  LocateFixed,
  MapPin,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { PadanisaHeader } from "@/components/brand/PadanisaHeader";
import { LeafletMap } from "@/components/maps/LeafletMap";

const TIRUPATI_KITCHEN_APPROX: [number, number] = [13.6256, 79.4244];

export default function CustomerOnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [fullName, setFullName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [label, setLabel] = useState<"Home" | "Work" | "Other">("Home");
  const [houseFlatNo, setHouseFlatNo] = useState("");
  const [buildingName, setBuildingName] = useState("");
  const [street, setStreet] = useState("");
  const [locality, setLocality] = useState("Annamayya Nagar");
  const [city, setCity] = useState("Tirupati");
  const [stateName, setStateName] = useState("Andhra Pradesh");
  const [pinCode, setPinCode] = useState("517501");
  const [landmark, setLandmark] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [lat, setLat] = useState(13.627);
  const [lng, setLng] = useState(79.426);

  const [serviceability, setServiceability] = useState<{
    serviceable: boolean;
    message: string;
    straightDistanceKm: number;
  } | null>(null);
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistDone, setWaitlistDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.profile) {
          if (d.profile.fullName) setFullName(d.profile.fullName);
          if (d.profile.mobileNumber) setMobileNumber(d.profile.mobileNumber);
          if (d.profile.email) setWaitlistEmail(d.profile.email);
        }
      })
      .catch(() => {});
  }, []);

  const checkLocation = async (latitude: number, longitude: number) => {
    setLat(latitude);
    setLng(longitude);
    const res = await fetch("/api/serviceability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ latitude, longitude }),
    });
    if (res.ok) {
      setServiceability(await res.json());
    }
  };

  const detectGps = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser. Drag the pin on the map instead.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setError(null);
        checkLocation(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setError("Location permission was denied. Please tap or drag the pin on the map.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleJoinWaitlist = async () => {
    if (!waitlistEmail) return;
    const res = await fetch("/api/serviceability", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "waitlist",
        email: waitlistEmail,
        locality,
        pinCode,
        latitude: lat,
        longitude: lng,
      }),
    });
    if (res.ok) setWaitlistDone(true);
  };

  const handleSaveAndVerify = async () => {
    setError(null);
    setSaving(true);
    try {
      const profRes = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, mobileNumber, isOnboarded: true }),
      });
      if (!profRes.ok) {
        const d = await profRes.json();
        setError(d.error || "Please check your name and 10-digit mobile number.");
        setSaving(false);
        return;
      }

      const addrRes = await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          houseFlatNo,
          buildingName,
          street,
          locality,
          city,
          state: stateName,
          pinCode,
          landmark,
          deliveryInstructions,
          latitude: lat,
          longitude: lng,
          isDefault: true,
        }),
      });
      if (!addrRes.ok) {
        const d = await addrRes.json();
        setError(d.error || "Please complete all required address fields.");
        setSaving(false);
        return;
      }

      await checkLocation(lat, lng);
      setStep(3);
    } catch {
      setError("We lost the connection. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0] dark:bg-background">
      <PadanisaHeader portalLabel="Welcome to PADANISA" showLogout />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:py-12">
        {/* Elegant 3-Step Progress Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
            <span className={step >= 1 ? "text-[#102D23] dark:text-[#D4AF68]" : ""}>
              1. About You
            </span>
            <span className={step >= 2 ? "text-[#102D23] dark:text-[#D4AF68]" : ""}>
              2. Delivery Pin
            </span>
            <span className={step >= 3 ? "text-[#102D23] dark:text-[#D4AF68]" : ""}>
              3. Delivery Reach
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full bg-[#102D23] dark:bg-[#D4AF68] transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-[#701F30]/40 bg-[#701F30]/10 p-3.5 text-xs text-[#701F30] dark:text-red-300"
          >
            {error}
          </div>
        )}

        {/* Step 1: Let's get to know you */}
        {step === 1 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-border bg-card p-6 sm:p-10 shadow-lg space-y-6"
          >
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#9B7A3B] dark:text-[#D4AF68]">
                Step 1 of 3
              </span>
              <h1 className="mt-1 font-editorial text-3xl font-bold">
                Let&apos;s get to know you.
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                So our kitchen and delivery partner know who we&apos;re cooking for.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                  What should we call you? *
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Rahul"
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm focus:border-[#D4AF68] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Mobile number for delivery calls *
                </label>
                <input
                  required
                  value={mobileNumber}
                  onChange={(e) =>
                    setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                  placeholder="10-digit Indian mobile number"
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm focus:border-[#D4AF68] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (fullName.trim().length < 2) {
                  setError("Please enter your name (at least 2 characters).");
                  return;
                }
                if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
                  setError("Please enter a valid 10-digit Indian mobile number.");
                  return;
                }
                setError(null);
                setStep(2);
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#102D23] py-3.5 text-sm font-bold text-[#D4AF68] shadow transition hover:bg-[#173D32]"
            >
              <span>Continue to Delivery Location</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </motion.div>
        )}

        {/* Step 2: Where should we deliver happiness? */}
        {step === 2 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-lg space-y-6"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#9B7A3B] dark:text-[#D4AF68]">
                  Step 2 of 3
                </span>
                <h1 className="mt-1 font-editorial text-2xl sm:text-3xl font-bold">
                  Where should we deliver happiness?
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <div className="flex gap-2">
                  {(["Home", "Work", "Other"] as const).map((lbl) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setLabel(lbl)}
                      className={`rounded-full px-4 py-1.5 text-xs font-bold border transition ${
                        label === lbl
                          ? "bg-[#102D23] text-[#D4AF68] border-[#D4AF68]"
                          : "bg-background text-muted-foreground border-border"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    value={houseFlatNo}
                    onChange={(e) => setHouseFlatNo(e.target.value)}
                    placeholder="House / Flat No *"
                    className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                  />
                  <input
                    value={buildingName}
                    onChange={(e) => setBuildingName(e.target.value)}
                    placeholder="Building (Optional)"
                    className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                  />
                </div>

                <input
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="Street / Colony *"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                />

                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="Locality *"
                    className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                  />
                  <input
                    required
                    value={pinCode}
                    onChange={(e) =>
                      setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="PIN Code *"
                    className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                    className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                  />
                  <input
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="State"
                    className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                  />
                </div>

                <input
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Nearby Landmark (Optional)"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                />
                <input
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="Delivery instructions (e.g. Call on arrival)"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-muted-foreground flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#701F30]" />
                    Drag pin to exact doorstep
                  </span>
                  <button
                    type="button"
                    onClick={detectGps}
                    className="inline-flex items-center gap-1 rounded-full bg-[#173D32] px-3 py-1.5 text-xs font-bold text-[#D4AF68]"
                  >
                    <LocateFixed className="h-3.5 w-3.5" /> Detect GPS
                  </button>
                </div>

                <LeafletMap
                  center={[lat, lng]}
                  zoom={14}
                  draggableCustomerPin
                  onPinMove={checkLocation}
                  markers={[
                    {
                      lat: TIRUPATI_KITCHEN_APPROX[0],
                      lng: TIRUPATI_KITCHEN_APPROX[1],
                      label: "PADANISA Kitchen (Annamayya Nagar)",
                      type: "kitchen",
                    },
                    {
                      lat,
                      lng,
                      label: "Your Delivery Pin",
                      type: "customer",
                    },
                  ]}
                />
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAndVerify}
              className="w-full rounded-xl bg-[#102D23] py-3.5 text-sm font-bold text-[#D4AF68] shadow transition hover:bg-[#173D32] disabled:opacity-50"
            >
              {saving ? "Checking Delivery Reach..." : "Check Our Delivery Reach"}
            </button>
          </motion.div>
        )}

        {/* Step 3: Checking our delivery reach */}
        {step === 3 && serviceability && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl border border-border bg-card p-8 sm:p-12 text-center shadow-lg space-y-5"
          >
            {serviceability.serviceable ? (
              <>
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-9 w-9" />
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-[#9B7A3B] dark:text-[#D4AF68]">
                  <Sparkles className="h-3.5 w-3.5" /> Delivery Confirmed
                </span>
                <h1 className="font-editorial text-3xl font-bold">
                  Good news! We&apos;re in your neighbourhood.
                </h1>
                <p className="mx-auto max-w-md text-sm text-muted-foreground">
                  Fresh Telugu flavours can now arrive at your doorstep ({serviceability.straightDistanceKm} km from our Annamayya Nagar kitchen).
                </p>
                <button
                  type="button"
                  onClick={() => router.push("/customer")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#102D23] px-8 py-3.5 text-sm font-bold text-[#D4AF68] shadow-lg transition hover:bg-[#173D32]"
                >
                  <span>Discover Padanisa</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#701F30]/15 text-[#701F30] dark:text-red-300">
                  <AlertTriangle className="h-9 w-9" />
                </div>
                <h1 className="font-editorial text-3xl font-bold">
                  We&apos;re not there yet, but we&apos;d love to be.
                </h1>
                <p className="mx-auto max-w-md text-sm text-muted-foreground">
                  Your location is {serviceability.straightDistanceKm} km away, outside our current Tirupati delivery radius. Join our waitlist and we&apos;ll notify you as soon as we expand.
                </p>
                {!waitlistDone ? (
                  <div className="mx-auto flex max-w-sm gap-2">
                    <input
                      type="email"
                      value={waitlistEmail}
                      onChange={(e) => setWaitlistEmail(e.target.value)}
                      placeholder="Enter your email"
                      className="flex-1 rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={handleJoinWaitlist}
                      className="rounded-xl bg-[#701F30] px-4 py-2.5 text-xs font-bold text-white"
                    >
                      Join Waitlist
                    </button>
                  </div>
                ) : (
                  <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                    You&apos;re on the PADANISA expansion waitlist!
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => router.push("/customer")}
                  className="text-xs font-semibold text-muted-foreground underline"
                >
                  Browse menu in preview mode
                </button>
              </>
            )}
          </motion.div>
        )}
      </main>
    </div>
  );
}
