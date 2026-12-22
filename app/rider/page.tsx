"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { MapPin, Navigation, Power, Truck, Wallet } from "lucide-react";
import { PadanisaHeader } from "@/components/brand/PadanisaHeader";
import { formatPaise } from "@/lib/utils/cn";
import type { CashSettlement, CodCollection, DeliveryAssignment, Rider, RiderEarning } from "@/types/domain";

interface RiderAssignmentWithOrder extends DeliveryAssignment {
  order: {
    id: string;
    orderNumber: string;
    status: string;
    customerName: string;
    customerMobile?: string;
    deliveryAddressSnapshot: {
      houseFlatNo: string;
      street: string;
      locality: string;
      landmark?: string;
      deliveryInstructions?: string;
      latitude: number;
      longitude: number;
    };
    totalPayablePaise: number;
  } | null;
}

export default function RiderPortalPage() {
  const [rider, setRider] = useState<Rider | null>(null);
  const [kitchenPickup, setKitchenPickup] = useState<{
    name: string;
    exactAddress: string;
    latitude: number;
    longitude: number;
  } | null>(null);
  const [assignments, setAssignments] = useState<RiderAssignmentWithOrder[]>([]);
  const [codCollections, setCodCollections] = useState<CodCollection[]>([]);
  const [earnings, setEarnings] = useState<RiderEarning[]>([]);
  const [settlements, setSettlements] = useState<CashSettlement[]>([]);
  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});
  const [gpsActive, setGpsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const watchRef = useRef<number | null>(null);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/rider/assignments");
    if (res.ok) {
      const d = await res.json();
      setRider(d.rider);
      setKitchenPickup(d.kitchenPickup);
      setAssignments(d.assignments || []);
      setCodCollections(d.codCollections || []);
      setEarnings(d.earnings || []);
      setSettlements(d.settlements || []);
    }
  }, []);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 8000);
    return () => clearInterval(timer);
  }, [loadData]);

  const sendAction = async (payload: Record<string, unknown>) => {
    setError(null);
    const res = await fetch("/api/rider/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Action failed.");
    } else {
      await loadData();
    }
  };

  const startLiveGps = (assignmentId: string) => {
    if (!navigator.geolocation) {
      setError("Geolocation is unavailable on this browser.");
      return;
    }
    if (watchRef.current !== null) {
      navigator.geolocation.clearWatch(watchRef.current);
    }
    setGpsActive(true);
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        sendAction({
          action: "location",
          assignmentId,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracyMeters: pos.coords.accuracy,
          heading: pos.coords.heading ?? undefined,
          speedMps: pos.coords.speed ?? undefined,
        });
      },
      () => {
        setGpsActive(false);
        setError("GPS signal lost or permission denied. Keep this page open while delivering.");
      },
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
  };

  const unsettledCash = codCollections
    .filter((c) => c.settlementStatus === "UNSETTLED")
    .reduce((acc, c) => acc + c.collectedAmountPaise, 0);

  const totalEarned = earnings.reduce((acc, e) => acc + e.totalEarningPaise, 0);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PadanisaHeader portalLabel="Delivery Partner Portal" userName={rider?.fullName} showLogout />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#102D23] text-[#D4AF68]">
              <Truck className="h-6 w-6" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#9B7A3B] dark:text-[#D4AF68]">
                Padanisa Rider
              </span>
              <h1 className="font-editorial text-2xl font-bold">{rider?.fullName || "Rider"}</h1>
              <p className="text-xs text-muted-foreground">
                Delivering happiness, one meal at a time • {rider?.approvalStatus} •{" "}
                {rider?.isOnline ? "ONLINE" : "OFFLINE"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => sendAction({ action: "toggle_online" })}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold ${
              rider?.isOnline ? "bg-emerald-600 text-white" : "bg-muted text-foreground"
            }`}
          >
            <Power className="h-4 w-4" />
            {rider?.isOnline ? "Online (Tap to Go Offline)" : "Go Online"}
          </button>
        </div>

        {/* Exact Kitchen Pickup Location (Rider-only) */}
        {kitchenPickup && (
          <div className="rounded-xl border border-[#D4AF68]/40 bg-[#102D23] p-4 text-xs text-[#FFF1D8]">
            <p className="font-bold text-[#D4AF68] flex items-center gap-1.5">
              <MapPin className="h-4 w-4" /> Authorized Kitchen Pickup Location
            </p>
            <p className="mt-1">{kitchenPickup.exactAddress}</p>
          </div>
        )}

        {/* Financial Summary */}
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Wallet className="h-3.5 w-3.5" /> Cash Pending Settlement
            </p>
            <p className="mt-1 font-editorial text-2xl font-bold text-[#701F30] dark:text-[#D4AF68]">
              {formatPaise(unsettledCash)}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">Total Delivery Earnings</p>
            <p className="mt-1 font-editorial text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {formatPaise(totalEarned)}
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-[#701F30]/40 bg-[#701F30]/10 p-3 text-xs text-[#701F30] dark:text-red-300">
            {error}
          </div>
        )}

        {/* Assignments */}
        <section className="space-y-4">
          <h2 className="font-editorial text-xl font-bold">My Delivery Assignments</h2>
          {assignments.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              No delivery assignments yet. Keep your status Online to receive requests.
            </div>
          ) : (
            assignments.map((asg) => (
              <div
                key={asg.id}
                className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-editorial text-lg font-bold">
                      {asg.assignmentCode} • {asg.order?.orderNumber}
                    </span>
                    <p className="text-xs text-muted-foreground">
                      Order Status: {asg.order?.status.replace(/_/g, " ")} • Earning:{" "}
                      {formatPaise(asg.riderEarningPaise)}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#102D23] px-3 py-1 text-xs font-bold text-[#D4AF68]">
                    {asg.status.replace(/_/g, " ")}
                  </span>
                </div>

                {asg.order && (
                  <div className="rounded-xl bg-muted/50 p-3 text-xs space-y-1">
                    <p>
                      <strong>Customer:</strong> {asg.order.customerName} (
                      {asg.order.customerMobile || "No phone"})
                    </p>
                    <p>
                      <strong>Drop Address:</strong>{" "}
                      {asg.order.deliveryAddressSnapshot.houseFlatNo},{" "}
                      {asg.order.deliveryAddressSnapshot.street},{" "}
                      {asg.order.deliveryAddressSnapshot.locality}
                    </p>
                    <p className="font-bold text-[#701F30] dark:text-[#D4AF68]">
                      Cash to Collect (COD): {formatPaise(asg.order.totalPayablePaise)}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {asg.status === "OFFERED" && (
                    <>
                      <button
                        type="button"
                        onClick={() => sendAction({ action: "accept", assignmentId: asg.id })}
                        className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white"
                      >
                        Accept Delivery
                      </button>
                      <button
                        type="button"
                        onClick={() => sendAction({ action: "reject", assignmentId: asg.id })}
                        className="rounded-xl bg-[#701F30] px-4 py-2.5 text-xs font-bold text-white"
                      >
                        Decline
                      </button>
                    </>
                  )}
                  {asg.status === "ACCEPTED" && (
                    <button
                      type="button"
                      onClick={() =>
                        sendAction({ action: "arrive_kitchen", assignmentId: asg.id })
                      }
                      className="flex-1 rounded-xl bg-[#102D23] py-2.5 text-xs font-bold text-[#D4AF68]"
                    >
                      Mark Arrived at Kitchen
                    </button>
                  )}
                  {asg.status === "ARRIVED_AT_KITCHEN" && (
                    <button
                      type="button"
                      onClick={() => sendAction({ action: "pickup", assignmentId: asg.id })}
                      className="flex-1 rounded-xl bg-[#D4AF68] py-2.5 text-xs font-bold text-[#102D23]"
                    >
                      Confirm Pickup & Start Delivery
                    </button>
                  )}
                  {asg.status === "OUT_FOR_DELIVERY" && (
                    <div className="w-full space-y-3 pt-2 border-t border-border">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startLiveGps(asg.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#173D32] px-4 py-2 text-xs font-bold text-[#D4AF68]"
                        >
                          <Navigation className="h-3.5 w-3.5" />
                          {gpsActive ? "Live GPS Active (Keep Screen Open)" : "Start Live GPS"}
                        </button>
                        <p className="text-[11px] text-muted-foreground">
                          Keep browser open while riding so live tracking stays active.
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={4}
                          placeholder="4-digit Customer Code"
                          value={codeInputs[asg.id] || ""}
                          onChange={(e) =>
                            setCodeInputs((p) => ({
                              ...p,
                              [asg.id]: e.target.value.replace(/\D/g, ""),
                            }))
                          }
                          className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            sendAction({
                              action: "deliver",
                              assignmentId: asg.id,
                              confirmationCode: codeInputs[asg.id] || "",
                              collectedAmountPaise: asg.order?.totalPayablePaise,
                            })
                          }
                          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                        >
                          Confirm Cash & Deliver
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </section>

        {settlements.length > 0 && (
          <section className="rounded-2xl border border-border bg-card p-5 space-y-2 text-xs">
            <h3 className="font-editorial text-lg font-bold">Settlement History</h3>
            {settlements.map((st) => (
              <div key={st.id} className="flex justify-between border-b border-border py-2">
                <span>
                  {st.settlementNumber} ({st.settlementModel})
                </span>
                <span className="font-bold">
                  Gross: {formatPaise(st.grossCashCollectedPaise)} • Net Remitted:{" "}
                  {formatPaise(st.netCashRemittedPaise)}
                </span>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
