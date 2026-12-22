"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Clock,
  Heart,
  Home,
  MapPin,
  Menu as MenuIcon,
  Minus,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  Star,
  Tag,
  Truck,
  User,
  X,
  CheckCircle2,
  Printer,
} from "lucide-react";
import { PadanisaHeader } from "@/components/brand/PadanisaHeader";
import { useAppPrefs } from "@/components/providers/AppProviders";
import { formatPaise } from "@/lib/utils/cn";
import { LeafletMap } from "@/components/maps/LeafletMap";
import type {
  Category,
  CustomerAddress,
  MenuItem,
  Order,
  Profile,
  Review,
  SelectedCustomization,
  ServicePeriod,
} from "@/types/domain";

type EnrichedMenuItem = MenuItem & {
  availableInCurrentPeriod: boolean;
  isOrderableNow: boolean;
  freshBatch: {
    id: string;
    batchCode: string;
    remainingPortions: number;
    availableUntil: string;
  } | null;
};

interface CartPayload {
  items: {
    id: string;
    menuItemId: string;
    quantity: number;
    selectedCustomizations: SelectedCustomization[];
    specialInstructions?: string;
    menuItem: {
      id: string;
      nameEn: string;
      nameTe: string;
      pricePaise: number;
      dietaryType: string;
      imageUrl: string;
    };
    lineTotalPaise: number;
  }[];
  pricing: {
    subtotalPaise: number;
    discountPaise: number;
    packagingPaise: number;
    deliveryFeePaise: number;
    taxPaise: number;
    totalPayablePaise: number;
    isFreeDeliveryUnlocked: boolean;
    amountNeededForFreeDeliveryPaise: number;
    freeDeliveryMessage: string;
  };
  appliedCoupon: string | null;
}

export default function CustomerPortalPage() {
  const { lang, t } = useAppPrefs();
  const [tab, setTab] = useState<"home" | "menu" | "orders" | "favourites" | "profile">("home");

  const [profile, setProfile] = useState<Profile | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<EnrichedMenuItem[]>([]);
  const [clock, setClock] = useState<{
    istTimeFormatted: string;
    activePeriod: ServicePeriod | null;
    nextPeriod: ServicePeriod | null;
    secondsUntilNextOpen: number | null;
  } | null>(null);
  const [kitchenInfo, setKitchenInfo] = useState<{
    name: string;
    publicAreaLabel: string;
    isOpen: boolean;
    acceptingOrders: boolean;
    pauseReason?: string;
  } | null>(null);
  const [platformMode, setPlatformMode] = useState<string>("DEVELOPMENT");
  const [reviews, setReviews] = useState<Review[]>([]);

  const [cart, setCart] = useState<CartPayload | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [checkoutNotes, setCheckoutNotes] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [favourites, setFavourites] = useState<string[]>([]);
  const [trackingOrder, setTrackingOrder] = useState<Order | null>(null);
  const [trackingData, setTrackingData] = useState<{
    kitchenMarker: { label: string; latitude: number; longitude: number };
    customerMarker: { label: string; latitude: number; longitude: number };
    rider: {
      name: string;
      mobile?: string;
      trackingState: string;
      latestLocation: { latitude: number; longitude: number; recordedAt: string } | null;
    } | null;
  } | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [dietFilter, setDietFilter] = useState<"ALL" | "VEG" | "EGG" | "NON_VEG">("ALL");
  const [onlyAvailableNow, setOnlyAvailableNow] = useState(false);
  const [onlyHealthy, setOnlyHealthy] = useState(false);

  // Dish customization modal
  const [customizingItem, setCustomizingItem] = useState<EnrichedMenuItem | null>(null);
  const [selectedCustoms, setSelectedCustoms] = useState<SelectedCustomization[]>([]);
  const [dishNotes, setDishNotes] = useState("");

  // Review modal
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [foodRating, setFoodRating] = useState(5);
  const [deliveryRating, setDeliveryRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  const loadAll = useCallback(async () => {
    const [menuRes, profRes, cartRes, ordRes, favRes] = await Promise.all([
      fetch("/api/menu"),
      fetch("/api/profile"),
      fetch(`/api/cart${couponInput ? `?coupon=${encodeURIComponent(couponInput)}` : ""}`),
      fetch("/api/orders"),
      fetch("/api/favourites"),
    ]);

    if (menuRes.ok) {
      const m = await menuRes.json();
      setCategories(m.categories);
      setItems(m.items);
      setClock(m.clock);
      setKitchenInfo(m.kitchen);
      setPlatformMode(m.platformSettings.mode);
      setReviews(m.reviews || []);
    }
    if (profRes.ok) {
      const p = await profRes.json();
      setProfile(p.profile);
      setAddresses(p.addresses || []);
      if (p.addresses?.length && !selectedAddressId) {
        const def = p.addresses.find((a: CustomerAddress) => a.isDefault) || p.addresses[0];
        setSelectedAddressId(def.id);
      }
    }
    if (cartRes.ok) setCart(await cartRes.json());
    if (ordRes.ok) {
      const o = await ordRes.json();
      setOrders(o.orders || []);
    }
    if (favRes.ok) {
      const f = await favRes.json();
      setFavourites(f.favourites || []);
    }
  }, [couponInput, selectedAddressId]);

  useEffect(() => {
    loadAll();
    const timer = setInterval(loadAll, 15000);
    return () => clearInterval(timer);
  }, [loadAll]);

  useEffect(() => {
    if (!trackingOrder) return;
    const fetchTrack = async () => {
      const res = await fetch(`/api/orders/${trackingOrder.id}/tracking`);
      if (res.ok) setTrackingData(await res.json());
    };
    fetchTrack();
    const tmr = setInterval(fetchTrack, 5000);
    return () => clearInterval(tmr);
  }, [trackingOrder]);

  const filteredItems = useMemo(() => {
    const healthyCatIds = new Set(
      categories.filter((c) => c.isHealthyCollection).map((c) => c.id)
    );
    return items.filter((item) => {
      if (selectedCategory !== "ALL" && item.categoryId !== selectedCategory) return false;
      if (onlyHealthy && !healthyCatIds.has(item.categoryId)) return false;
      if (dietFilter !== "ALL" && item.dietaryType !== dietFilter) return false;
      if (onlyAvailableNow && !item.isOrderableNow) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !item.nameEn.toLowerCase().includes(q) &&
          !item.nameTe.includes(q) &&
          !item.descriptionEn.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [items, categories, selectedCategory, onlyHealthy, dietFilter, onlyAvailableNow, searchQuery]);

  const updateCartQty = async (
    menuItemId: string,
    quantity: number,
    selectedCustomizations: SelectedCustomization[] = [],
    specialInstructions?: string
  ) => {
    const res = await fetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        menuItemId,
        quantity,
        selectedCustomizations,
        specialInstructions,
        couponCode: couponInput || undefined,
      }),
    });
    if (res.ok) {
      setCart(await res.json());
    }
  };

  const toggleFav = async (menuItemId: string) => {
    const res = await fetch("/api/favourites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ menuItemId }),
    });
    if (res.ok) {
      const d = await res.json();
      setFavourites(d.favourites);
    }
  };

  const handleCheckout = async () => {
    if (!selectedAddressId) {
      setOrderError("Please add a delivery address first.");
      return;
    }
    setOrderError(null);
    setPlacingOrder(true);
    try {
      const idempotencyKey = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressId: selectedAddressId,
          couponCode: couponInput || undefined,
          specialInstructions: checkoutNotes || undefined,
          idempotencyKey,
          bypassMealClockInDev: platformMode === "DEVELOPMENT",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOrderError(data.error || "Could not place order.");
      } else {
        setCartOpen(false);
        setTab("orders");
        setTrackingOrder(data.order);
        await loadAll();
      }
    } catch {
      setOrderError("Network error while placing order.");
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleGenerateShare = async (orderId: string) => {
    const res = await fetch(`/api/orders/${orderId}/share`, { method: "POST" });
    if (res.ok) {
      const d = await res.json();
      setShareUrl(`${window.location.origin}/track/${orderId}?token=${d.shareToken.token}`);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewOrder) return;
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: reviewOrder.id,
        foodRating,
        deliveryRating,
        comment: reviewComment,
      }),
    });
    if (res.ok) {
      setReviewOrder(null);
      setReviewComment("");
      await loadAll();
    }
  };

  const currentAddress = addresses.find((a) => a.id === selectedAddressId);

  return (
    <div className="min-h-screen flex flex-col bg-background pb-20 sm:pb-8">
      <PadanisaHeader
        portalLabel={
          currentAddress
            ? `${currentAddress.label}: ${currentAddress.locality}`
            : "Customer Portal"
        }
        userName={profile?.fullName || profile?.email}
        showLogout
      />

      {/* Smart Meal Clock & Status Bar */}
      <div className="border-b border-border bg-[#173D32] text-[#FFF1D8]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
          <div className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 text-[#D4AF68]" />
            <span>{clock?.istTimeFormatted || "IST"}</span>
            <span className="text-[#D4AF68]">•</span>
            <span className="font-semibold">
              {clock?.activePeriod
                ? lang === "te"
                  ? clock.activePeriod.nameTe
                  : clock.activePeriod.nameEn
                : clock?.nextPeriod
                ? `Closed • Opens ${clock.nextPeriod.startTimeIst} IST`
                : "Kitchen Schedule"}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {platformMode === "PRE_LAUNCH" && (
              <span className="rounded-full bg-[#701F30] px-2.5 py-0.5 text-[11px] font-semibold">
                PRE-LAUNCH PREVIEW (Ordering Disabled)
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[#D4AF68]">
              <MapPin className="h-3.5 w-3.5" />
              {kitchenInfo?.publicAreaLabel || "Annamayya Nagar, Tirupati"}
            </span>
          </div>
        </div>
      </div>

      {/* Desktop Top Nav */}
      <nav className="hidden sm:block border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5">
          <div className="flex gap-2">
            {(
              [
                ["home", t.nav.home],
                ["menu", t.nav.menu],
                ["orders", t.nav.orders],
                ["favourites", t.nav.favourites],
                ["profile", t.nav.profile],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  tab === key
                    ? "bg-[#102D23] text-[#D4AF68]"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-2 rounded-full bg-[#102D23] px-4 py-1.5 text-xs font-semibold text-[#FFF1D8] hover:bg-[#173D32]"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#D4AF68]" />
            <span>Cart ({cart?.items.reduce((a, b) => a + b.quantity, 0) ?? 0})</span>
            {cart && cart.pricing.subtotalPaise > 0 && (
              <span className="text-[#D4AF68]">
                {formatPaise(cart.pricing.totalPayablePaise)}
              </span>
            )}
          </button>
        </div>
      </nav>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        {(tab === "home" || tab === "menu" || tab === "favourites") && (
          <div className="space-y-6">
            {tab === "home" && (
              <section className="relative overflow-hidden rounded-2xl bg-[#102D23] p-6 sm:p-8 text-[#FFF1D8] shadow-md">
                <div className="relative z-10 max-w-2xl">
                  <p className="text-xs uppercase tracking-widest text-[#D4AF68]">
                    {profile?.fullName
                      ? `Namaskaram, ${profile.fullName}`
                      : "Namaskaram!"}
                  </p>
                  <h1 className="mt-1 font-editorial text-2xl sm:text-4xl font-bold">
                    {lang === "te" ? t.brand.teluguTagline : t.brand.englishTagline}
                  </h1>
                  <p className="mt-2 text-xs sm:text-sm text-[#FFF1D8]/80">
                    Freshly prepared in our Tirupati kitchen • Free Delivery on food orders above ₹200 • Cash on Delivery.
                  </p>
                </div>
              </section>
            )}

            {/* Search & Filters */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.common.search}
                  className="w-full rounded-xl border border-border bg-card py-2 pl-9 pr-4 text-sm focus:border-[#D4AF68] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(["ALL", "VEG", "EGG", "NON_VEG"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDietFilter(d)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                      dietFilter === d
                        ? "border-[#D4AF68] bg-[#102D23] text-[#D4AF68]"
                        : "border-border bg-card text-muted-foreground"
                    }`}
                  >
                    {d === "ALL" ? "All" : d.replace("_", "-")}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setOnlyHealthy((v) => !v)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    onlyHealthy
                      ? "border-[#D4AF68] bg-[#102D23] text-[#D4AF68]"
                      : "border-border bg-card text-muted-foreground"
                  }`}
                >
                  Healthy Bowls & Salads
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyAvailableNow((v) => !v)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    onlyAvailableNow
                      ? "border-emerald-600 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300"
                      : "border-border bg-card text-muted-foreground"
                  }`}
                >
                  Available Now
                </button>
              </div>
            </div>

            {/* Categories */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory("ALL")}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold ${
                  selectedCategory === "ALL"
                    ? "bg-[#D4AF68] text-[#102D23]"
                    : "bg-card border border-border text-muted-foreground"
                }`}
              >
                All Dishes
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold ${
                    selectedCategory === cat.id
                      ? "bg-[#D4AF68] text-[#102D23]"
                      : "bg-card border border-border text-muted-foreground"
                  }`}
                >
                  {lang === "te" ? cat.nameTe : cat.nameEn}
                </button>
              ))}
            </div>

            {/* Menu Grid */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(tab === "favourites"
                ? filteredItems.filter((i) => favourites.includes(i.id))
                : filteredItems
              ).map((item) => {
                const inCart = cart?.items.find((c) => c.menuItemId === item.id);
                const isFav = favourites.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-sm transition hover:border-[#D4AF68]/60"
                  >
                    <div>
                      <div className="relative mb-3 h-40 w-full overflow-hidden rounded-xl bg-muted">
                        <Image
                          src={item.imageUrl || "/branding/padanisa-hero-logo.jpg"}
                          alt={item.nameEn}
                          fill
                          className="object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => toggleFav(item.id)}
                          aria-label="Toggle Favourite"
                          className="absolute right-2 top-2 rounded-full bg-black/50 p-1.5 text-white hover:bg-black/70"
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              isFav ? "fill-red-500 text-red-500" : ""
                            }`}
                          />
                        </button>
                        {item.freshBatch && (
                          <span className="absolute left-2 top-2 rounded-full bg-[#102D23]/90 px-2.5 py-0.5 text-[10px] font-bold text-[#D4AF68]">
                            FRESH BATCH • {item.freshBatch.remainingPortions} left
                          </span>
                        )}
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              item.dietaryType === "VEG"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : item.dietaryType === "EGG"
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-red-500/15 text-red-700 dark:text-red-300"
                            }`}
                          >
                            {item.dietaryType}
                          </span>
                          <h3 className="mt-1 font-editorial text-base font-bold text-card-foreground">
                            {lang === "te" ? item.nameTe : item.nameEn}
                          </h3>
                          <p className="text-[11px] font-telugu text-muted-foreground">
                            {lang === "te" ? item.nameEn : item.nameTe}
                          </p>
                        </div>
                        <span className="font-bold text-sm text-foreground">
                          {formatPaise(item.pricePaise)}
                        </span>
                      </div>

                      <p className="mt-2 text-xs text-muted-foreground line-clamp-2">
                        {lang === "te" ? item.descriptionTe : item.descriptionEn}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between pt-2 border-t border-border">
                      <span className="text-[11px] text-muted-foreground">
                        {item.isSoldOut
                          ? t.common.soldOut
                          : `~${item.prepTimeMinutes} min`}
                      </span>

                      {item.isSoldOut ? (
                        <span className="rounded-lg bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                          Sold Out
                        </span>
                      ) : inCart ? (
                        <div className="flex items-center gap-2 rounded-lg bg-[#102D23] px-2 py-1 text-[#FFF1D8]">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                item.id,
                                inCart.quantity - 1,
                                inCart.selectedCustomizations
                              )
                            }
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="text-xs font-bold">{inCart.quantity}</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(
                                item.id,
                                inCart.quantity + 1,
                                inCart.selectedCustomizations
                              )
                            }
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (item.customizationConfig.length > 0) {
                              setCustomizingItem(item);
                              setSelectedCustoms([]);
                              setDishNotes("");
                            } else {
                              updateCartQty(item.id, 1);
                            }
                          }}
                          className="rounded-lg bg-[#102D23] px-4 py-1.5 text-xs font-semibold text-[#D4AF68] transition hover:bg-[#173D32]"
                        >
                          + {t.common.add}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Verified Reviews */}
            {reviews.length > 0 && (
              <section className="pt-6">
                <h2 className="font-editorial text-xl font-bold mb-3">
                  Verified Customer Reviews
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {reviews.slice(0, 6).map((rev) => (
                    <div key={rev.id} className="rounded-xl border border-border bg-card p-4 text-xs">
                      <div className="flex items-center justify-between font-semibold">
                        <span>{rev.customerName}</span>
                        <span className="inline-flex items-center gap-1 text-[#D4AF68]">
                          <Star className="h-3.5 w-3.5 fill-[#D4AF68]" />
                          {rev.foodRating}/5
                        </span>
                      </div>
                      {rev.comment && <p className="mt-2 text-muted-foreground">{rev.comment}</p>}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {tab === "orders" && (
          <div className="space-y-6">
            <h2 className="font-editorial text-2xl font-bold">My Orders & Live Tracking</h2>
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                You have not placed any orders yet. Explore the PADANISA menu!
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl border border-border bg-card p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                      <div>
                        <span className="font-editorial text-lg font-bold text-foreground">
                          {ord.orderNumber}
                        </span>
                        <p className="text-xs text-muted-foreground">
                          {new Date(ord.placedAt).toLocaleString()} •{" "}
                          {formatPaise(ord.totalPayablePaise)} (COD)
                        </p>
                      </div>
                      <span className="rounded-full bg-[#102D23] px-3 py-1 text-xs font-semibold text-[#D4AF68]">
                        {ord.status.replace(/_/g, " ")}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1 text-xs">
                      {ord.items.map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span>
                            {it.quantity}× {it.itemNameEn}
                          </span>
                          <span>{formatPaise(it.lineTotalPaise)}</span>
                        </div>
                      ))}
                    </div>

                    {ord.confirmationCode && ord.status !== "DELIVERED" && (
                      <div className="mt-3 rounded-xl bg-[#D4AF68]/15 p-3 text-xs font-semibold text-[#102D23] dark:text-[#D4AF68]">
                        Delivery Confirmation Code:{" "}
                        <span className="font-mono text-base tracking-widest">
                          {ord.confirmationCode}
                        </span>{" "}
                        (Share with rider only after receiving food & paying cash)
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setTrackingOrder(ord)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#102D23] px-3 py-1.5 text-xs font-semibold text-[#FFF1D8]"
                      >
                        <Truck className="h-3.5 w-3.5 text-[#D4AF68]" />
                        Live Track
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGenerateShare(ord.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        PADANISA Live Share
                      </button>
                      <button
                        type="button"
                        onClick={() => setReceiptOrder(ord)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Receipt
                      </button>
                      {ord.status === "DELIVERED" && (
                        <button
                          type="button"
                          onClick={() => setReviewOrder(ord)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF68] px-3 py-1.5 text-xs font-semibold text-[#102D23]"
                        >
                          <Star className="h-3.5 w-3.5" />
                          Leave Verified Review
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {shareUrl && (
              <div className="rounded-xl border border-[#D4AF68] bg-card p-4 text-xs">
                <p className="font-semibold">PADANISA Live Share Link (Expires in 4 hours):</p>
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block break-all text-[#9B7A3B] underline"
                >
                  {shareUrl}
                </a>
              </div>
            )}

            {trackingOrder && trackingData && (
              <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-editorial text-lg font-bold">
                    Live Tracking: {trackingOrder.orderNumber}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTrackingOrder(null)}
                    className="text-xs text-muted-foreground hover:underline"
                  >
                    Close
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">
                  {trackingData.rider
                    ? `Rider: ${trackingData.rider.name} • GPS State: ${trackingData.rider.trackingState}`
                    : "Awaiting rider assignment..."}
                </p>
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
                            label: trackingData.rider.name,
                            type: "rider" as const,
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
            )}
          </div>
        )}

        {tab === "profile" && (
          <div className="max-w-2xl space-y-4 rounded-2xl border border-border bg-card p-6">
            <h2 className="font-editorial text-2xl font-bold">Account & Addresses</h2>
            <div className="text-sm space-y-1">
              <p>
                <span className="font-semibold">Name:</span> {profile?.fullName || "Not set"}
              </p>
              <p>
                <span className="font-semibold">Email:</span> {profile?.email} (Verified)
              </p>
              <p>
                <span className="font-semibold">Mobile:</span>{" "}
                {profile?.mobileNumber || "Not set"}{" "}
                <span className="text-xs text-muted-foreground">
                  ({profile?.mobileVerified ? "Verified" : "Unverified"})
                </span>
              </p>
            </div>
            <div className="pt-3 border-t border-border">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-sm">Saved Addresses</h3>
                <Link
                  href="/customer/onboarding"
                  className="text-xs font-semibold text-[#9B7A3B] underline"
                >
                  + Add New Address
                </Link>
              </div>
              {addresses.map((a) => (
                <div
                  key={a.id}
                  onClick={() => setSelectedAddressId(a.id)}
                  className={`cursor-pointer rounded-xl border p-3 text-xs mb-2 ${
                    selectedAddressId === a.id
                      ? "border-[#D4AF68] bg-[#D4AF68]/10"
                      : "border-border"
                  }`}
                >
                  <span className="font-bold">{a.label}</span> — {a.houseFlatNo}, {a.street},{" "}
                  {a.locality}, {a.city} ({a.pinCode})
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border bg-card py-2 sm:hidden">
        {(
          [
            ["home", Home, t.nav.home],
            ["menu", MenuIcon, t.nav.menu],
            ["orders", Truck, t.nav.orders],
            ["favourites", Heart, t.nav.favourites],
            ["profile", User, t.nav.profile],
          ] as const
        ).map(([key, Icon, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold ${
              tab === key ? "text-[#102D23] dark:text-[#D4AF68]" : "text-muted-foreground"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-[#701F30] dark:text-[#D4AF68]"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>Cart ({cart?.items.reduce((a, b) => a + b.quantity, 0) ?? 0})</span>
        </button>
      </nav>

      {/* Dish Customization Modal */}
      {customizingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-editorial text-xl font-bold">{customizingItem.nameEn}</h3>
                <p className="text-xs text-muted-foreground">{customizingItem.portionSize}</p>
              </div>
              <button type="button" onClick={() => setCustomizingItem(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            {customizingItem.customizationConfig.map((grp) => (
              <div key={grp.id} className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {grp.titleEn}
                </p>
                {grp.options.map((opt) => {
                  const active = selectedCustoms.some(
                    (c) => c.groupId === grp.id && c.optionId === opt.id
                  );
                  return (
                    <label
                      key={opt.id}
                      className="flex items-center justify-between rounded-xl border border-border p-2.5 text-xs cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => {
                            if (active) {
                              setSelectedCustoms((prev) =>
                                prev.filter(
                                  (c) => !(c.groupId === grp.id && c.optionId === opt.id)
                                )
                              );
                            } else {
                              const next =
                                grp.maxSelect === 1
                                  ? selectedCustoms.filter((c) => c.groupId !== grp.id)
                                  : [...selectedCustoms];
                              next.push({
                                groupId: grp.id,
                                groupTitle: grp.titleEn,
                                optionId: opt.id,
                                optionLabel: opt.labelEn,
                                priceDeltaPaise: opt.priceDeltaPaise,
                              });
                              setSelectedCustoms(next);
                            }
                          }}
                        />
                        {opt.labelEn}
                      </span>
                      <span>
                        {opt.priceDeltaPaise > 0
                          ? `+${formatPaise(opt.priceDeltaPaise)}`
                          : "Included"}
                      </span>
                    </label>
                  );
                })}
              </div>
            ))}

            <input
              value={dishNotes}
              onChange={(e) => setDishNotes(e.target.value)}
              placeholder="Special cooking instructions (optional)"
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
            />

            <button
              type="button"
              onClick={async () => {
                await updateCartQty(customizingItem.id, 1, selectedCustoms, dishNotes);
                setCustomizingItem(null);
              }}
              className="w-full rounded-xl bg-[#102D23] py-3 text-sm font-semibold text-[#D4AF68]"
            >
              Add to Cart
            </button>
          </div>
        </div>
      )}

      {/* Cart & COD Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
          <div className="flex h-full w-full max-w-md flex-col justify-between bg-card p-6 shadow-2xl overflow-y-auto">
            <div>
              <div className="flex items-center justify-between border-b border-border pb-4">
                <h2 className="font-editorial text-2xl font-bold">Your Cart</h2>
                <button type="button" onClick={() => setCartOpen(false)}>
                  <X className="h-5 w-5" />
                </button>
              </div>

              {cart && cart.items.length > 0 && (
                <div className="mt-4 rounded-xl border border-[#D4AF68]/50 bg-[#D4AF68]/10 p-3 text-xs font-semibold text-[#102D23] dark:text-[#D4AF68]">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{cart.pricing.freeDeliveryMessage}</span>
                  </div>
                </div>
              )}

              <div className="mt-4 space-y-3">
                {!cart || cart.items.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    Your cart is empty.
                  </p>
                ) : (
                  cart.items.map((ci) => (
                    <div
                      key={ci.id}
                      className="flex items-center justify-between rounded-xl border border-border p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold">{ci.menuItem.nameEn}</p>
                        {ci.selectedCustomizations.length > 0 && (
                          <p className="text-[11px] text-muted-foreground">
                            {ci.selectedCustomizations.map((c) => c.optionLabel).join(", ")}
                          </p>
                        )}
                        <p className="mt-1 font-bold">{formatPaise(ci.lineTotalPaise)}</p>
                      </div>
                      <div className="flex items-center gap-2 rounded-lg bg-[#102D23] px-2 py-1 text-[#FFF1D8]">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(
                              ci.menuItemId,
                              ci.quantity - 1,
                              ci.selectedCustomizations
                            )
                          }
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span>{ci.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(
                              ci.menuItemId,
                              ci.quantity + 1,
                              ci.selectedCustomizations
                            )
                          }
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {cart && cart.items.length > 0 && (
              <div className="mt-6 space-y-4 border-t border-border pt-4">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <input
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Coupon code (e.g. TELUGU10)"
                      className="w-full rounded-xl border border-border bg-background py-2 pl-8 pr-3 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={loadAll}
                    className="rounded-xl border border-border px-3 py-2 text-xs font-semibold"
                  >
                    Apply
                  </button>
                </div>

                <input
                  value={checkoutNotes}
                  onChange={(e) => setCheckoutNotes(e.target.value)}
                  placeholder="Order instructions..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span>Food Subtotal</span>
                    <span>{formatPaise(cart.pricing.subtotalPaise)}</span>
                  </div>
                  {cart.pricing.discountPaise > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Discount</span>
                      <span>-{formatPaise(cart.pricing.discountPaise)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Packaging</span>
                    <span>{formatPaise(cart.pricing.packagingPaise)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery Fee</span>
                    <span>
                      {cart.pricing.deliveryFeePaise === 0
                        ? "FREE"
                        : formatPaise(cart.pricing.deliveryFeePaise)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2 text-sm font-bold">
                    <span>Total Payable (Cash on Delivery)</span>
                    <span>{formatPaise(cart.pricing.totalPayablePaise)}</span>
                  </div>
                </div>

                {orderError && (
                  <p className="rounded-lg bg-[#701F30]/10 p-2 text-xs text-[#701F30] dark:text-red-300">
                    {orderError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={placingOrder}
                  onClick={handleCheckout}
                  className="w-full rounded-xl bg-[#102D23] py-3.5 text-sm font-semibold text-[#D4AF68] transition hover:bg-[#173D32] disabled:opacity-50"
                >
                  {placingOrder ? "Placing Order..." : "Confirm Cash on Delivery Order"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl text-xs space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-editorial text-lg font-bold">PADANISA – Order Receipt</h3>
                <p className="text-muted-foreground">{receiptOrder.orderNumber}</p>
              </div>
              <button type="button" onClick={() => setReceiptOrder(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <p>
              <strong>Customer:</strong> {receiptOrder.customerName}
            </p>
            <p>
              <strong>Address:</strong> {receiptOrder.deliveryAddressSnapshot.houseFlatNo},{" "}
              {receiptOrder.deliveryAddressSnapshot.locality}
            </p>
            <div className="border-t border-b border-border py-2 space-y-1">
              {receiptOrder.items.map((it) => (
                <div key={it.id} className="flex justify-between">
                  <span>
                    {it.quantity}× {it.itemNameEn}
                  </span>
                  <span>{formatPaise(it.lineTotalPaise)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between font-bold text-sm">
              <span>Total ({receiptOrder.codStatus.replace(/_/g, " ")})</span>
              <span>{formatPaise(receiptOrder.totalPayablePaise)}</span>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full rounded-xl bg-[#102D23] py-2.5 text-xs font-semibold text-[#D4AF68]"
            >
              Print Receipt
            </button>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSubmitReview}
            className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-bold">
                Review {reviewOrder.orderNumber}
              </h3>
              <button type="button" onClick={() => setReviewOrder(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold">Food Rating (1-5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={foodRating}
                onChange={(e) => setFoodRating(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Delivery Rating (1-5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={deliveryRating}
                onChange={(e) => setDeliveryRating(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <textarea
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share your honest feedback..."
              className="w-full rounded-xl border border-border bg-background p-3 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#102D23] py-2.5 text-sm font-semibold text-[#D4AF68]"
            >
              Submit Verified Review
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
