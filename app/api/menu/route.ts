import { NextRequest, NextResponse } from "next/server";
import { readStore } from "@/lib/database/store";
import { evaluateSmartMealClock } from "@/lib/utils/ist-clock";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const includeDrafts = searchParams.get("includeDrafts") === "true";

  const store = readStore();
  const kitchen = store.kitchens[0];
  const clock = evaluateSmartMealClock(store.servicePeriods, {
    enabledExtraPeriods: store.platformSettings.enabledExtraPeriods,
  });

  const categories = store.categories
    .filter((c) => includeDrafts || c.isPublished)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  const items = store.menuItems
    .filter((item) => includeDrafts || (item.isPublished && item.isActive))
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((item) => {
      const activeBatch = store.dailyBatches.find(
        (b) => b.menuItemId === item.id && b.status === "ACTIVE"
      );
      const batchRemaining = activeBatch
        ? Math.max(
            0,
            activeBatch.totalPortions -
              activeBatch.reservedPortions -
              activeBatch.soldPortions -
              activeBatch.wastagePortions
          )
        : null;

      const availableInCurrentPeriod = clock.activePeriod
        ? item.servicePeriods.includes(clock.activePeriod.code)
        : false;

      const effectiveStock =
        batchRemaining !== null ? Math.min(item.stockQuantity, batchRemaining) : item.stockQuantity;

      return {
        ...item,
        availableInCurrentPeriod,
        isOrderableNow:
          kitchen.isOpen &&
          kitchen.acceptingOrders &&
          availableInCurrentPeriod &&
          !item.isSoldOut &&
          effectiveStock > 0,
        freshBatch: activeBatch
          ? {
              id: activeBatch.id,
              batchCode: activeBatch.batchCode,
              remainingPortions: batchRemaining,
              availableUntil: activeBatch.availableUntil,
            }
          : null,
      };
    });

  return NextResponse.json({
    kitchen: {
      id: kitchen.id,
      name: kitchen.name,
      publicAreaLabel: kitchen.publicAreaLabel,
      isOpen: kitchen.isOpen,
      acceptingOrders: kitchen.acceptingOrders,
      pauseReason: kitchen.pauseReason,
    },
    clock,
    servicePeriods: store.servicePeriods,
    categories,
    items,
    reviews: store.reviews.slice(0, 20),
    platformSettings: {
      mode: store.platformSettings.mode,
      freeDeliveryThresholdPaise: store.platformSettings.freeDeliveryThresholdPaise,
      standardDeliveryFeePaise: store.platformSettings.standardDeliveryFeePaise,
      minOrderValuePaise: store.platformSettings.minOrderValuePaise,
    },
  });
}
