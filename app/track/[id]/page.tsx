"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { PadanisaHeader } from "@/components/brand/PadanisaHeader";
import { LeafletMap } from "@/components/maps/LeafletMap";

function LiveShareInner() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [data, setData] = useState<{
    orderNumber: string;
    status: string;
    kitchenMarker: { label: string; latitude: number; longitude: number };
    customerMarker: { label: string; latitude: number; longitude: number };
    rider: {
      name: string;
      trackingState: string;
      latestLocation: { latitude: number; longitude: number } | null;
    } | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const res = await fetch(
        `/api/orders/${params.id}/tracking?token=${encodeURIComponent(token)}`
      );
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || "Unable to load shared tracking link.");
      } else {
        setData(await res.json());
      }
    };
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [params.id, token]);

  if (error) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[#701F30]/40 bg-card p-6 text-center text-sm text-[#701F30]">
        {error}
      </div>
    );
  }

  if (!data) {
    return <p className="text-center text-sm text-muted-foreground">Loading live status...</p>;
  }

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF68]">
            PADANISA LIVE SHARE (Read-Only)
          </span>
          <h1 className="font-editorial text-2xl font-bold">{data.orderNumber}</h1>
        </div>
        <span className="rounded-full bg-[#102D23] px-3 py-1 text-xs font-semibold text-[#D4AF68]">
          {data.status.replace(/_/g, " ")}
        </span>
      </div>

      <LeafletMap
        center={[
          data.rider?.latestLocation?.latitude ?? data.kitchenMarker.latitude,
          data.rider?.latestLocation?.longitude ?? data.kitchenMarker.longitude,
        ]}
        markers={[
          {
            lat: data.kitchenMarker.latitude,
            lng: data.kitchenMarker.longitude,
            label: data.kitchenMarker.label,
            type: "kitchen",
          },
          {
            lat: data.customerMarker.latitude,
            lng: data.customerMarker.longitude,
            label: data.customerMarker.label,
            type: "customer",
          },
          ...(data.rider?.latestLocation
            ? [
                {
                  lat: data.rider.latestLocation.latitude,
                  lng: data.rider.latestLocation.longitude,
                  label: data.rider.name,
                  type: "rider" as const,
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}

export default function LiveSharePage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PadanisaHeader portalLabel="PADANISA Live Share" />
      <main className="flex-1 px-4 py-8">
        <Suspense fallback={<div>Loading...</div>}>
          <LiveShareInner />
        </Suspense>
      </main>
    </div>
  );
}
