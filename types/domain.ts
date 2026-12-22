export type AppRole = "customer" | "kitchen" | "rider" | "admin";
export type PlatformMode = "DEVELOPMENT" | "PRE_LAUNCH" | "COMMERCIAL";
export type DietaryType = "VEG" | "EGG" | "NON_VEG";
export type ServicePeriodCode = "UDAYAM" | "VINDU" | "CHIRUTHINDI" | "RATRI_VINDU";

export type OrderStatus =
  | "PLACED"
  | "KITCHEN_ACCEPTED"
  | "PREPARING"
  | "PACKED"
  | "READY_FOR_PICKUP"
  | "HANDED_OVER"
  | "PICKED_UP"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "KITCHEN_REJECTED"
  | "CUSTOMER_CANCELLED"
  | "ADMIN_CANCELLED"
  | "DELIVERY_FAILED"
  | "RETURNED";

export type DeliveryAssignmentStatus =
  | "OFFERED"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "ARRIVED_AT_KITCHEN"
  | "PICKED_UP"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "FAILED"
  | "CANCELLED";

export type CodPaymentStatus =
  | "PENDING_COLLECTION"
  | "COLLECTED"
  | "COLLECTION_FAILED"
  | "DISPUTED"
  | "ADJUSTED";

export type SettlementStatus =
  | "UNSETTLED"
  | "PARTIALLY_SETTLED"
  | "SETTLED"
  | "DISPUTED";

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  mobileNumber?: string;
  mobileVerified: boolean;
  preferredLanguage: "en" | "te";
  spicePreference: "MILD" | "MEDIUM" | "SPICY";
  isOnboarded: boolean;
  isSuspended: boolean;
  roles: AppRole[];
  createdAt: string;
}

export interface CustomerAddress {
  id: string;
  userId: string;
  label: "Home" | "Work" | "Other";
  houseFlatNo: string;
  buildingName?: string;
  street: string;
  locality: string;
  city: string;
  state: string;
  pinCode: string;
  landmark?: string;
  deliveryInstructions?: string;
  latitude: number;
  longitude: number;
  isDefault: boolean;
  createdAt: string;
}

export interface Kitchen {
  id: string;
  code: string;
  name: string;
  publicAreaLabel: string;
  exactAddress: string;
  latitude: number;
  longitude: number;
  maxDeliveryRadiusKm: number;
  maxRoadDistanceKm: number;
  maxSimultaneousOrders: number;
  isOpen: boolean;
  acceptingOrders: boolean;
  pauseReason?: string;
}

export interface ServicePeriod {
  code: ServicePeriodCode;
  nameEn: string;
  nameTe: string;
  subtitleEn: string;
  subtitleTe: string;
  startTimeIst: string; // HH:mm
  endTimeIst: string;   // HH:mm
  isActive: boolean;
  displayOrder: number;
}

export interface Category {
  id: string;
  slug: string;
  nameEn: string;
  nameTe: string;
  isHealthyCollection: boolean;
  isPublished: boolean;
  displayOrder: number;
}

export interface CustomizationOption {
  id: string;
  labelEn: string;
  labelTe: string;
  priceDeltaPaise: number;
}

export interface CustomizationGroup {
  id: string;
  titleEn: string;
  titleTe: string;
  required: boolean;
  maxSelect: number;
  options: CustomizationOption[];
}

export interface MenuItem {
  id: string;
  kitchenId: string;
  categoryId: string;
  slug: string;
  nameEn: string;
  nameTe: string;
  descriptionEn: string;
  descriptionTe: string;
  subcategory?: string;
  imageUrl: string;
  pricePaise: number;
  packagingCostPaise: number;
  recipeCostPaise: number;
  portionSize: string;
  prepTimeMinutes: number;
  dietaryType: DietaryType;
  ingredients: string[];
  allergens: string[];
  nutritionInfo?: {
    verified: boolean;
    caloriesKcal?: number;
    proteinGrams?: number;
    carbsGrams?: number;
    fatGrams?: number;
  };
  customizationConfig: CustomizationGroup[];
  servicePeriods: ServicePeriodCode[];
  stockQuantity: number;
  isActive: boolean;
  isPublished: boolean;
  isDraftProposal: boolean;
  isSoldOut: boolean;
  isFeatured: boolean;
  isDailySpecial: boolean;
  displayOrder: number;
}

export interface DailyBatch {
  id: string;
  kitchenId: string;
  menuItemId: string;
  batchCode: string;
  preparedAt: string;
  availableUntil: string;
  totalPortions: number;
  reservedPortions: number;
  soldPortions: number;
  wastagePortions: number;
  status: "ACTIVE" | "EXHAUSTED" | "EXPIRED" | "CLOSED";
}

export interface SelectedCustomization {
  groupId: string;
  groupTitle: string;
  optionId: string;
  optionLabel: string;
  priceDeltaPaise: number;
}

export interface CartItem {
  id: string;
  menuItemId: string;
  quantity: number;
  selectedCustomizations: SelectedCustomization[];
  specialInstructions?: string;
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  batchId?: string;
  itemNameEn: string;
  itemNameTe: string;
  quantity: number;
  unitPricePaise: number;
  customizationPricePaise: number;
  lineTotalPaise: number;
  selectedCustomizations: SelectedCustomization[];
  specialInstructions?: string;
}

export interface OrderStatusHistoryEntry {
  id: string;
  orderId: string;
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  actorId: string;
  actorRole: AppRole;
  reason?: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  kitchenId: string;
  customerId: string;
  customerName: string;
  customerMobile?: string;
  deliveryAddressSnapshot: CustomerAddress;
  servicePeriod: ServicePeriodCode;
  status: OrderStatus;
  codStatus: CodPaymentStatus;
  subtotalPaise: number;
  discountPaise: number;
  packagingPaise: number;
  deliveryFeePaise: number;
  taxPaise: number;
  totalPayablePaise: number;
  appliedCouponCode?: string;
  specialInstructions?: string;
  estimatedPrepMinutes: number;
  confirmationCode?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  items: OrderItem[];
  statusHistory: OrderStatusHistoryEntry[];
  placedAt: string;
  acceptedAt?: string;
  preparedAt?: string;
  packedAt?: string;
  handedOverAt?: string;
  deliveredAt?: string;
  cancelledAt?: string;
}

export interface Rider {
  id: string;
  fullName: string;
  email: string;
  mobileNumber?: string;
  vehicleType: string;
  vehicleRegistration?: string;
  licenseVerified: boolean;
  insuranceVerified: boolean;
  emergencyContact?: string;
  approvalStatus: "PENDING" | "APPROVED" | "SUSPENDED";
  isOnline: boolean;
  currentLatitude?: number;
  currentLongitude?: number;
  lastLocationAt?: string;
}

export interface DeliveryAssignment {
  id: string;
  assignmentCode: string;
  orderId: string;
  riderId: string;
  riderName: string;
  riderMobile?: string;
  status: DeliveryAssignmentStatus;
  distanceKm?: number;
  riderEarningPaise: number;
  offerExpiresAt?: string;
  acceptedAt?: string;
  arrivedAtKitchenAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  failureReason?: string;
  createdAt: string;
}

export interface RiderLocationPoint {
  assignmentId: string;
  riderId: string;
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  heading?: number;
  speedMps?: number;
  recordedAt: string;
}

export interface TrackingShareToken {
  id: string;
  orderId: string;
  token: string;
  createdBy: string;
  expiresAt: string;
  revokedAt?: string;
  createdAt: string;
}

export interface CodCollection {
  id: string;
  orderId: string;
  orderNumber: string;
  riderId: string;
  expectedAmountPaise: number;
  collectedAmountPaise: number;
  discrepancyPaise: number;
  status: CodPaymentStatus;
  settlementStatus: SettlementStatus;
  notes?: string;
  collectedAt: string;
}

export interface RiderEarning {
  id: string;
  riderId: string;
  orderId: string;
  assignmentId: string;
  baseEarningPaise: number;
  distanceBonusPaise: number;
  incentivePaise: number;
  totalEarningPaise: number;
  settlementStatus: SettlementStatus;
  createdAt: string;
}

export interface CashSettlement {
  id: string;
  settlementNumber: string;
  riderId: string;
  riderName: string;
  grossCashCollectedPaise: number;
  riderEarningsDeductedPaise: number;
  netCashRemittedPaise: number;
  settlementModel: "GROSS_REMITTANCE" | "NET_SETTLEMENT";
  settledBy: string;
  orderIds: string[];
  notes?: string;
  settledAt: string;
}

export interface Ingredient {
  id: string;
  kitchenId: string;
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  reorderThreshold: number;
  unitCostPaise: number;
  supplierName?: string;
  expiryDate?: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  kitchenId: string;
  category: string;
  description: string;
  amountPaise: number;
  expenseDate: string;
  recordedBy: string;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: "PERCENTAGE" | "FIXED" | "FREE_DELIVERY";
  discountValue: number;
  minOrderPaise: number;
  maxDiscountPaise?: number;
  maxRedemptionsPerUser: number;
  isActive: boolean;
}

export interface Review {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  foodRating: number;
  deliveryRating: number;
  comment?: string;
  isVerifiedOrder: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  targetRole?: AppRole;
  title: string;
  body: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface PlatformSettings {
  mode: PlatformMode;
  freeDeliveryThresholdPaise: number;
  standardDeliveryFeePaise: number;
  minOrderValuePaise: number;
  taxRateBps: number;
  allowedEmailDomains: string[];
  enabledExtraPeriods: ServicePeriodCode[];
}

export interface ComplianceSettings {
  legalBusinessName: string;
  fssaiStatus: "PENDING_REGISTRATION" | "REGISTERED" | "EXEMPT_CHECK_PENDING";
  fssaiLicenseNumber?: string;
  supportEmail: string;
  supportPhone?: string;
  grievanceOfficer?: string;
}
