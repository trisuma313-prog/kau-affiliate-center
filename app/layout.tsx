import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import SwipeTabNavigator from "../src/components/SwipeTabNavigator";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DEFAULT_SITE_URL = "https://kau-affiliate-center.vercel.app";

function resolveSafeSiteUrl(rawValue?: string): URL {
  const cleaned = (rawValue || "")
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .replace(/\/+$/, "");

  if (cleaned.startsWith("http://") || cleaned.startsWith("https://")) {
    try {
      return new URL(cleaned);
    } catch {
      return new URL(DEFAULT_SITE_URL);
    }
  }

  return new URL(DEFAULT_SITE_URL);
}

const siteUrl = resolveSafeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: "KAU Affiliate Center",
    template: "%s | KAU Affiliate Center",
  },
  description:
    "Pusat kendali promosi afiliasi, AI Studio konten & video, pelacakan klik, dan laporan KAU Affiliate Center.",
  openGraph: {
    title: "KAU Affiliate Center",
    description:
      "Pusat kendali promosi afiliasi, AI Studio konten & video, pelacakan klik, dan laporan KAU Affiliate Center.",
    url: siteUrl.toString(),
    siteName: "KAU Affiliate Center",
    locale: "id_ID",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} bg-[#05070f] text-slate-100 antialiased`}
      >
        <SwipeTabNavigator />
        {children}
      </body>
    </html>
  );
}