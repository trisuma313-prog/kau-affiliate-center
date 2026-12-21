import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KAU Affiliate Center",
    short_name: "KAU Affiliate",
    description:
      "Database link produk Shopee, katalog rekomendasi affiliate, dan generator caption promosi WhatsApp.",
    start_url: "/",
    display: "standalone",
    background_color: "#020617",
    theme_color: "#f97316",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
