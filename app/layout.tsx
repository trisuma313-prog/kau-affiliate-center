import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "KAU Affiliate Center",
    template: "%s | KAU Affiliate Center",
  },
  description:
    "Pusat kurasi produk pilihan, promo harian, dan rekomendasi belanja terpercaya.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="bg-slate-950 text-white antialiased">{children}</body>
    </html>
  );
}