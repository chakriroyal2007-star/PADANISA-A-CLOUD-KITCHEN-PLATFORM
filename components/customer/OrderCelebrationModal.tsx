"use client";

import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Sparkles, Truck } from "lucide-react";
import { formatPaise } from "@/lib/utils/cn";
import type { Order } from "@/types/domain";

interface OrderCelebrationModalProps {
  order: Order;
  onTrackOrder: () => void;
  onContinueExploring: () => void;
}

export function OrderCelebrationModal({
  order,
  onTrackOrder,
  onContinueExploring,
}: OrderCelebrationModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Order Confirmation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#102D23]/95 p-4 text-[#FFF1D8]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="w-full max-w-lg rounded-3xl border border-[#D4AF68]/50 bg-[#173D32] p-6 sm:p-10 text-center shadow-2xl space-y-5"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.15, type: "spring", stiffness: 220 }}
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#D4AF68] text-[#102D23] shadow-lg"
        >
          <CheckCircle2 className="h-11 w-11" />
        </motion.div>

        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#D4AF68]">
            <Sparkles className="h-3.5 w-3.5" /> Order Received • {order.orderNumber}
          </span>
          <h2 className="font-editorial text-3xl font-bold text-[#FFF1D8]">
            Thank You for Choosing Padanisa!
          </h2>
          <p className="font-telugu text-base text-[#E8C98E]">
            పదనిసను ఎంచుకున్నందుకు ధన్యవాదాలు!
          </p>
        </div>

        <p className="text-sm text-[#FFF1D8]/85">
          Your order has reached our kitchen. A little Telugu happiness is on its way.
        </p>

        <div className="rounded-2xl border border-[#D4AF68]/30 bg-[#102D23]/80 p-4 text-left text-xs space-y-2">
          <div className="flex justify-between font-semibold text-[#D4AF68]">
            <span>Status</span>
            <span>{order.status.replace(/_/g, " ")}</span>
          </div>
          <div className="space-y-1 border-t border-white/10 pt-2">
            {order.items.map((it) => (
              <div key={it.id} className="flex justify-between">
                <span>
                  {it.quantity}× {it.itemNameEn}
                </span>
                <span>{formatPaise(it.lineTotalPaise)}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-bold text-[#FFF1D8]">
            <span>Cash Payable on Delivery</span>
            <span>{formatPaise(order.totalPayablePaise)}</span>
          </div>
        </div>

        <p className="text-xs italic text-[#E8C98E]">
          Prepared with care. Delivered with love.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 pt-1">
          <button
            type="button"
            onClick={onTrackOrder}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4AF68] py-3.5 text-sm font-bold text-[#102D23] shadow transition hover:bg-[#E8C98E]"
          >
            <Truck className="h-4 w-4" />
            Track My Order
          </button>
          <button
            type="button"
            onClick={onContinueExploring}
            className="flex-1 rounded-xl border border-[#D4AF68]/40 py-3.5 text-sm font-semibold text-[#FFF1D8] hover:bg-white/10"
          >
            Continue Exploring
          </button>
        </div>
      </motion.div>
    </div>
  );
}
