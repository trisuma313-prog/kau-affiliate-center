import type { Metadata, Viewport } from "next";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "KAU Affiliate Center",
    template: "%s | KAU Affiliate Center",
  },
  description:
    "Pusat kurasi produk pilihan, promo harian, dan rekomendasi belanja terpercaya.",
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "KAU Affiliate Center",
    title: "KAU Affiliate Center",
    description:
      "Pusat kurasi produk pilihan, promo harian, dan rekomendasi belanja terpercaya.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#05070f",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="bg-[#05070f]">
      <body className="min-h-screen bg-[#05070f] text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}