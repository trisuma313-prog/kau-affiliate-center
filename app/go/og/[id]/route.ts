import { NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";
import React from "react";

export const dynamic = "force-dynamic";

function parseProductId(rawId: string): number {
  const match = rawId.trim().match(/^(\d+)/);
  if (!match?.[1]) return NaN;
  return Number(match[1]);
}

function getSupabaseServerClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) return null;
  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });
}

function extractImageField(record: Record<string, unknown>): string | null {
  const keys = [
    "image_url",
    "image",
    "photo_url",
    "thumbnail",
    "thumbnail_url",
    "img_url",
    "gambar",
    "foto",
  ];
  for (const key of keys) {
    const val = record[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

function renderPngBanner(title: string, store: string) {
  return new ImageResponse(
    React.createElement(
      "div",
      {
        style: {
          width: "800px",
          height: "800px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #0f172a 0%, #1e293b 100%)",
          color: "#ffffff",
          padding: "60px",
          textAlign: "center",
          border: "12px solid #f59e0b",
        },
      },
      React.createElement(
        "div",
        {
          style: {
            fontSize: "28px",
            fontWeight: "bold",
            color: "#fbbf24",
            marginBottom: "24px",
            textTransform: "uppercase",
          },
        },
        `REKOMENDASI ${store}`
      ),
      React.createElement(
        "div",
        {
          style: {
            fontSize: "44px",
            fontWeight: "bold",
            lineHeight: 1.3,
            color: "#ffffff",
            marginBottom: "32px",
          },
        },
        title.slice(0, 75)
      ),
      React.createElement(
        "div",
        {
          style: {
            fontSize: "24px",
            color: "#94a3b8",
          },
        },
        "Klik untuk cek harga promo & detail produk"
      )
    ),
    { width: 800, height: 800 }
  );
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const productId = parseProductId(id);

  if (!Number.isFinite(productId) || productId <= 0) {
    return renderPngBanner("Produk Pilihan", "Shopee");
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return renderPngBanner("Produk Pilihan", "Shopee");
  }

  const { data: product } = await supabase
    .from("products")
    .select("*")
    .eq("id", productId)
    .maybeSingle();

  if (!product) {
    return renderPngBanner("Rekomendasi Pilihan", "Shopee");
  }

  const prodName = String(product.name || "Rekomendasi Produk");
  const prodStore = String(product.marketplace || "Shopee");
  const rawImage = extractImageField(product as Record<string, unknown>);

  if (!rawImage) {
    return renderPngBanner(prodName, prodStore);
  }

  // 1. Foto hasil unggahan / tempel clipboard (Base64 -> Buffer PNG/JPEG)
  if (rawImage.startsWith("data:image/")) {
    const match = rawImage.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (match?.[1] && match?.[2]) {
      const buffer = Buffer.from(match[2], "base64");
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": match[1],
          "Cache-Control": "public, max-age=3600, s-maxage=3600",
        },
      });
    }
  }

  // 2. Foto dari URL Storage Supabase / CDN eksternal
  if (rawImage.startsWith("http://") || rawImage.startsWith("https://")) {
    try {
      const upstream = await fetch(rawImage, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Accept: "image/jpeg,image/png,image/webp,image/*,*/*;q=0.8",
        },
      });
      if (upstream.ok) {
        const arrayBuffer = await upstream.arrayBuffer();
        const contentType = upstream.headers.get("content-type") || "image/jpeg";
        return new NextResponse(arrayBuffer, {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public, max-age=3600, s-maxage=3600",
          },
        });
      }
    } catch {
      // Lanjut ke banner PNG
    }
  }

  return renderPngBanner(prodName, prodStore);
}
