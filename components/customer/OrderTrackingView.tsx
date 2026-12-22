"use client";

import React from "react";
import {
  CheckCircle2,
  ChefHat,
  Heart,
  MapPin,
  Package,
  Phone,
  Share2,
  Sparkles,
  Star,
  Truck,
} from "lucide-react";
import { LeafletMap } from "@/components/maps/LeafletMap";
import { formatPaise } from "@/lib/utils/cn";
import type { Order, OrderStatus } from "@/types/domain";

const STAGES: {
  key: OrderStatus;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "PLACED", title: "Order Placed", subtitle: "We've received your order!", icon: CheckCircle2 },
  { key: "KITCHEN_ACCEPTED", title: "Kitchen Accepted", subtitle: "Your meal is in good hands.", icon: ChefHat },
  { key: "PREPARING", title: "Preparing", subtitle: "Something delicious is cooking.", icon: Sparkles },
  { key: "PACKED", title: "Packed", subtitle: "Packed with care, just for you.", icon: Package },
  { key: "OUT_FOR_DELIVERY", title: "Out for Delivery", subtitle: "Telugu happiness is on its way!", icon: Truck },
  { key: "DELIVERED", title: "Delivered", subtitle: "Enjoy every delicious bite!", icon: Heart },
];

const ORDER_RANK: Record<string, number> = {
  PLACED: 0,
  KITCHEN_ACCEPTED: 1,
  PREPARING: 2,
  PACKED: 3,
  READY_FOR_PICKUP: 3,
  HANDED_OVER: 4,
  PICKED_UP: 4,
  OUT_FOR_DELIVERY: 4,
  DELIVERED: 5,
};

interface OrderTrackingViewProps {
  order: Order;
  trackingData: {
    kitchenMarker: { label: string; latitude: number; longitude: number };
    customerMarker: { label: string; latitude: number; longitude: number };
    rider: {
      name: string;
      mobile?: string;
      trackingState: string;
      latestLocation: { latitude: number; longitude: number; recordedAt: string } | null;
    } | null;
  } | null;
  onClose: () => void;
  onShare: (orderId: string) => void;
  onReview: (order: Order) => void;
}

export function OrderTrackingView({
  order,
  trackingData,
  onClose,
  onShare,
  onReview,
}: OrderTrackingViewProps) {
  const rank = ORDER_RANK[order.status] ?? 0;

  return (
    <div className="rounded-3xl border border-border bg-card p-5 sm:p-8 shadow-lg space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#9B7A3B] dark:text-[#D4AF68]">
            Live Order Journey
          </span>
          <h3 className="font-editorial text-2xl font-bold">{order.orderNumber}</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onShare(order.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
          >
            <Share2 className="h-3.5 w-3.5" /> Share Live Status
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-muted px-3 py-2 text-xs font-semibold"
          >
            Close
          </button>
        </div>
      </div>

      {/* Delivery Completion Thank-You Banner */}
      {order.status === "DELIVERED" && (
        <div className="rounded-2xl bg-[#102D23] p-6 text-center text-[#FFF1D8] space-y-2">
          <h4 className="font-editorial text-2xl font-bold text-[#D4AF68]">
            Delivered With Love.
          </h4>
          <p className="font-telugu text-sm text-[#E8C98E]">ప్రతి ముద్దలో తెలుగుతనం!</p>
          <p className="text-xs text-[#FFF1D8]/85">
            Thank you for making Padanisa a part of your day.
          </p>
          <button
            type="button"
            onClick={() => onReview(order)}
            className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF68] px-4 py-2 text-xs font-bold text-[#102D23]"
          >
            <Star className="h-3.5 w-3.5" /> How was your Padanisa experience?
          </button>
        </div>
      )}

      {/* Emotional Stage Timeline */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {STAGES.map((st, idx) => {
          const Icon = st.icon;
          const reached = idx <= rank;
          return (
            <div
              key={st.key}
              className={`rounded-2xl border p-3 text-xs transition ${
                reached
                  ? "border-[#D4AF68] bg-[#102D23] text-[#FFF1D8]"
                  : "border-border bg-background text-muted-foreground opacity-65"
              }`}
            >
              <Icon
                className={`h-4 w-4 mb-2 ${
                  reached ? "text-[#D4AF68]" : "text-muted-foreground"
                }`}
              />
              <p className="font-bold">{st.title}</p>
              <p className="mt-0.5 text-[11px] opacity-85">{st.subtitle}</p>
            </div>
          );
        })}
      </div>

      {/* Live Map & Rider Sheet */}
      {trackingData && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <LeafletMap
              center={[
                trackingData.rider?.latestLocation?.latitude ??
                  trackingData.kitchenMarker.latitude,
                trackingData.rider?.latestLocation?.longitude ??
                  trackingData.kitchenMarker.longitude,
              ]}
              markers={[
                {
                  lat: trackingData.kitchenMarker.latitude,
                  lng: trackingData.kitchenMarker.longitude,
                  label: trackingData.kitchenMarker.label,
                  type: "kitchen",
                },
                {
                  lat: trackingData.customerMarker.latitude,
                  lng: trackingData.customerMarker.longitude,
                  label: trackingData.customerMarker.label,
                  type: "customer",
                },
                ...(trackingData.rider?.latestLocation
                  ? [
                      {
                        lat: trackingData.rider.latestLocation.latitude,
                        lng: trackingData.rider.latestLocation.longitude,
                        label: `${trackingData.rider.name} (PADANISA Rider)`,
                        type: "rider" as const,
                      },
                    ]
                  : []),
              ]}
            />
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-border bg-muted/40 p-4 flex flex-col justify-between space-y-4 text-xs">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase tracking-wider text-muted-foreground">
                  Delivery Partner
                </span>
                <span className="rounded-full bg-[#102D23] px-2.5 py-0.5 text-[10px] font-bold text-[#D4AF68]">
                  {trackingData.rider?.trackingState?.replace(/_/g, " ") || "AWAITING RIDER"}
                </span>
              </div>

              {trackingData.rider ? (
                <div className="space-y-1.5">
                  <p className="font-editorial text-lg font-bold">
                    {trackingData.rider.name}
                  </p>
                  {trackingData.rider.mobile && (
                    <a
                      href={`tel:${trackingData.rider.mobile}`}
                      className="inline-flex items-center gap-1.5 font-semibold text-[#102D23] dark:text-[#D4AF68] underline"
                    >
                      <Phone className="h-3.5 w-3.5" /> {trackingData.rider.mobile}
                    </a>
                  )}
                </div>
              ) : (
                <p className="text-muted-foreground">
                  We are assigning a trusted PADANISA rider for your order.
                </p>
              )}

              <div className="border-t border-border pt-3 space-y-1">
                <p className="flex items-center gap-1 font-semibold">
                  <MapPin className="h-3.5 w-3.5 text-[#701F30]" />
                  {trackingData.customerMarker.label}
                </p>
                <p className="font-bold">
                  Cash Payable: {formatPaise(order.totalPayablePaise)}
                </p>
              </div>
            </div>

            {order.confirmationCode && order.status !== "DELIVERED" && (
              <div className="rounded-xl border border-[#D4AF68] bg-[#D4AF68]/15 p-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Delivery Confirmation Code
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-[0.25em] text-[#102D23] dark:text-[#D4AF68]">
                  {order.confirmationCode}
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Share only after receiving food &amp; paying cash.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
