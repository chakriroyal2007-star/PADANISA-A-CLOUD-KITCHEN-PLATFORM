"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LocateFixed, MapPin, CheckCircle2, AlertTriangle } from "lucide-react";
import { PadanisaHeader } from "@/components/brand/PadanisaHeader";
import { LeafletMap } from "@/components/maps/LeafletMap";

const TIRUPATI_KITCHEN_APPROX: [number, number] = [13.6256, 79.4244];

export default function CustomerOnboardingPage() {
  const router = useRouter();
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
      setError("Geolocation is not supported by your browser. Please drag the pin on the map.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setError(null);
        checkLocation(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setError(
          "Location permission was denied. You can click or drag the pin on the map to set your location."
        );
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const profRes = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, mobileNumber, isOnboarded: true }),
      });
      const profData = await profRes.json();
      if (!profRes.ok) {
        setError(profData.error || "Could not save profile.");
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
      const addrData = await addrRes.json();
      if (!addrRes.ok) {
        setError(addrData.error || "Could not save address.");
        setSaving(false);
        return;
      }
      router.push("/customer");
    } catch {
      setError("Network error while saving onboarding details.");
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PadanisaHeader portalLabel="Customer Onboarding" showLogout />
      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <div className="mb-6">
          <h1 className="font-editorial text-3xl font-bold text-foreground">
            Welcome to PADANISA
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Complete your profile and pin your delivery location in Tirupati.
          </p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-[#701F30]/40 bg-[#701F30]/10 p-3 text-xs text-[#701F30] dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
            <h2 className="font-editorial text-lg font-bold">Personal & Address Details</h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Full Name *</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ravi Kumar"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">
                  Mobile Number * (10 digits)
                </label>
                <input
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="9876543210"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex gap-2">
              {(["Home", "Work", "Other"] as const).map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setLabel(lbl)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold border transition ${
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
              <div>
                <label className="text-xs font-semibold text-muted-foreground">House / Flat No *</label>
                <input
                  required
                  value={houseFlatNo}
                  onChange={(e) => setHouseFlatNo(e.target.value)}
                  placeholder="12-3-45"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Building Name</label>
                <input
                  value={buildingName}
                  onChange={(e) => setBuildingName(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">Street *</label>
              <input
                required
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                placeholder="Main Road"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">Locality *</label>
                <input
                  required
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">PIN Code *</label>
                <input
                  required
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground">City</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground">State</label>
                <input
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">Nearby Landmark</label>
              <input
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Near Annamayya Circle"
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground">Delivery Instructions</label>
              <input
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
                placeholder="Call on arrival, leave at gate, etc."
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-lg font-bold">Pin Delivery Location</h2>
                <button
                  type="button"
                  onClick={detectGps}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#173D32] px-3 py-1.5 text-xs font-semibold text-[#D4AF68] hover:bg-[#102D23]"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  Detect GPS
                </button>
              </div>

              <p className="text-xs text-muted-foreground">
                We use your location solely to verify delivery coverage and guide our rider. Drag the red pin or tap the map.
              </p>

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
                    label: "Your Delivery Pin (Drag to adjust)",
                    type: "customer",
                  },
                ]}
              />

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#701F30]" />
                  {lat.toFixed(5)}, {lng.toFixed(5)}
                </span>
                <button
                  type="button"
                  onClick={() => checkLocation(lat, lng)}
                  className="font-semibold text-[#102D23] dark:text-[#D4AF68] underline"
                >
                  Check Serviceability
                </button>
              </div>

              {serviceability && (
                <div
                  className={`rounded-xl border p-3 text-xs ${
                    serviceability.serviceable
                      ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                      : "border-[#701F30]/40 bg-[#701F30]/10 text-[#701F30] dark:text-red-300"
                  }`}
                >
                  <div className="flex items-start gap-2 font-semibold">
                    {serviceability.serviceable ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p>{serviceability.message}</p>
                      <p className="mt-1 font-normal opacity-85">
                        Distance from kitchen area: {serviceability.straightDistanceKm} km
                      </p>
                    </div>
                  </div>

                  {!serviceability.serviceable && !waitlistDone && (
                    <div className="mt-3 flex gap-2">
                      <input
                        type="email"
                        placeholder="Email for waitlist"
                        value={waitlistEmail}
                        onChange={(e) => setWaitlistEmail(e.target.value)}
                        className="flex-1 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleJoinWaitlist}
                        className="rounded-lg bg-[#701F30] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Join Waitlist
                      </button>
                    </div>
                  )}
                  {waitlistDone && (
                    <p className="mt-2 font-semibold">Added to waitlist!</p>
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="mt-6 w-full rounded-xl bg-[#102D23] py-3.5 text-sm font-semibold text-[#FFF1D8] shadow transition hover:bg-[#173D32] disabled:opacity-50"
            >
              {saving ? "Saving Profile..." : "Save Address & Enter PADANISA"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
