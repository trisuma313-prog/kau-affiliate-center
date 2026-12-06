import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KAU Control Center — Affiliate, Studio & 3D HQ",
    short_name: "KAU Center",
    description:
      "Pusat komando affiliate multi-marketplace, AI Studio promosi, dan markas virtual 3D KAU Tower.",
    start_url: "/office",
    display: "standalone",
    background_color: "#03050b",
    theme_color: "#f59e0b",
    orientation: "any",
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Kantor Virtual 3D",
        short_name: "Kantor 3D",
        url: "/office",
      },
      {
        name: "AI Studio Promosi",
        short_name: "AI Studio",
        url: "/ai-studio",
      },
      {
        name: "Daftar Produk & Link",
        short_name: "Produk",
        url: "/products",
      },
    ],
  };
}