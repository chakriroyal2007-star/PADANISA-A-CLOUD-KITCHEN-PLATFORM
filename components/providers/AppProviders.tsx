"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import enMessages from "@/messages/en.json";
import teMessages from "@/messages/te.json";

type Lang = "en" | "te";
type Theme = "light" | "dark";

interface AppPrefsContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  theme: Theme;
  toggleTheme: () => void;
  t: typeof enMessages;
}

const AppPrefsContext = createContext<AppPrefsContextValue | null>(null);

export function useAppPrefs() {
  const ctx = useContext(AppPrefsContext);
  if (!ctx) throw new Error("useAppPrefs must be used inside AppProviders");
  return ctx;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [lang, setLangState] = useState<Lang>("en");
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const savedLang = localStorage.getItem("padanisa_lang") as Lang | null;
    if (savedLang === "en" || savedLang === "te") setLangState(savedLang);
    const savedTheme = localStorage.getItem("padanisa_theme") as Theme | null;
    if (savedTheme === "dark") {
      setTheme("dark");
      document.documentElement.classList.add("dark");
    }
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("padanisa_lang", l);
  };

  const toggleLang = () => setLang(lang === "en" ? "te" : "en");

  const toggleTheme = () => {
    const next: Theme = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("padanisa_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
  };

  const t = lang === "te" ? teMessages : enMessages;

  return (
    <QueryClientProvider client={queryClient}>
      <AppPrefsContext.Provider
        value={{ lang, setLang, toggleLang, theme, toggleTheme, t }}
      >
        {children}
      </AppPrefsContext.Provider>
    </QueryClientProvider>
  );
}
