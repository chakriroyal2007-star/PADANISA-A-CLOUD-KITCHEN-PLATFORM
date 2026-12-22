"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Download, ShieldCheck, Truck, Users, Wallet, Settings } from "lucide-react";
import { PadanisaHeader } from "@/components/brand/PadanisaHeader";
import { formatPaise } from "@/lib/utils/cn";
import type {
  ComplianceSettings,
  Expense,
  Ingredient,
  MenuItem,
  Order,
  PlatformSettings,
  Rider,
} from "@/types/domain";

interface AdminOverviewData {
  analytics: {
    totalOrders: number;
    deliveredOrders: number;
    pendingOrders: number;
    cancelledOrders: number;
    totalSalesPaise: number;
    averageOrderValuePaise: number;
    totalCashCollectedPaise: number;
    unsettledCashPaise: number;
    totalRiderEarningsPaise: number;
    totalDiscountsPaise: number;
    totalExpensesPaise: number;
    dishStats: {
      name: string;
      quantity: number;
      revenuePaise: number;
      estimatedCostPaise: number;
    }[];
  };
  orders: Order[];
  riders: Rider[];
  ingredients: Ingredient[];
  expenses: Expense[];
  menuItems: MenuItem[];
  platformSettings: PlatformSettings;
  complianceSettings: ComplianceSettings;
  waitlist: { id: string; email: string; locality: string; createdAt: string }[];
  auditLogs: { id: string; action: string; entityType: string; createdAt: string }[];
}

export default function AdminPortalPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [tab, setTab] = useState<
    "overview" | "orders" | "settlements" | "inventory" | "staff" | "settings"
  >("overview");
  const [error, setError] = useState<string | null>(null);

  // Staff provisioning form
  const [staffEmail, setStaffEmail] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffRole, setStaffRole] = useState<"kitchen" | "rider" | "admin">("rider");

  // Expense form
  const [expCategory, setExpCategory] = useState("Ingredients");
  const [expDesc, setExpDesc] = useState("");
  const [expRupees, setExpRupees] = useState("");

  const loadData = useCallback(async () => {
    const res = await fetch("/api/admin/overview");
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 10000);
    return () => clearInterval(timer);
  }, [loadData]);

  const sendAdminAction = async (payload: Record<string, unknown>) => {
    setError(null);
    const res = await fetch("/api/admin/overview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const d = await res.json();
    if (!res.ok) setError(d.error || "Operation failed.");
    else await loadData();
  };

  const exportOrdersCsv = () => {
    if (!data) return;
    const rows = [
      ["OrderNumber", "Customer", "Status", "TotalINR", "CODStatus", "PlacedAt"].join(","),
      ...data.orders.map((o) =>
        [
          o.orderNumber,
          `"${o.customerName}"`,
          o.status,
          (o.totalPayablePaise / 100).toFixed(2),
          o.codStatus,
          o.placedAt,
        ].join(",")
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `padanisa-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <PadanisaHeader portalLabel="Administrator Command Centre" showLogout />
        <div className="p-8 text-center text-sm text-muted-foreground">
          Loading Founder Command Centre...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <PadanisaHeader portalLabel="Administrator Command Centre" showLogout />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold">
              PADANISA Command Centre
            </h1>
            <p className="text-xs text-muted-foreground">
              Mode: <strong>{data.platformSettings.mode}</strong> • FSSAI:{" "}
              <strong>{data.complianceSettings.fssaiStatus}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={exportOrdersCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" /> Export Orders CSV
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-[#701F30]/40 bg-[#701F30]/10 p-3 text-xs text-[#701F30] dark:text-red-300">
            {error}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["overview", "Analytics Overview"],
              ["orders", "Orders & Dispatch"],
              ["settlements", "COD & Settlements"],
              ["inventory", "Inventory & Expenses"],
              ["staff", "Riders & Staff"],
              ["settings", "Settings & Compliance"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                tab === key
                  ? "bg-[#102D23] text-[#D4AF68]"
                  : "bg-card border border-border text-muted-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">Total Sales (Delivered)</p>
                <p className="mt-1 font-editorial text-2xl font-bold">
                  {formatPaise(data.analytics.totalSalesPaise)}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">Orders (Del / Total)</p>
                <p className="mt-1 font-editorial text-2xl font-bold">
                  {data.analytics.deliveredOrders} / {data.analytics.totalOrders}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">Unsettled Cash with Riders</p>
                <p className="mt-1 font-editorial text-2xl font-bold text-[#701F30] dark:text-[#D4AF68]">
                  {formatPaise(data.analytics.unsettledCashPaise)}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">Recorded Expenses</p>
                <p className="mt-1 font-editorial text-2xl font-bold">
                  {formatPaise(data.analytics.totalExpensesPaise)}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="font-editorial text-lg font-bold mb-4">
                Dish Performance (Actual Delivered Sales)
              </h2>
              {data.analytics.dishStats.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No delivered orders recorded yet. Real analytics will populate automatically as orders complete.
                </p>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.analytics.dishStats.slice(0, 8).map((d) => ({
                        name: d.name,
                        revenueINR: Math.round(d.revenuePaise / 100),
                        estCostINR: Math.round(d.estimatedCostPaise / 100),
                      }))}
                    >
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="revenueINR" fill="#102D23" name="Revenue (₹)" />
                      <Bar dataKey="estCostINR" fill="#D4AF68" name="Est. Cost (₹)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "orders" && (
          <div className="space-y-3">
            {data.orders.map((ord) => (
              <div
                key={ord.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-xs"
              >
                <div>
                  <p className="font-bold text-sm">
                    {ord.orderNumber} — {ord.customerName}
                  </p>
                  <p className="text-muted-foreground">
                    {formatPaise(ord.totalPayablePaise)} • Status: {ord.status}
                  </p>
                </div>
                {!["DELIVERED", "KITCHEN_REJECTED", "CUSTOMER_CANCELLED", "ADMIN_CANCELLED"].includes(
                  ord.status
                ) && (
                  <button
                    type="button"
                    onClick={() => sendAdminAction({ action: "assign_rider", orderId: ord.id })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#102D23] px-4 py-2 font-bold text-[#D4AF68]"
                  >
                    <Truck className="h-3.5 w-3.5" /> Assign Online Rider
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "settlements" && (
          <div className="space-y-4">
            <h2 className="font-editorial text-lg font-bold flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[#D4AF68]" /> Rider COD Cash Settlements
            </h2>
            {data.riders.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 text-xs"
              >
                <div>
                  <p className="font-bold text-sm">{r.fullName}</p>
                  <p className="text-muted-foreground">{r.email}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      sendAdminAction({
                        action: "settle_cash",
                        riderId: r.id,
                        settlementModel: "NET_SETTLEMENT",
                      })
                    }
                    className="rounded-xl bg-[#102D23] px-4 py-2 font-bold text-[#D4AF68]"
                  >
                    Settle Net Cash
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      sendAdminAction({
                        action: "settle_cash",
                        riderId: r.id,
                        settlementModel: "GROSS_REMITTANCE",
                      })
                    }
                    className="rounded-xl border border-border px-4 py-2 font-semibold"
                  >
                    Settle Gross
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "inventory" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3 rounded-2xl border border-border bg-card p-5">
              <h2 className="font-editorial text-lg font-bold">Kitchen Inventory</h2>
              {data.ingredients.map((ing) => (
                <div
                  key={ing.id}
                  className="flex items-center justify-between border-b border-border pb-2 text-xs"
                >
                  <div>
                    <p className="font-bold">{ing.name}</p>
                    <p className="text-muted-foreground">
                      Stock: {ing.currentStock} {ing.unit} (Reorder at {ing.reorderThreshold})
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        sendAdminAction({
                          action: "update_ingredient",
                          ingredientId: ing.id,
                          stockDelta: 5,
                        })
                      }
                      className="rounded bg-emerald-600 px-2.5 py-1 font-bold text-white"
                    >
                      +5
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        sendAdminAction({
                          action: "update_ingredient",
                          ingredientId: ing.id,
                          stockDelta: -1,
                        })
                      }
                      className="rounded bg-[#701F30] px-2.5 py-1 font-bold text-white"
                    >
                      -1
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
              <h2 className="font-editorial text-lg font-bold">Record Expense</h2>
              <div className="space-y-2 text-xs">
                <input
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  placeholder="Category"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2"
                />
                <input
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="Description"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2"
                />
                <input
                  type="number"
                  value={expRupees}
                  onChange={(e) => setExpRupees(e.target.value)}
                  placeholder="Amount (₹)"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2"
                />
                <button
                  type="button"
                  onClick={() => {
                    sendAdminAction({
                      action: "add_expense",
                      category: expCategory,
                      description: expDesc,
                      amountPaise: Math.round(Number(expRupees) * 100),
                    });
                    setExpDesc("");
                    setExpRupees("");
                  }}
                  className="w-full rounded-xl bg-[#102D23] py-2.5 font-bold text-[#D4AF68]"
                >
                  Save Expense
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === "staff" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-5 space-y-3 text-xs">
              <h2 className="font-editorial text-lg font-bold flex items-center gap-2">
                <Users className="h-5 w-5 text-[#D4AF68]" /> Provision Staff / Rider Account
              </h2>
              <input
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="Full Name"
                className="w-full rounded-xl border border-border bg-background px-3 py-2"
              />
              <input
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="Email Address"
                className="w-full rounded-xl border border-border bg-background px-3 py-2"
              />
              <select
                value={staffRole}
                onChange={(e) =>
                  setStaffRole(e.target.value as "kitchen" | "rider" | "admin")
                }
                className="w-full rounded-xl border border-border bg-background px-3 py-2"
              >
                <option value="rider">Delivery Partner (Rider)</option>
                <option value="kitchen">Kitchen Partner</option>
                <option value="admin">Administrator</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  sendAdminAction({
                    action: "provision_staff",
                    fullName: staffName,
                    email: staffEmail,
                    role: staffRole,
                  });
                  setStaffName("");
                  setStaffEmail("");
                }}
                className="w-full rounded-xl bg-[#102D23] py-2.5 font-bold text-[#D4AF68]"
              >
                Provision Authorized Account
              </button>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-2 text-xs">
              <h2 className="font-editorial text-lg font-bold">Approved Riders</h2>
              {data.riders.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between border-b border-border py-2"
                >
                  <span>
                    {r.fullName} ({r.approvalStatus})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      sendAdminAction({
                        action: "approve_rider",
                        riderId: r.id,
                        approvalStatus:
                          r.approvalStatus === "APPROVED" ? "SUSPENDED" : "APPROVED",
                      })
                    }
                    className="rounded-lg border border-border px-2.5 py-1 font-semibold"
                  >
                    {r.approvalStatus === "APPROVED" ? "Suspend" : "Approve"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "settings" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-card p-5 space-y-4 text-xs">
              <h2 className="font-editorial text-lg font-bold flex items-center gap-2">
                <Settings className="h-5 w-5 text-[#D4AF68]" /> Platform Operating Mode
              </h2>
              <div className="flex flex-wrap gap-2">
                {(["DEVELOPMENT", "PRE_LAUNCH", "COMMERCIAL"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => sendAdminAction({ action: "update_settings", mode: m })}
                    className={`rounded-xl px-4 py-2 font-bold ${
                      data.platformSettings.mode === m
                        ? "bg-[#102D23] text-[#D4AF68]"
                        : "border border-border"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <p className="text-muted-foreground">
                In <strong>PRE_LAUNCH</strong> mode, backend checkout is strictly disabled while the public menu remains browsable.
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 space-y-3 text-xs">
              <h2 className="font-editorial text-lg font-bold flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#D4AF68]" /> Compliance & Legal
              </h2>
              <p>
                <strong>Business Name:</strong> {data.complianceSettings.legalBusinessName}
              </p>
              <p>
                <strong>FSSAI Status:</strong> {data.complianceSettings.fssaiStatus}
              </p>
              <p>
                <strong>Waitlist Signups:</strong> {data.waitlist.length}
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
