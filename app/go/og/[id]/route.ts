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

function renderPngBanner(title: string, store: string, price?: number | null) {
  const priceLine =
    price && price > 0 ? `Kisaran Harga: Rp ${Number(price).toLocaleString("id-ID")}` : "Cek Harga Promo & Ulasan Resmi";

  return new ImageResponse(
    React.createElement(
      "div",
      {
        style: {
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #090d16 0%, #1e293b 100%)",
          color: "#ffffff",
          padding: "56px 72px",
          textAlign: "center",
          border: "14px solid #f59e0b",
        },
      },
      React.createElement(
        "div",
        {
          style: {
            fontSize: "26px",
            fontWeight: "bold",
            color: "#fbbf24",
            marginBottom: "20px",
            letterSpacing: "2px",
            textTransform: "uppercase",
          },
        },
        `REKOMENDASI PILIHAN • ${store}`
      ),
      React.createElement(
        "div",
        {
          style: {
            fontSize: "48px",
            fontWeight: "bold",
            lineHeight: 1.25,
            color: "#ffffff",
            marginBottom: "28px",
          },
        },
        title.slice(0, 82)
      ),
      React.createElement(
        "div",
        {
          style: {
            fontSize: "28px",
            fontWeight: "bold",
            color: "#34d399",
          },
        },
        priceLine
      )
    ),
    { width: 1200, height: 630 }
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
  const prodPrice = typeof product.price === "number" ? product.price : null;
  const rawImage = extractImageField(product as Record<string, unknown>);

  if (!rawImage) {
    return renderPngBanner(prodName, prodStore, prodPrice);
  }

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
      // Lanjut ke banner PNG 1200x630
    }
  }

  return renderPngBanner(prodName, prodStore, prodPrice);
}
