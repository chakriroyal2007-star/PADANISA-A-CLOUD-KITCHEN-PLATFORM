import fs from "fs";
import path from "path";
import crypto from "crypto";
import type {
  AppRole,
  CartItem,
  CashSettlement,
  Category,
  CodCollection,
  ComplianceSettings,
  Coupon,
  CustomerAddress,
  DailyBatch,
  DeliveryAssignment,
  Expense,
  Ingredient,
  Kitchen,
  MenuItem,
  NotificationItem,
  Order,
  OrderStatus,
  PlatformSettings,
  Profile,
  Review,
  Rider,
  RiderEarning,
  RiderLocationPoint,
  ServicePeriod,
  TrackingShareToken,
} from "@/types/domain";
import {
  SEED_CATEGORIES,
  SEED_KITCHEN_ID,
  SEED_MENU_ITEMS,
  SEED_SERVICE_PERIODS,
} from "@/lib/database/seed-menu-data";
import { isSupabaseConfigured } from "@/lib/database/supabase";

const DEV_DB_PATH = path.join(process.cwd(), ".padanisa-dev-data.json");

export interface DevOtpRecord {
  email: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  requestedAt: number;
}

export interface WaitlistEntry {
  id: string;
  email: string;
  locality: string;
  pinCode?: string;
  latitude?: number;
  longitude?: number;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId?: string;
  actorRole?: AppRole;
  action: string;
  entityType: string;
  entityId?: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface PadanisaDataStore {
  orderSeq: number;
  settlementSeq: number;
  assignmentSeq: number;
  profiles: Profile[];
  addresses: CustomerAddress[];
  kitchens: Kitchen[];
  servicePeriods: ServicePeriod[];
  categories: Category[];
  menuItems: MenuItem[];
  dailyBatches: DailyBatch[];
  carts: Record<string, CartItem[]>;
  favourites: Record<string, string[]>;
  orders: Order[];
  idempotency: Record<string, { userId: string; status: number; body: unknown }>;
  riders: Rider[];
  assignments: DeliveryAssignment[];
  riderLocations: RiderLocationPoint[];
  shareTokens: TrackingShareToken[];
  codCollections: CodCollection[];
  riderEarnings: RiderEarning[];
  settlements: CashSettlement[];
  ingredients: Ingredient[];
  expenses: Expense[];
  coupons: Coupon[];
  reviews: Review[];
  notifications: NotificationItem[];
  waitlist: WaitlistEntry[];
  platformSettings: PlatformSettings;
  complianceSettings: ComplianceSettings;
  auditLogs: AuditLogEntry[];
  devOtps: Record<string, DevOtpRecord>;
}

function assertStoreAllowed(): void {
  if (process.env.NODE_ENV === "production" && !isSupabaseConfigured()) {
    throw new Error(
      "CRITICAL: Local dev data store is disabled in production. Configure Supabase credentials."
    );
  }
}

function createInitialStore(): PadanisaDataStore {
  const now = new Date().toISOString();
  return {
    orderSeq: 0,
    settlementSeq: 0,
    assignmentSeq: 0,
    profiles: [
      {
        id: "user-admin-01",
        email: "founder@padanisa.in",
        fullName: "PADANISA Founder",
        mobileNumber: "9000000001",
        mobileVerified: false,
        preferredLanguage: "en",
        spicePreference: "MEDIUM",
        isOnboarded: true,
        isSuspended: false,
        roles: ["admin", "kitchen", "customer"],
        createdAt: now,
      },
      {
        id: "user-kitchen-01",
        email: "kitchen@padanisa.in",
        fullName: "Kitchen Manager (Tirupati)",
        mobileNumber: "9000000002",
        mobileVerified: false,
        preferredLanguage: "te",
        spicePreference: "MEDIUM",
        isOnboarded: true,
        isSuspended: false,
        roles: ["kitchen"],
        createdAt: now,
      },
      {
        id: "user-rider-01",
        email: "rider1@padanisa.in",
        fullName: "Karthik (Trusted Rider)",
        mobileNumber: "9000000003",
        mobileVerified: false,
        preferredLanguage: "en",
        spicePreference: "MEDIUM",
        isOnboarded: true,
        isSuspended: false,
        roles: ["rider"],
        createdAt: now,
      },
    ],
    addresses: [],
    kitchens: [
      {
        id: SEED_KITCHEN_ID,
        code: "TIRUPATI-01",
        name: "PADANISA – The Telugu Kitchen (Tirupati Flagship)",
        publicAreaLabel: "Annamayya Nagar, Tirupati",
        exactAddress:
          "21-2-287/3, Rajiv Gandhi Colony, Annamayya Nagar, Tirupati, Andhra Pradesh 517501",
        latitude: 13.6256,
        longitude: 79.4244,
        maxDeliveryRadiusKm: 3.0,
        maxRoadDistanceKm: 4.5,
        maxSimultaneousOrders: 15,
        isOpen: true,
        acceptingOrders: true,
      },
    ],
    servicePeriods: SEED_SERVICE_PERIODS,
    categories: SEED_CATEGORIES,
    menuItems: SEED_MENU_ITEMS,
    dailyBatches: [
      {
        id: "batch-biryani-01",
        kitchenId: SEED_KITCHEN_ID,
        menuItemId: "chicken-dum-biryani",
        batchCode: "BATCH-VINDU-01",
        preparedAt: now,
        availableUntil: new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
        totalPortions: 20,
        reservedPortions: 0,
        soldPortions: 0,
        wastagePortions: 0,
        status: "ACTIVE",
      },
    ],
    carts: {},
    favourites: {},
    orders: [],
    idempotency: {},
    riders: [
      {
        id: "user-rider-01",
        fullName: "Karthik (Trusted Rider)",
        email: "rider1@padanisa.in",
        mobileNumber: "9000000003",
        vehicleType: "Two-Wheeler",
        vehicleRegistration: "AP-03-XX-1234",
        licenseVerified: true,
        insuranceVerified: true,
        approvalStatus: "APPROVED",
        isOnline: true,
        currentLatitude: 13.6265,
        currentLongitude: 79.425,
        lastLocationAt: now,
      },
    ],
    assignments: [],
    riderLocations: [],
    shareTokens: [],
    codCollections: [],
    riderEarnings: [],
    settlements: [],
    ingredients: [
      {
        id: "ing-rice",
        kitchenId: SEED_KITCHEN_ID,
        name: "Sona Masoori & Basmati Rice",
        category: "Grains",
        unit: "kg",
        currentStock: 45,
        reorderThreshold: 10,
        unitCostPaise: 6500,
        supplierName: "Tirupati Wholesale Market",
        updatedAt: now,
      },
      {
        id: "ing-chicken",
        kitchenId: SEED_KITCHEN_ID,
        name: "Fresh Farm Chicken",
        category: "Protein",
        unit: "kg",
        currentStock: 12,
        reorderThreshold: 4,
        unitCostPaise: 24000,
        supplierName: "Local Poultry",
        updatedAt: now,
      },
      {
        id: "ing-oil",
        kitchenId: SEED_KITCHEN_ID,
        name: "Groundnut Cooking Oil",
        category: "Oils & Spices",
        unit: "L",
        currentStock: 15,
        reorderThreshold: 5,
        unitCostPaise: 17000,
        updatedAt: now,
      },
      {
        id: "ing-packaging",
        kitchenId: SEED_KITCHEN_ID,
        name: "Food-Grade Meal Containers",
        category: "Packaging",
        unit: "pcs",
        currentStock: 250,
        reorderThreshold: 50,
        unitCostPaise: 600,
        updatedAt: now,
      },
    ],
    expenses: [],
    coupons: [
      {
        id: "coupon-telugu10",
        code: "TELUGU10",
        description: "10% off on orders above ₹250 (Max ₹50)",
        discountType: "PERCENTAGE",
        discountValue: 10,
        minOrderPaise: 25000,
        maxDiscountPaise: 5000,
        maxRedemptionsPerUser: 3,
        isActive: true,
      },
    ],
    reviews: [],
    notifications: [],
    waitlist: [],
    platformSettings: {
      mode: (process.env.NEXT_PUBLIC_PLATFORM_MODE as PlatformSettings["mode"]) || "DEVELOPMENT",
      freeDeliveryThresholdPaise: 20000,
      standardDeliveryFeePaise: 3000,
      minOrderValuePaise: 5000,
      taxRateBps: 0,
      allowedEmailDomains: (process.env.ALLOWED_EMAIL_DOMAINS || "gmail.com")
        .split(",")
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean),
      enabledExtraPeriods: [],
    },
    complianceSettings: {
      legalBusinessName: "PADANISA – The Telugu Kitchen",
      fssaiStatus: "PENDING_REGISTRATION",
      supportEmail: "support@padanisa.in",
    },
    auditLogs: [],
    devOtps: {},
  };
}

export function readStore(): PadanisaDataStore {
  assertStoreAllowed();
  if (!fs.existsSync(DEV_DB_PATH)) {
    const initial = createInitialStore();
    fs.writeFileSync(DEV_DB_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  const raw = fs.readFileSync(DEV_DB_PATH, "utf8");
  return JSON.parse(raw) as PadanisaDataStore;
}

export function writeStore(store: PadanisaDataStore): void {
  assertStoreAllowed();
  const tmpPath = `${DEV_DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), "utf8");
  fs.renameSync(tmpPath, DEV_DB_PATH);
}

export function mutateStore<T>(fn: (store: PadanisaDataStore) => T): T {
  const store = readStore();
  const result = fn(store);
  writeStore(store);
  return result;
}

export async function getProfileById(id: string): Promise<Profile | null> {
  const store = readStore();
  return store.profiles.find((p) => p.id === id) ?? null;
}

export async function getProfileByEmail(email: string): Promise<Profile | null> {
  const store = readStore();
  const lower = email.trim().toLowerCase();
  return store.profiles.find((p) => p.email.toLowerCase() === lower) ?? null;
}

export function addNotification(
  store: PadanisaDataStore,
  params: { userId: string; targetRole?: AppRole; title: string; body: string; link?: string }
): void {
  store.notifications.unshift({
    id: crypto.randomUUID(),
    userId: params.userId,
    targetRole: params.targetRole,
    title: params.title,
    body: params.body,
    link: params.link,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
}

export function addAuditLog(
  store: PadanisaDataStore,
  params: {
    actorId?: string;
    actorRole?: AppRole;
    action: string;
    entityType: string;
    entityId?: string;
    details?: Record<string, unknown>;
  }
): void {
  store.auditLogs.unshift({
    id: crypto.randomUUID(),
    actorId: params.actorId,
    actorRole: params.actorRole,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    details: params.details ?? {},
    createdAt: new Date().toISOString(),
  });
}

export function nextOrderNumber(store: PadanisaDataStore): string {
  store.orderSeq += 1;
  const yr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
  }).format(new Date());
  return `PDN-${yr}-${String(store.orderSeq).padStart(6, "0")}`;
}

export function nextAssignmentCode(store: PadanisaDataStore): string {
  store.assignmentSeq += 1;
  return `ASG-${String(store.assignmentSeq).padStart(5, "0")}`;
}

export function nextSettlementNumber(store: PadanisaDataStore): string {
  store.settlementSeq += 1;
  return `STL-${String(store.settlementSeq).padStart(5, "0")}`;
}

export function getPublicOrderStatusLabel(status: OrderStatus): string {
  return status.replace(/_/g, " ");
}
