import type { Metadata, Viewport } from "next";
import { Playfair_Display, Manrope, Noto_Sans_Telugu } from "next/font/google";
import "./globals.css";
import { AppProviders } from "@/components/providers/AppProviders";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const notoTelugu = Noto_Sans_Telugu({
  variable: "--font-telugu",
  subsets: ["telugu", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "PADANISA – The Telugu Kitchen | పదనిస",
  description:
    "A Symphony of Authentic Telugu Flavours. Freshly prepared traditional Telugu cuisine from our cloud kitchen in Tirupati.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "PADANISA",
  },
};

export const viewport: Viewport = {
  themeColor: "#102D23",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${manrope.variable} ${notoTelugu.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background text-foreground selection:bg-[#D4AF68]/30">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
