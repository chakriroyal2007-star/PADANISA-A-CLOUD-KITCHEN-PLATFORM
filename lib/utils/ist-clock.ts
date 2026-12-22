import type { ServicePeriod, ServicePeriodCode } from "@/types/domain";

export interface MealClockStatus {
  istTimeFormatted: string;
  istMinutesSinceMidnight: number;
  activePeriod: ServicePeriod | null;
  nextPeriod: ServicePeriod | null;
  secondsUntilNextOpen: number | null;
  isWithinServiceHours: boolean;
}

function timeStringToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Computes current IST time (Asia/Kolkata) using Intl.DateTimeFormat
 * so server logic never depends on the client's device clock or host TZ.
 */
export function getIstClockParts(now: Date = new Date()): {
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
  minutesSinceMidnight: number;
} {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? "0");
  const hours = get("hour") === 24 ? 0 : get("hour");
  const minutes = get("minute");
  const seconds = get("second");
  const formatted = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")} IST`;
  return {
    hours,
    minutes,
    seconds,
    formatted,
    minutesSinceMidnight: hours * 60 + minutes,
  };
}

export function evaluateSmartMealClock(
  periods: ServicePeriod[],
  options?: {
    now?: Date;
    enabledExtraPeriods?: ServicePeriodCode[];
  }
): MealClockStatus {
  const now = options?.now ?? new Date();
  const ist = getIstClockParts(now);
  const sorted = [...periods]
    .filter((p) => p.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  let activePeriod: ServicePeriod | null = null;
  for (const period of sorted) {
    const startMin = timeStringToMinutes(period.startTimeIst);
    const endMin = timeStringToMinutes(period.endTimeIst);
    if (ist.minutesSinceMidnight >= startMin && ist.minutesSinceMidnight < endMin) {
      activePeriod = period;
      break;
    }
  }

  // If admin enabled an extra collection outside normal hours, pick the first enabled one if none active
  if (!activePeriod && options?.enabledExtraPeriods?.length) {
    activePeriod =
      sorted.find((p) => options.enabledExtraPeriods?.includes(p.code)) ?? null;
  }

  // Find next upcoming period
  let nextPeriod: ServicePeriod | null = null;
  let secondsUntilNextOpen: number | null = null;

  if (!activePeriod && sorted.length > 0) {
    const upcomingToday = sorted.find(
      (p) => timeStringToMinutes(p.startTimeIst) > ist.minutesSinceMidnight
    );
    if (upcomingToday) {
      nextPeriod = upcomingToday;
      const diffMin =
        timeStringToMinutes(upcomingToday.startTimeIst) - ist.minutesSinceMidnight;
      secondsUntilNextOpen = Math.max(0, diffMin * 60 - ist.seconds);
    } else {
      // Next day's first period
      nextPeriod = sorted[0];
      const diffMin =
        24 * 60 - ist.minutesSinceMidnight + timeStringToMinutes(sorted[0].startTimeIst);
      secondsUntilNextOpen = Math.max(0, diffMin * 60 - ist.seconds);
    }
  }

  return {
    istTimeFormatted: ist.formatted,
    istMinutesSinceMidnight: ist.minutesSinceMidnight,
    activePeriod,
    nextPeriod,
    secondsUntilNextOpen,
    isWithinServiceHours: activePeriod !== null,
  };
}
