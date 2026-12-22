import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getAuthenticatedUser } from "@/lib/security/session";
import {
  addAuditLog,
  addNotification,
  mutateStore,
  nextAssignmentCode,
  nextSettlementNumber,
  readStore,
} from "@/lib/database/store";
import { haversineDistanceKm } from "@/lib/utils/geo";
import { SEED_KITCHEN_ID } from "@/lib/database/seed-menu-data";

const AdminActionSchema = z.object({
  action: z.enum([
    "assign_rider",
    "provision_staff",
    "approve_rider",
    "settle_cash",
    "add_expense",
    "update_ingredient",
    "update_settings",
    "update_compliance",
    "publish_menu_item",
    "update_menu_item",
    "toggle_category_publish",
  ]),
  orderId: z.string().optional(),
  riderId: z.string().optional(),
  email: z.string().email().optional(),
  fullName: z.string().optional(),
  mobileNumber: z.string().optional(),
  role: z.enum(["kitchen", "rider", "admin"]).optional(),
  approvalStatus: z.enum(["PENDING", "APPROVED", "SUSPENDED"]).optional(),
  settlementModel: z.enum(["NET_SETTLEMENT", "GROSS_REMITTANCE"]).optional(),
  category: z.string().optional(),
  description: z.string().optional(),
  amountPaise: z.number().int().optional(),
  ingredientId: z.string().optional(),
  stockDelta: z.number().optional(),
  mode: z.enum(["DEVELOPMENT", "PRE_LAUNCH", "COMMERCIAL"]).optional(),
  freeDeliveryThresholdPaise: z.number().int().min(0).optional(),
  standardDeliveryFeePaise: z.number().int().min(0).optional(),
  fssaiStatus: z.enum(["PENDING_REGISTRATION", "REGISTERED", "EXEMPT_CHECK_PENDING"]).optional(),
  fssaiLicenseNumber: z.string().optional(),
  supportPhone: z.string().optional(),
  menuItemId: z.string().optional(),
  categoryId: z.string().optional(),
  pricePaise: z.number().int().min(0).optional(),
  portionSize: z.string().min(1).optional(),
  isPublished: z.boolean().optional(),
});

export async function GET() {
  const auth = await getAuthenticatedUser(["admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const store = readStore();

  const deliveredOrders = store.orders.filter((o) => o.status === "DELIVERED");
  const totalSalesPaise = deliveredOrders.reduce((s, o) => s + o.totalPayablePaise, 0);
  const totalDiscountsPaise = deliveredOrders.reduce((s, o) => s + o.discountPaise, 0);
  const totalCashCollectedPaise = store.codCollections.reduce(
    (s, c) => s + c.collectedAmountPaise,
    0
  );
  const unsettledCashPaise = store.codCollections
    .filter((c) => c.settlementStatus === "UNSETTLED")
    .reduce((s, c) => s + c.collectedAmountPaise, 0);
  const totalRiderEarningsPaise = store.riderEarnings.reduce(
    (s, e) => s + e.totalEarningPaise,
    0
  );
  const totalExpensesPaise = store.expenses.reduce((s, e) => s + e.amountPaise, 0);

  // Dish-level sales from actual orders
  const dishStatsMap = new Map<
    string,
    { name: string; quantity: number; revenuePaise: number; estimatedCostPaise: number }
  >();
  for (const order of deliveredOrders) {
    for (const item of order.items) {
      const menu = store.menuItems.find((m) => m.id === item.menuItemId);
      const prev = dishStatsMap.get(item.menuItemId) ?? {
        name: item.itemNameEn,
        quantity: 0,
        revenuePaise: 0,
        estimatedCostPaise: 0,
      };
      prev.quantity += item.quantity;
      prev.revenuePaise += item.lineTotalPaise;
      prev.estimatedCostPaise +=
        ((menu?.recipeCostPaise ?? 0) + (menu?.packagingCostPaise ?? 0)) * item.quantity;
      dishStatsMap.set(item.menuItemId, prev);
    }
  }

  return NextResponse.json({
    analytics: {
      totalOrders: store.orders.length,
      deliveredOrders: deliveredOrders.length,
      pendingOrders: store.orders.filter(
        (o) =>
          !["DELIVERED", "KITCHEN_REJECTED", "CUSTOMER_CANCELLED", "ADMIN_CANCELLED", "RETURNED"].includes(
            o.status
          )
      ).length,
      cancelledOrders: store.orders.filter((o) =>
        ["KITCHEN_REJECTED", "CUSTOMER_CANCELLED", "ADMIN_CANCELLED"].includes(o.status)
      ).length,
      totalSalesPaise,
      averageOrderValuePaise:
        deliveredOrders.length > 0 ? Math.round(totalSalesPaise / deliveredOrders.length) : 0,
      totalCashCollectedPaise,
      unsettledCashPaise,
      totalRiderEarningsPaise,
      totalDiscountsPaise,
      totalExpensesPaise,
      dishStats: Array.from(dishStatsMap.values()).sort((a, b) => b.quantity - a.quantity),
    },
    orders: store.orders,
    riders: store.riders,
    assignments: store.assignments,
    codCollections: store.codCollections,
    settlements: store.settlements,
    ingredients: store.ingredients,
    expenses: store.expenses,
    categories: store.categories,
    menuItems: store.menuItems,
    platformSettings: store.platformSettings,
    complianceSettings: store.complianceSettings,
    waitlist: store.waitlist,
    auditLogs: store.auditLogs.slice(0, 50),
  });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthenticatedUser(["admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = AdminActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid admin payload." }, { status: 400 });
  }
  const data = parsed.data;

  const result = mutateStore((s) => {
    const now = new Date().toISOString();

    if (data.action === "assign_rider") {
      const order = s.orders.find((o) => o.id === data.orderId);
      if (!order) return { status: 404, body: { error: "Order not found." } };
      if (["DELIVERED", "KITCHEN_REJECTED", "CUSTOMER_CANCELLED", "ADMIN_CANCELLED"].includes(order.status)) {
        return { status: 409, body: { error: "Cannot assign rider to a closed order." } };
      }
      const existingActive = s.assignments.find(
        (a) =>
          a.orderId === order.id &&
          !["REJECTED", "EXPIRED", "FAILED", "CANCELLED"].includes(a.status)
      );
      if (existingActive) {
        return { status: 409, body: { error: "Order already has an active rider assignment." } };
      }
      const rider = s.riders.find(
        (r) =>
          (data.riderId ? r.id === data.riderId : r.isOnline) &&
          r.approvalStatus === "APPROVED"
      );
      if (!rider) {
        return { status: 409, body: { error: "No approved online rider available." } };
      }
      const kitchen = s.kitchens[0];
      const distKm = haversineDistanceKm(
        kitchen.latitude,
        kitchen.longitude,
        order.deliveryAddressSnapshot.latitude,
        order.deliveryAddressSnapshot.longitude
      );
      const asg = {
        id: crypto.randomUUID(),
        assignmentCode: nextAssignmentCode(s),
        orderId: order.id,
        riderId: rider.id,
        riderName: rider.fullName,
        riderMobile: rider.mobileNumber,
        status: "OFFERED" as const,
        distanceKm: distKm,
        riderEarningPaise: 4000,
        offerExpiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        createdAt: now,
      };
      s.assignments.unshift(asg);
      addNotification(s, {
        userId: rider.id,
        targetRole: "rider",
        title: `New Delivery Request ${asg.assignmentCode}`,
        body: `Order ${order.orderNumber} ready for pickup (${distKm} km).`,
        link: "/rider",
      });
      return { status: 201, body: { ok: true, assignment: asg } };
    }

    if (data.action === "provision_staff") {
      if (!data.email || !data.role || !data.fullName) {
        return { status: 400, body: { error: "email, fullName, and role are required." } };
      }
      const email = data.email.trim().toLowerCase();
      let prof = s.profiles.find((p) => p.email.toLowerCase() === email);
      if (!prof) {
        prof = {
          id: `${data.role}-${crypto.randomUUID()}`,
          email,
          fullName: data.fullName,
          mobileNumber: data.mobileNumber,
          mobileVerified: false,
          preferredLanguage: "en",
          spicePreference: "MEDIUM",
          isOnboarded: true,
          isSuspended: false,
          roles: [data.role],
          createdAt: now,
        };
        s.profiles.push(prof);
      } else if (!prof.roles.includes(data.role)) {
        prof.roles.push(data.role);
      }
      if (data.role === "rider" && !s.riders.find((r) => r.id === prof!.id)) {
        s.riders.push({
          id: prof.id,
          fullName: prof.fullName,
          email: prof.email,
          mobileNumber: prof.mobileNumber,
          vehicleType: "Two-Wheeler",
          licenseVerified: false,
          insuranceVerified: false,
          approvalStatus: "APPROVED",
          isOnline: false,
        });
      }
      addAuditLog(s, {
        actorId: auth.user.id,
        actorRole: "admin",
        action: "STAFF_PROVISIONED",
        entityType: "profile",
        entityId: prof.id,
        details: { email, role: data.role },
      });
      return { status: 201, body: { ok: true, profile: prof } };
    }

    if (data.action === "approve_rider") {
      const rider = s.riders.find((r) => r.id === data.riderId);
      if (!rider) return { status: 404, body: { error: "Rider not found." } };
      rider.approvalStatus = data.approvalStatus ?? "APPROVED";
      return { status: 200, body: { ok: true, rider } };
    }

    if (data.action === "settle_cash") {
      if (!data.riderId) return { status: 400, body: { error: "riderId required." } };
      const rider = s.riders.find((r) => r.id === data.riderId);
      if (!rider) return { status: 404, body: { error: "Rider not found." } };

      const unsettledCod = s.codCollections.filter(
        (c) => c.riderId === data.riderId && c.settlementStatus === "UNSETTLED"
      );
      if (unsettledCod.length === 0) {
        return { status: 409, body: { error: "No unsettled COD collections for this rider." } };
      }

      const grossCash = unsettledCod.reduce((acc, c) => acc + c.collectedAmountPaise, 0);
      const unsettledEarnings = s.riderEarnings.filter(
        (e) => e.riderId === data.riderId && e.settlementStatus === "UNSETTLED"
      );
      const totalEarnings = unsettledEarnings.reduce(
        (acc, e) => acc + e.totalEarningPaise,
        0
      );
      const model = data.settlementModel ?? "NET_SETTLEMENT";
      const deducted = model === "NET_SETTLEMENT" ? Math.min(grossCash, totalEarnings) : 0;
      const netRemitted = grossCash - deducted;

      unsettledCod.forEach((c) => {
        c.settlementStatus = "SETTLED";
      });
      if (model === "NET_SETTLEMENT") {
        unsettledEarnings.forEach((e) => {
          e.settlementStatus = "SETTLED";
        });
      }

      const settlement = {
        id: crypto.randomUUID(),
        settlementNumber: nextSettlementNumber(s),
        riderId: rider.id,
        riderName: rider.fullName,
        grossCashCollectedPaise: grossCash,
        riderEarningsDeductedPaise: deducted,
        netCashRemittedPaise: netRemitted,
        settlementModel: model,
        settledBy: auth.user.id,
        orderIds: unsettledCod.map((c) => c.orderId),
        settledAt: now,
      };
      s.settlements.unshift(settlement);

      addAuditLog(s, {
        actorId: auth.user.id,
        actorRole: "admin",
        action: "RIDER_CASH_SETTLED",
        entityType: "cash_settlement",
        entityId: settlement.id,
        details: { grossCash, deducted, netRemitted },
      });

      return { status: 201, body: { ok: true, settlement } };
    }

    if (data.action === "add_expense") {
      if (!data.category || !data.description || !data.amountPaise || data.amountPaise <= 0) {
        return { status: 400, body: { error: "Valid expense fields required." } };
      }
      const exp = {
        id: crypto.randomUUID(),
        kitchenId: SEED_KITCHEN_ID,
        category: data.category,
        description: data.description,
        amountPaise: data.amountPaise,
        expenseDate: now.slice(0, 10),
        recordedBy: auth.user.id,
        createdAt: now,
      };
      s.expenses.unshift(exp);
      return { status: 201, body: { ok: true, expense: exp } };
    }

    if (data.action === "update_ingredient") {
      const ing = s.ingredients.find((i) => i.id === data.ingredientId);
      if (!ing) return { status: 404, body: { error: "Ingredient not found." } };
      const nextStock = ing.currentStock + (data.stockDelta ?? 0);
      if (nextStock < 0) {
        return { status: 409, body: { error: "Stock cannot be negative." } };
      }
      ing.currentStock = Math.round(nextStock * 1000) / 1000;
      ing.updatedAt = now;
      return { status: 200, body: { ok: true, ingredient: ing } };
    }

    if (data.action === "update_settings") {
      if (data.mode === "COMMERCIAL") {
        if (
          s.complianceSettings.fssaiStatus !== "REGISTERED" ||
          !s.complianceSettings.fssaiLicenseNumber?.trim()
        ) {
          return {
            status: 409,
            body: {
              error:
                "Cannot activate COMMERCIAL mode until FSSAI status is REGISTERED and a valid license number is saved.",
            },
          };
        }
      }
      if (data.mode) s.platformSettings.mode = data.mode;
      if (data.freeDeliveryThresholdPaise !== undefined) {
        s.platformSettings.freeDeliveryThresholdPaise = data.freeDeliveryThresholdPaise;
      }
      if (data.standardDeliveryFeePaise !== undefined) {
        s.platformSettings.standardDeliveryFeePaise = data.standardDeliveryFeePaise;
      }
      addAuditLog(s, {
        actorId: auth.user.id,
        actorRole: "admin",
        action: "PLATFORM_SETTINGS_UPDATED",
        entityType: "platform_settings",
        details: { mode: s.platformSettings.mode },
      });
      return { status: 200, body: { ok: true, platformSettings: s.platformSettings } };
    }

    if (data.action === "update_compliance") {
      if (data.fssaiStatus) s.complianceSettings.fssaiStatus = data.fssaiStatus;
      if (data.fssaiLicenseNumber !== undefined) {
        s.complianceSettings.fssaiLicenseNumber = data.fssaiLicenseNumber.trim();
      }
      if (data.supportPhone !== undefined) {
        s.complianceSettings.supportPhone = data.supportPhone.trim();
      }
      addAuditLog(s, {
        actorId: auth.user.id,
        actorRole: "admin",
        action: "COMPLIANCE_UPDATED",
        entityType: "compliance_settings",
        details: { fssaiStatus: s.complianceSettings.fssaiStatus },
      });
      return { status: 200, body: { ok: true, complianceSettings: s.complianceSettings } };
    }

    if (data.action === "publish_menu_item") {
      const item = s.menuItems.find((m) => m.id === data.menuItemId);
      if (!item) return { status: 404, body: { error: "Menu item not found." } };
      item.isPublished = data.isPublished ?? !item.isPublished;
      item.isDraftProposal = !item.isPublished;
      return { status: 200, body: { ok: true, menuItem: item } };
    }

    if (data.action === "update_menu_item") {
      const item = s.menuItems.find((m) => m.id === data.menuItemId);
      if (!item) return { status: 404, body: { error: "Menu item not found." } };
      if (data.pricePaise !== undefined) item.pricePaise = data.pricePaise;
      if (data.portionSize !== undefined) item.portionSize = data.portionSize.trim();
      if (data.isPublished !== undefined) {
        item.isPublished = data.isPublished;
        item.isDraftProposal = !data.isPublished;
      }
      addAuditLog(s, {
        actorId: auth.user.id,
        actorRole: "admin",
        action: "MENU_ITEM_FINALIZED",
        entityType: "menu_item",
        entityId: item.id,
        details: {
          pricePaise: item.pricePaise,
          portionSize: item.portionSize,
          isPublished: item.isPublished,
        },
      });
      return { status: 200, body: { ok: true, menuItem: item } };
    }

    if (data.action === "toggle_category_publish") {
      const cat = s.categories.find((c) => c.id === data.categoryId);
      if (!cat) return { status: 404, body: { error: "Category not found." } };
      const nextPub = data.isPublished ?? !cat.isPublished;
      cat.isPublished = nextPub;
      s.menuItems
        .filter((m) => m.categoryId === cat.id)
        .forEach((m) => {
          m.isPublished = nextPub;
          m.isDraftProposal = !nextPub;
        });
      addAuditLog(s, {
        actorId: auth.user.id,
        actorRole: "admin",
        action: "CATEGORY_PUBLISH_TOGGLED",
        entityType: "category",
        entityId: cat.id,
        details: { isPublished: nextPub },
      });
      return { status: 200, body: { ok: true, category: cat } };
    }

    return { status: 400, body: { error: "Unknown action." } };
  });

  return NextResponse.json(result.body, { status: result.status });
}
