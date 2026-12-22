"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Bell, Languages, LogOut, Moon, Sun } from "lucide-react";
import { useAppPrefs } from "@/components/providers/AppProviders";

interface PadanisaHeaderProps {
  portalLabel?: string;
  userName?: string;
  unreadNotifications?: number;
  onBellClick?: () => void;
  showLogout?: boolean;
}

export function PadanisaHeader({
  portalLabel,
  userName,
  unreadNotifications = 0,
  onBellClick,
  showLogout = false,
}: PadanisaHeaderProps) {
  const { lang, toggleLang, theme, toggleTheme } = useAppPrefs();
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-[#102D23] text-[#FFF1D8] shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="relative h-10 w-10 overflow-hidden rounded-full border border-[#D4AF68]/60 shadow">
            <Image
              src="/branding/padanisa-hero-logo.jpg"
              alt="PADANISA Logo"
              fill
              className="object-cover"
            />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-editorial text-lg font-bold tracking-wide text-[#D4AF68]">
                PADANISA
              </span>
              <span className="font-telugu text-sm text-[#FFF1D8]/90">పదనిస</span>
            </div>
            <p className="text-[11px] uppercase tracking-widest text-[#FFF1D8]/70">
              {portalLabel || "The Telugu Kitchen"}
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {userName && (
            <span className="hidden text-xs font-medium text-[#FFF1D8]/85 sm:inline">
              {userName}
            </span>
          )}

          <button
            type="button"
            onClick={toggleLang}
            aria-label="Toggle Language"
            className="flex items-center gap-1.5 rounded-full border border-[#D4AF68]/40 bg-[#173D32] px-3 py-1.5 text-xs font-medium text-[#FFF1D8] transition hover:border-[#D4AF68] hover:bg-[#1e4d3f]"
          >
            <Languages className="h-3.5 w-3.5 text-[#D4AF68]" />
            <span>{lang === "en" ? "తెలుగు" : "EN"}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            className="rounded-full border border-[#D4AF68]/30 bg-[#173D32] p-2 text-[#FFF1D8] transition hover:border-[#D4AF68]"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4 text-[#D4AF68]" />
            ) : (
              <Sun className="h-4 w-4 text-[#D4AF68]" />
            )}
          </button>

          {onBellClick && (
            <button
              type="button"
              onClick={onBellClick}
              aria-label="Notifications"
              className="relative rounded-full border border-[#D4AF68]/30 bg-[#173D32] p-2 text-[#FFF1D8] transition hover:border-[#D4AF68]"
            >
              <Bell className="h-4 w-4 text-[#D4AF68]" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#701F30] text-[10px] font-bold text-white">
                  {unreadNotifications}
                </span>
              )}
            </button>
          )}

          {showLogout && (
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="flex items-center gap-1 rounded-full border border-[#701F30] bg-[#701F30]/80 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#701F30]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
