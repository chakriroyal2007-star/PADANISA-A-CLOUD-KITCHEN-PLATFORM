"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Heart,
  Home,
  MapPin,
  Menu as MenuIcon,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Truck,
  User,
  X,
} from "lucide-react";
import { PadanisaHeader } from "@/components/brand/PadanisaHeader";
import { useAppPrefs } from "@/components/providers/AppProviders";
import { formatPaise } from "@/lib/utils/cn";
import { MealClockBanner } from "@/components/customer/MealClockBanner";
import { FoodCard, type EnrichedMenuItem } from "@/components/customer/FoodCard";
import { DishDetailModal } from "@/components/customer/DishDetailModal";
import { OrderCelebrationModal } from "@/components/customer/OrderCelebrationModal";
import { OrderTrackingView } from "@/components/customer/OrderTrackingView";
import { MenuSkeletonGrid } from "@/components/ui/PadanisaBadges";
import type {
  Category,
  CustomerAddress,
  Order,
  Profile,
  Review,
  SelectedCustomization,
  ServicePeriod,
  ServicePeriodCode,
} from "@/types/domain";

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

const HERO_BY_PERIOD: Record<
  ServicePeriodCode,
  { headline: string; sub: string; image: string }
> = {
  UDAYAM: {
    headline: "Wake Up to Telugu Flavours.",
    sub: "Golden crispy dosa, soft ghee podi idli, fresh chutney & hot sambar.",
    image: "/food/dosa.jpg",
  },
  VINDU: {
    headline: "A Feast That Feels Like Home.",
    sub: "Traditional Telugu Bhojanam, aromatic Dum Biryani & homestyle curries.",
    image: "/food/bhojanam.jpg",
  },
  CHIRUTHINDI: {
    headline: "Little Bites. Big Happiness.",
    sub: "Hot crispy mirchi bajji, Mysore bonda, fresh fruit juices & shakes.",
    image: "/food/snacks-bajji.jpg",
  },
  RATRI_VINDU: {
    headline: "End Your Day on a Delicious Note.",
    sub: "Flaky parotta with kurma, comforting tiffins & warm evening favourites.",
    image: "/food/chicken-biryani.jpg",
  },
};

function getIstGreeting(name?: string): string {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hour12: false,
  }).format(new Date());
  const h = Number(hourStr);
  const who = name ? `, ${name.split(" ")[0]}` : "";
  if (h >= 5 && h < 12) return `Good morning${who}!`;
  if (h >= 12 && h < 17) return `Ready for a delicious lunch${who}?`;
  if (h >= 17 && h < 20) return `Evening cravings${who}?`;
  return `Let's end the day deliciously${who}.`;
}

export default function CustomerPortalPage() {
  const { lang, t } = useAppPrefs();
  const [tab, setTab] = useState<"home" | "menu" | "orders" | "favourites" | "profile">("home");
  const [loadingMenu, setLoadingMenu] = useState(true);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<EnrichedMenuItem[]>([]);
  const [servicePeriods, setServicePeriods] = useState<ServicePeriod[]>([]);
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
  const [basketToast, setBasketToast] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [checkoutNotes, setCheckoutNotes] = useState("");
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [celebrationOrder, setCelebrationOrder] = useState<Order | null>(null);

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

  // Dish detail modal
  const [detailItem, setDetailItem] = useState<EnrichedMenuItem | null>(null);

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
      setServicePeriods(m.servicePeriods || []);
      setKitchenInfo(m.kitchen);
      setPlatformMode(m.platformSettings.mode);
      setReviews(m.reviews || []);
      setLoadingMenu(false);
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

  const showToast = (msg: string) => {
    setBasketToast(msg);
    setTimeout(() => setBasketToast(null), 2200);
  };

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
      if (quantity > 0) showToast("Added to your Padanisa basket.");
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
        setCelebrationOrder(data.order);
        await loadAll();
      }
    } catch {
      setOrderError("We lost the connection. Let's try again.");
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
      showToast("Your feedback helps our kitchen grow.");
      await loadAll();
    }
  };

  const currentAddress = addresses.find((a) => a.id === selectedAddressId);
  const heroPeriod = clock?.activePeriod?.code || "VINDU";
  const heroContent = HERO_BY_PERIOD[heroPeriod];
  const dailySpecials = items.filter((i) => i.isDailySpecial).slice(0, 3);
  const cartCount = cart?.items.reduce((a, b) => a + b.quantity, 0) ?? 0;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0] dark:bg-background pb-24 sm:pb-10">
      <PadanisaHeader
        portalLabel={
          currentAddress
            ? `${currentAddress.label}: ${currentAddress.locality}`
            : "The Telugu Kitchen"
        }
        userName={profile?.fullName || profile?.email}
        showLogout
      />

      {/* Desktop Editorial Sub-Nav */}
      <nav className="hidden sm:block sticky top-[65px] z-30 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5">
          <div className="flex items-center gap-1.5">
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
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  tab === key
                    ? "bg-[#102D23] text-[#D4AF68] shadow-sm"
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
            className="inline-flex items-center gap-2 rounded-full bg-[#102D23] px-4 py-2 text-xs font-bold text-[#FFF1D8] shadow transition hover:bg-[#173D32]"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#D4AF68]" />
            <span>Basket ({cartCount})</span>
            {cart && cart.pricing.subtotalPaise > 0 && (
              <span className="text-[#D4AF68]">
                • {formatPaise(cart.pricing.totalPayablePaise)}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* Basket Confirmation Toast */}
      {basketToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-4 z-50 rounded-xl border border-[#D4AF68] bg-[#102D23] px-4 py-2.5 text-xs font-bold text-[#FFF1D8] shadow-xl"
        >
          {basketToast}
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 space-y-8">
        {tab === "home" && (
          <>
            {/* Dynamic Greeting + Location Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-foreground">
                  {getIstGreeting(profile?.fullName)}
                </h1>
                <p className="mt-1 font-telugu text-sm text-[#701F30] dark:text-[#D4AF68]">
                  ఈరోజు ఏం తిందాం? • మీకు ఇష్టమైన రుచులు సిద్ధంగా ఉన్నాయి!
                </p>
              </div>
              {platformMode === "PRE_LAUNCH" && (
                <span className="rounded-full bg-[#701F30] px-3.5 py-1.5 text-xs font-bold text-white">
                  PRE-LAUNCH PREVIEW (Ordering Disabled)
                </span>
              )}
            </div>

            {/* Dynamic Service-Period Cinematic Hero */}
            <section className="relative overflow-hidden rounded-3xl bg-[#102D23] text-[#FFF1D8] shadow-xl">
              <Image
                src={heroContent.image}
                alt={heroContent.headline}
                fill
                priority
                className="object-cover opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#102D23] via-[#102D23]/85 to-transparent" />
              <div className="relative z-10 max-w-2xl p-7 sm:p-12 space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF68]/50 bg-[#102D23]/80 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#D4AF68]">
                  <Sparkles className="h-3 w-3" />{" "}
                  {clock?.activePeriod?.nameEn || "PADANISA Kitchen"}
                </span>
                <h2 className="font-editorial text-3xl sm:text-5xl font-bold leading-tight">
                  {heroContent.headline}
                </h2>
                <p className="text-sm sm:text-base text-[#FFF1D8]/85">
                  {heroContent.sub}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setTab("menu")}
                    className="rounded-xl bg-[#D4AF68] px-6 py-3 text-sm font-bold text-[#102D23] shadow transition hover:bg-[#E8C98E]"
                  >
                    Explore Today&apos;s Menu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyHealthy(true);
                      setTab("menu");
                    }}
                    className="rounded-xl border border-[#D4AF68]/50 px-6 py-3 text-sm font-semibold text-[#FFF1D8] hover:bg-white/10"
                  >
                    Healthy Bowls &amp; Salads
                  </button>
                </div>
              </div>
            </section>

            {/* Trust Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              {[
                "Freshly prepared",
                "Authentic Telugu recipes",
                "Direct kitchen delivery",
                "Carefully packed",
              ].map((promise) => (
                <div
                  key={promise}
                  className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 font-semibold shadow-xs"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D4AF68]" />
                  <span>{promise}</span>
                </div>
              ))}
            </div>

            {/* PADANISA MEAL CLOCK */}
            {clock && (
              <MealClockBanner
                istTimeFormatted={clock.istTimeFormatted}
                activePeriod={clock.activePeriod}
                nextPeriod={clock.nextPeriod}
                servicePeriods={servicePeriods}
                lang={lang}
                kitchenOpen={Boolean(kitchenInfo?.isOpen && kitchenInfo?.acceptingOrders)}
              />
            )}

            {/* Today's Vindu Specials */}
            {dailySpecials.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-end justify-between">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9B7A3B] dark:text-[#D4AF68]">
                      Chef&apos;s Selection
                    </span>
                    <h2 className="font-editorial text-2xl font-bold">Today&apos;s Vindu</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab("menu")}
                    className="text-xs font-bold text-[#102D23] dark:text-[#D4AF68] underline"
                  >
                    View full menu
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {dailySpecials.map((item) => (
                    <FoodCard
                      key={item.id}
                      item={item}
                      lang={lang}
                      isFavourite={favourites.includes(item.id)}
                      cartQuantity={
                        cart?.items.find((c) => c.menuItemId === item.id)?.quantity ?? 0
                      }
                      onToggleFavourite={toggleFav}
                      onOpenDetail={setDetailItem}
                      onQuickAdd={(it) => updateCartQty(it.id, 1)}
                      onUpdateQty={(it, q) => updateCartQty(it.id, q)}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Made With Love Brand Story */}
            <section className="rounded-3xl border border-border bg-[#102D23] p-7 sm:p-10 text-[#FFF1D8] flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="max-w-xl space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF68]">
                  Made With Love • Tirupati
                </span>
                <h2 className="font-editorial text-2xl sm:text-3xl font-bold">
                  Our Kitchen, Our Recipes, Our Family.
                </h2>
                <p className="text-xs sm:text-sm text-[#FFF1D8]/80 leading-relaxed">
                  Every dish at PADANISA is prepared fresh in small batches in Annamayya Nagar,
                  Tirupati — never outsourced, never stored overnight, and delivered directly
                  by our trusted team.
                </p>
              </div>
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border-2 border-[#D4AF68]">
                <Image
                  src="/branding/padanisa-hero-logo.jpg"
                  alt="PADANISA Seal"
                  fill
                  className="object-cover"
                />
              </div>
            </section>
          </>
        )}

        {(tab === "menu" || tab === "favourites") && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.common.search}
                  className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm focus:border-[#D4AF68] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(["ALL", "VEG", "EGG", "NON_VEG"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDietFilter(d)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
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
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                    onlyHealthy
                      ? "border-[#D4AF68] bg-[#102D23] text-[#D4AF68]"
                      : "border-border bg-card text-muted-foreground"
                  }`}
                >
                  Healthy Bowls &amp; Salads
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyAvailableNow((v) => !v)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                    onlyAvailableNow
                      ? "border-emerald-700 bg-emerald-600/15 text-emerald-800 dark:text-emerald-300"
                      : "border-border bg-card text-muted-foreground"
                  }`}
                >
                  Available Now
                </button>
              </div>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("ALL");
                  setOnlyHealthy(false);
                }}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold ${
                  selectedCategory === "ALL" && !onlyHealthy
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
                  onClick={() => {
                    setSelectedCategory(cat.id);
                    setOnlyHealthy(false);
                  }}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold ${
                    selectedCategory === cat.id
                      ? "bg-[#D4AF68] text-[#102D23]"
                      : "bg-card border border-border text-muted-foreground"
                  }`}
                >
                  {lang === "te" ? cat.nameTe : cat.nameEn}
                </button>
              ))}
            </div>

            {loadingMenu ? (
              <MenuSkeletonGrid />
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {(tab === "favourites"
                  ? filteredItems.filter((i) => favourites.includes(i.id))
                  : filteredItems
                ).map((item) => (
                  <FoodCard
                    key={item.id}
                    item={item}
                    lang={lang}
                    isFavourite={favourites.includes(item.id)}
                    cartQuantity={
                      cart?.items.find((c) => c.menuItemId === item.id)?.quantity ?? 0
                    }
                    onToggleFavourite={toggleFav}
                    onOpenDetail={setDetailItem}
                    onQuickAdd={(it) => updateCartQty(it.id, 1)}
                    onUpdateQty={(it, q) => updateCartQty(it.id, q)}
                  />
                ))}
              </div>
            )}

            {tab === "favourites" &&
              favourites.length === 0 &&
              !loadingMenu && (
                <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
                  Find a flavour worth coming back to — tap the heart icon on any dish to save it here.
                </div>
              )}

            {reviews.length > 0 && (
              <section className="pt-4">
                <h2 className="font-editorial text-xl font-bold mb-3">
                  Verified Customer Reviews
                </h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {reviews.slice(0, 6).map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-2xl border border-border bg-card p-4 text-xs"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>{rev.customerName}</span>
                        <span className="inline-flex items-center gap-1 text-[#D4AF68]">
                          <Star className="h-3.5 w-3.5 fill-[#D4AF68]" />
                          {rev.foodRating}/5
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="mt-2 text-muted-foreground">{rev.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {tab === "orders" && (
          <div className="space-y-6">
            <h2 className="font-editorial text-2xl font-bold">My Orders &amp; Live Tracking</h2>

            {trackingOrder && (
              <OrderTrackingView
                order={trackingOrder}
                trackingData={trackingData}
                onClose={() => setTrackingOrder(null)}
                onShare={handleGenerateShare}
                onReview={setReviewOrder}
              />
            )}

            {shareUrl && (
              <div className="rounded-2xl border border-[#D4AF68] bg-card p-4 text-xs">
                <p className="font-bold">PADANISA Live Share Link (Expires in 4 hours):</p>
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

            {orders.length === 0 ? (
              <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-3">
                <p className="text-sm text-muted-foreground">
                  Something delicious belongs here. Explore our menu to place your first order.
                </p>
                <button
                  type="button"
                  onClick={() => setTab("menu")}
                  className="rounded-xl bg-[#102D23] px-5 py-2.5 text-xs font-bold text-[#D4AF68]"
                >
                  Explore Our Menu
                </button>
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
                        <span className="font-editorial text-lg font-bold">
                          {ord.orderNumber}
                        </span>
                        <p className="text-xs text-muted-foreground">
                          {new Date(ord.placedAt).toLocaleString()} •{" "}
                          {formatPaise(ord.totalPayablePaise)} (Cash on Delivery)
                        </p>
                      </div>
                      <span className="rounded-full bg-[#102D23] px-3 py-1 text-xs font-bold text-[#D4AF68]">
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

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setTrackingOrder(ord)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#102D23] px-4 py-2 text-xs font-bold text-[#D4AF68]"
                      >
                        <Truck className="h-3.5 w-3.5" /> Live Track
                      </button>
                      <button
                        type="button"
                        onClick={() => setReceiptOrder(ord)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3.5 py-2 text-xs font-semibold"
                      >
                        <Printer className="h-3.5 w-3.5" /> Receipt
                      </button>
                      {ord.status === "DELIVERED" && (
                        <button
                          type="button"
                          onClick={() => setReviewOrder(ord)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF68] px-3.5 py-2 text-xs font-bold text-[#102D23]"
                        >
                          <Star className="h-3.5 w-3.5" /> Rate Experience
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "profile" && (
          <div className="max-w-2xl space-y-4 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm">
            <h2 className="font-editorial text-2xl font-bold">Account &amp; Addresses</h2>
            <div className="text-sm space-y-1.5">
              <p>
                <span className="font-bold">Name:</span> {profile?.fullName || "Not set"}
              </p>
              <p>
                <span className="font-bold">Email:</span> {profile?.email} (Verified)
              </p>
              <p>
                <span className="font-bold">Mobile:</span>{" "}
                {profile?.mobileNumber || "Not set"}{" "}
                <span className="text-xs text-muted-foreground">
                  ({profile?.mobileVerified ? "Verified" : "Unverified"})
                </span>
              </p>
            </div>
            <div className="pt-4 border-t border-border">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-sm">Saved Delivery Addresses</h3>
                <Link
                  href="/customer/onboarding"
                  className="text-xs font-bold text-[#9B7A3B] dark:text-[#D4AF68] underline"
                >
                  + Add New Address
                </Link>
              </div>
              {addresses.map((a) => (
                <div
                  key={a.id}
                  onClick={() => setSelectedAddressId(a.id)}
                  className={`cursor-pointer rounded-xl border p-3.5 text-xs mb-2 transition ${
                    selectedAddressId === a.id
                      ? "border-[#D4AF68] bg-[#D4AF68]/10 font-semibold"
                      : "border-border"
                  }`}
                >
                  <MapPin className="inline h-3.5 w-3.5 mr-1 text-[#701F30]" />
                  <span className="font-bold">{a.label}</span> — {a.houseFlatNo}, {a.street},{" "}
                  {a.locality}, {a.city} ({a.pinCode})
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Sticky Mobile Cart Bar */}
      {cartCount > 0 && !cartOpen && (
        <div className="fixed bottom-16 left-3 right-3 z-30 sm:hidden">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-[#102D23] px-4 py-3 text-xs font-bold text-[#FFF1D8] shadow-xl border border-[#D4AF68]/40"
          >
            <span>
              {cartCount} {cartCount === 1 ? "item" : "items"} •{" "}
              {formatPaise(cart?.pricing.totalPayablePaise ?? 0)}
            </span>
            <span className="text-[#D4AF68]">View Basket →</span>
          </button>
        </div>
      )}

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
            className={`flex flex-col items-center gap-0.5 text-[10px] font-bold ${
              tab === key ? "text-[#102D23] dark:text-[#D4AF68]" : "text-muted-foreground"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* Dish Detail & Customization Modal */}
      {detailItem && (
        <DishDetailModal
          item={detailItem}
          lang={lang}
          onClose={() => setDetailItem(null)}
          onAddToBasket={async (it, qty, customs, notes) => {
            await updateCartQty(it.id, qty, customs, notes);
          }}
        />
      )}

      {/* Cart & Minimal COD Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
          <motion.div
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className="flex h-full w-full max-w-md flex-col justify-between bg-card p-6 shadow-2xl overflow-y-auto"
          >
            <div>
              <div className="flex items-center justify-between border-b border-border pb-4">
                <h2 className="font-editorial text-2xl font-bold">Your Padanisa Basket</h2>
                <button type="button" onClick={() => setCartOpen(false)} aria-label="Close basket">
                  <X className="h-5 w-5" />
                </button>
              </div>

              {cart && cart.items.length > 0 && (
                <div className="mt-4 rounded-2xl border border-[#D4AF68]/50 bg-[#D4AF68]/10 p-3.5 text-xs font-bold text-[#102D23] dark:text-[#D4AF68]">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      {cart.pricing.isFreeDeliveryUnlocked
                        ? "Wonderful! Your delivery is on us."
                        : cart.pricing.freeDeliveryMessage}
                    </span>
                  </div>
                </div>
              )}

              <div className="mt-4 space-y-3">
                {!cart || cart.items.length === 0 ? (
                  <div className="py-12 text-center space-y-3">
                    <p className="text-sm text-muted-foreground">
                      Your basket is waiting for something delicious.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setCartOpen(false);
                        setTab("menu");
                      }}
                      className="rounded-xl bg-[#102D23] px-5 py-2.5 text-xs font-bold text-[#D4AF68]"
                    >
                      Explore Our Menu
                    </button>
                  </div>
                ) : (
                  cart.items.map((ci) => (
                    <div
                      key={ci.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border p-3 text-xs"
                    >
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-muted">
                        <Image
                          src={ci.menuItem.imageUrl || "/food/bhojanam.jpg"}
                          alt={ci.menuItem.nameEn}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold truncate">{ci.menuItem.nameEn}</p>
                        {ci.selectedCustomizations.length > 0 && (
                          <p className="text-[11px] text-muted-foreground truncate">
                            {ci.selectedCustomizations.map((c) => c.optionLabel).join(", ")}
                          </p>
                        )}
                        <p className="mt-0.5 font-bold">{formatPaise(ci.lineTotalPaise)}</p>
                      </div>
                      <div className="flex items-center gap-2 rounded-xl bg-[#102D23] px-2.5 py-1.5 text-[#FFF1D8]">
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
                        <span className="font-bold">{ci.quantity}</span>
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
                    className="rounded-xl border border-border px-3 py-2 text-xs font-bold"
                  >
                    Apply
                  </button>
                </div>

                <input
                  value={checkoutNotes}
                  onChange={(e) => setCheckoutNotes(e.target.value)}
                  placeholder="Delivery or cooking instructions..."
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs"
                />

                <div className="rounded-2xl bg-muted/50 p-4 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span>Food Subtotal</span>
                    <span>{formatPaise(cart.pricing.subtotalPaise)}</span>
                  </div>
                  {cart.pricing.discountPaise > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-300 font-semibold">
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
                    <span>Pay when your food arrives (COD)</span>
                    <span>{formatPaise(cart.pricing.totalPayablePaise)}</span>
                  </div>
                </div>

                {orderError && (
                  <p className="rounded-xl bg-[#701F30]/10 p-2.5 text-xs text-[#701F30] dark:text-red-300">
                    {orderError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={placingOrder}
                  onClick={handleCheckout}
                  className="w-full rounded-xl bg-[#102D23] py-3.5 text-sm font-bold text-[#D4AF68] shadow transition hover:bg-[#173D32] disabled:opacity-50"
                >
                  {placingOrder ? "Sending your order to our kitchen…" : "Place My Order"}
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}

      {/* Order-Success Celebration */}
      {celebrationOrder && (
        <OrderCelebrationModal
          order={celebrationOrder}
          onTrackOrder={() => {
            setTrackingOrder(celebrationOrder);
            setCelebrationOrder(null);
            setTab("orders");
          }}
          onContinueExploring={() => setCelebrationOrder(null)}
        />
      )}

      {/* Printable Receipt Modal */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl text-xs space-y-3">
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
              className="w-full rounded-xl bg-[#102D23] py-2.5 text-xs font-bold text-[#D4AF68]"
            >
              Print Receipt
            </button>
          </div>
        </div>
      )}

      {/* Verified Review Modal */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSubmitReview}
            className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-bold">
                How was your Padanisa experience?
              </h3>
              <button type="button" onClick={() => setReviewOrder(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="text-xs font-bold">Food Quality &amp; Taste (1-5)</label>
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
              <label className="text-xs font-bold">Delivery Experience (1-5)</label>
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
              placeholder="Share your honest feedback with our kitchen..."
              className="w-full rounded-xl border border-border bg-background p-3 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#102D23] py-3 text-sm font-bold text-[#D4AF68]"
            >
              Submit Verified Review
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
