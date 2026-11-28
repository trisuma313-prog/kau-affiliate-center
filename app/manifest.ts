import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KAU AI Affiliate Control Center",
    short_name: "KAU Center",
    description:
      "Pusat kontrol produk affiliate, asisten draf promosi, pelacak klik, dan laporan WhatsApp.",
    start_url: "/products",
    scope: "/",
    display: "standalone",
    background_color: "#020617",
    theme_color: "#020617",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}