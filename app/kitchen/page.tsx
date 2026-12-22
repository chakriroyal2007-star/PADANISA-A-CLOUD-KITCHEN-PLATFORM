"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChefHat, Check, Flame, Package, Power, Printer, X } from "lucide-react";
import { PadanisaHeader } from "@/components/brand/PadanisaHeader";
import { formatPaise } from "@/lib/utils/cn";
import type { DailyBatch, DeliveryAssignment, Kitchen, MenuItem, Order } from "@/types/domain";

export default function KitchenPortalPage() {
  const [kitchen, setKitchen] = useState<Kitchen | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [assignments, setAssignments] = useState<DeliveryAssignment[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [batches, setBatches] = useState<DailyBatch[]>([]);
  const [tab, setTab] = useState<"orders" | "menu" | "batches">("orders");
  const [rejectingOrderId, setRejectingOrderId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("Food unavailable");
  const [error, setError] = useState<string | null>(null);

  // Fresh batch form
  const [batchItemId, setBatchItemId] = useState("chicken-dum-biryani");
  const [batchPortions, setBatchPortions] = useState(20);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/kitchen/orders");
    if (res.ok) {
      const d = await res.json();
      setKitchen(d.kitchen);
      setOrders(d.orders || []);
      setAssignments(d.assignments || []);
      setMenuItems(d.menuItems || []);
      setBatches(d.batches || []);
    }
  }, []);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 8000);
    return () => clearInterval(timer);
  }, [loadData]);

  const sendAction = async (payload: Record<string, unknown>) => {
    setError(null);
    const res = await fetch("/api/kitchen/orders", {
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

  const createBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ menuItemId: batchItemId, totalPortions: batchPortions }),
    });
    if (res.ok) await loadData();
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PadanisaHeader portalLabel="Kitchen Partner Portal" showLogout />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 space-y-6">
        {/* Kitchen Status Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#102D23] text-[#D4AF68]">
              <ChefHat className="h-6 w-6" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#9B7A3B] dark:text-[#D4AF68]">
                Padanisa Kitchen
              </span>
              <h1 className="font-editorial text-2xl font-bold">
                {kitchen?.name || "Every great meal begins here."}
              </h1>
              <p className="text-xs text-muted-foreground">
                Every great meal begins here • Status: {kitchen?.isOpen ? "OPEN" : "CLOSED"} •{" "}
                {kitchen?.acceptingOrders ? "Accepting Orders" : "Paused"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                sendAction({ action: "toggle_kitchen", isOpen: !kitchen?.isOpen })
              }
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold ${
                kitchen?.isOpen
                  ? "bg-emerald-600 text-white"
                  : "bg-[#701F30] text-white"
              }`}
            >
              <Power className="h-4 w-4" />
              {kitchen?.isOpen ? "Kitchen Open" : "Kitchen Closed"}
            </button>

            <button
              type="button"
              onClick={() =>
                sendAction({
                  action: "toggle_kitchen",
                  acceptingOrders: !kitchen?.acceptingOrders,
                })
              }
              className="rounded-xl border border-border px-4 py-2.5 text-xs font-semibold"
            >
              {kitchen?.acceptingOrders ? "Pause New Orders" : "Resume Orders"}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-[#701F30]/40 bg-[#701F30]/10 p-3 text-xs text-[#701F30] dark:text-red-300">
            {error}
          </div>
        )}

        <div className="flex gap-2">
          {(["orders", "menu", "batches"] as const).map((tKey) => (
            <button
              key={tKey}
              type="button"
              onClick={() => setTab(tKey)}
              className={`rounded-full px-5 py-2 text-xs font-bold uppercase tracking-wider ${
                tab === tKey
                  ? "bg-[#102D23] text-[#D4AF68]"
                  : "bg-card border border-border text-muted-foreground"
              }`}
            >
              {tKey === "orders"
                ? `Orders (${orders.length})`
                : tKey === "menu"
                ? "Dish Stock & Sold Out"
                : "Fresh Batches"}
            </button>
          ))}
        </div>

        {tab === "orders" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {orders.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
                No incoming orders yet.
              </div>
            ) : (
              orders.map((ord) => {
                const asg = assignments.find(
                  (a) =>
                    a.orderId === ord.id &&
                    !["REJECTED", "EXPIRED", "CANCELLED"].includes(a.status)
                );
                return (
                  <div
                    key={ord.id}
                    className="rounded-2xl border border-border bg-card p-5 shadow-sm space-y-4"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-editorial text-xl font-bold">
                          {ord.orderNumber}
                        </span>
                        <p className="text-xs text-muted-foreground">
                          {ord.customerName} • {new Date(ord.placedAt).toLocaleTimeString()}
                        </p>
                      </div>
                      <span className="rounded-full bg-[#102D23] px-3 py-1 text-xs font-bold text-[#D4AF68]">
                        {ord.status.replace(/_/g, " ")}
                      </span>
                    </div>

                    <div className="space-y-1.5 rounded-xl bg-muted/50 p-3 text-xs">
                      {ord.items.map((it) => (
                        <div key={it.id} className="flex justify-between font-medium">
                          <span>
                            {it.quantity}× {it.itemNameEn} ({it.itemNameTe})
                          </span>
                          <span>{formatPaise(it.lineTotalPaise)}</span>
                        </div>
                      ))}
                      {ord.specialInstructions && (
                        <p className="pt-1 text-[#701F30] font-semibold">
                          Note: {ord.specialInstructions}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>COD Total: {formatPaise(ord.totalPayablePaise)}</span>
                      <span>
                        {asg ? `Rider: ${asg.riderName} (${asg.status})` : "No rider assigned yet"}
                      </span>
                    </div>

                    {/* Large accessible action buttons */}
                    <div className="flex flex-wrap gap-2">
                      {ord.status === "PLACED" && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              sendAction({ action: "accept", orderId: ord.id, prepMinutes: 20 })
                            }
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white"
                          >
                            <Check className="h-4 w-4" /> Accept Order
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingOrderId(ord.id)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#701F30] px-4 py-3 text-xs font-bold text-white"
                          >
                            <X className="h-4 w-4" /> Reject
                          </button>
                        </>
                      )}
                      {ord.status === "KITCHEN_ACCEPTED" && (
                        <button
                          type="button"
                          onClick={() => sendAction({ action: "prepare", orderId: ord.id })}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#102D23] py-3 text-xs font-bold text-[#D4AF68]"
                        >
                          <Flame className="h-4 w-4" /> Start Preparing
                        </button>
                      )}
                      {ord.status === "PREPARING" && (
                        <button
                          type="button"
                          onClick={() => sendAction({ action: "pack", orderId: ord.id })}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#102D23] py-3 text-xs font-bold text-[#D4AF68]"
                        >
                          <Package className="h-4 w-4" /> Mark Packed
                        </button>
                      )}
                      {ord.status === "PACKED" && (
                        <button
                          type="button"
                          onClick={() => sendAction({ action: "ready", orderId: ord.id })}
                          className="flex-1 rounded-xl bg-[#D4AF68] py-3 text-xs font-bold text-[#102D23]"
                        >
                          Mark Ready for Pickup
                        </button>
                      )}
                      {ord.status === "READY_FOR_PICKUP" && (
                        <button
                          type="button"
                          onClick={() => sendAction({ action: "handover", orderId: ord.id })}
                          className="flex-1 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white"
                        >
                          Confirm Parcel Handover to Rider
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="rounded-xl border border-border px-3 py-3 text-xs font-semibold"
                        title="Print Kitchen Order Ticket"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "menu" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {menuItems.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl border border-border bg-card p-4 text-xs"
              >
                <div>
                  <p className="font-bold">{m.nameEn}</p>
                  <p className="text-muted-foreground">
                    Stock: {m.stockQuantity} • {formatPaise(m.pricePaise)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    sendAction({
                      action: "toggle_sold_out",
                      menuItemId: m.id,
                      isSoldOut: !m.isSoldOut,
                    })
                  }
                  className={`rounded-lg px-3 py-1.5 font-bold ${
                    m.isSoldOut
                      ? "bg-[#701F30] text-white"
                      : "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
                  }`}
                >
                  {m.isSoldOut ? "Sold Out" : "Available"}
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === "batches" && (
          <div className="space-y-4">
            <form
              onSubmit={createBatch}
              className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-5"
            >
              <div>
                <label className="text-xs font-semibold">Dish</label>
                <select
                  value={batchItemId}
                  onChange={(e) => setBatchItemId(e.target.value)}
                  className="mt-1 block rounded-xl border border-border bg-background px-3 py-2 text-xs"
                >
                  {menuItems.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold">Portions</label>
                <input
                  type="number"
                  min={1}
                  value={batchPortions}
                  onChange={(e) => setBatchPortions(Number(e.target.value))}
                  className="mt-1 block w-24 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#102D23] px-4 py-2 text-xs font-bold text-[#D4AF68]"
              >
                Create Fresh Batch
              </button>
            </form>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {batches.map((b) => {
                const rem =
                  b.totalPortions - b.reservedPortions - b.soldPortions - b.wastagePortions;
                return (
                  <div key={b.id} className="rounded-xl border border-border bg-card p-4 text-xs">
                    <div className="flex justify-between font-bold">
                      <span>{b.batchCode}</span>
                      <span>{b.status}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      Total: {b.totalPortions} • Reserved: {b.reservedPortions} • Sold:{" "}
                      {b.soldPortions} • Wastage: {b.wastagePortions} • Remaining: {rem}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Rejection Reason Modal */}
      {rejectingOrderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 space-y-4">
            <h3 className="font-editorial text-lg font-bold">Reject Order</h3>
            <select
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
            >
              <option value="Food unavailable">Food unavailable</option>
              <option value="Kitchen capacity exceeded">Kitchen capacity exceeded</option>
              <option value="Temporary kitchen closure">Temporary kitchen closure</option>
              <option value="Operational issue">Operational issue</option>
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRejectingOrderId(null)}
                className="flex-1 rounded-xl border border-border py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await sendAction({
                    action: "reject",
                    orderId: rejectingOrderId,
                    reason: rejectReason,
                  });
                  setRejectingOrderId(null);
                }}
                className="flex-1 rounded-xl bg-[#701F30] py-2 text-xs font-bold text-white"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
