import type { AppRole, DeliveryAssignmentStatus, OrderStatus } from "@/types/domain";

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ["KITCHEN_ACCEPTED", "KITCHEN_REJECTED", "CUSTOMER_CANCELLED", "ADMIN_CANCELLED"],
  KITCHEN_ACCEPTED: ["PREPARING", "CUSTOMER_CANCELLED", "ADMIN_CANCELLED"],
  PREPARING: ["PACKED", "ADMIN_CANCELLED"],
  PACKED: ["READY_FOR_PICKUP", "ADMIN_CANCELLED"],
  READY_FOR_PICKUP: ["HANDED_OVER", "ADMIN_CANCELLED"],
  HANDED_OVER: ["PICKED_UP", "ADMIN_CANCELLED"],
  PICKED_UP: ["OUT_FOR_DELIVERY", "DELIVERY_FAILED", "ADMIN_CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "DELIVERY_FAILED", "RETURNED", "ADMIN_CANCELLED"],
  DELIVERED: [],
  KITCHEN_REJECTED: [],
  CUSTOMER_CANCELLED: [],
  ADMIN_CANCELLED: [],
  DELIVERY_FAILED: ["RETURNED", "OUT_FOR_DELIVERY", "ADMIN_CANCELLED"],
  RETURNED: [],
};

const TRANSITION_ACTORS: Partial<Record<OrderStatus, AppRole[]>> = {
  KITCHEN_ACCEPTED: ["kitchen", "admin"],
  KITCHEN_REJECTED: ["kitchen", "admin"],
  PREPARING: ["kitchen", "admin"],
  PACKED: ["kitchen", "admin"],
  READY_FOR_PICKUP: ["kitchen", "admin"],
  HANDED_OVER: ["kitchen", "admin"],
  PICKED_UP: ["rider", "admin"],
  OUT_FOR_DELIVERY: ["rider", "admin"],
  DELIVERED: ["rider", "admin"],
  DELIVERY_FAILED: ["rider", "admin"],
  RETURNED: ["kitchen", "admin"],
  CUSTOMER_CANCELLED: ["customer", "admin"],
  ADMIN_CANCELLED: ["admin"],
};

export function validateOrderTransition(
  current: OrderStatus,
  next: OrderStatus,
  actorRole: AppRole
): { ok: true } | { ok: false; error: string } {
  const allowedNext = ALLOWED_ORDER_TRANSITIONS[current] ?? [];
  if (!allowedNext.includes(next)) {
    return {
      ok: false,
      error: `Invalid order state transition from ${current} to ${next}.`,
    };
  }
  const allowedRoles = TRANSITION_ACTORS[next] ?? ["admin"];
  if (!allowedRoles.includes(actorRole)) {
    return {
      ok: false,
      error: `Role '${actorRole}' is not authorized to transition order to ${next}.`,
    };
  }
  return { ok: true };
}

export const ALLOWED_ASSIGNMENT_TRANSITIONS: Record<
  DeliveryAssignmentStatus,
  DeliveryAssignmentStatus[]
> = {
  OFFERED: ["ACCEPTED", "REJECTED", "EXPIRED", "CANCELLED"],
  ACCEPTED: ["ARRIVED_AT_KITCHEN", "CANCELLED"],
  ARRIVED_AT_KITCHEN: ["PICKED_UP", "CANCELLED"],
  PICKED_UP: ["OUT_FOR_DELIVERY", "FAILED", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "FAILED", "CANCELLED"],
  DELIVERED: [],
  REJECTED: [],
  EXPIRED: [],
  FAILED: [],
  CANCELLED: [],
};
