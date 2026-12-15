import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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

function makeFallbackBannerSvg(title: string, store: string) {
  const safeTitle = title
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .slice(0, 56);
  const safeStore = store
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .slice(0, 24);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="#1e293b"/>
      </linearGradient>
    </defs>
    <rect width="800" height="800" fill="url(#bg)"/>
    <rect x="44" y="44" width="712" height="712" rx="48" fill="none" stroke="#f59e0b" stroke-width="6"/>
    <text x="400" y="250" text-anchor="middle" font-size="110">🛍️</text>
    <text x="400" y="360" text-anchor="middle" fill="#fbbf24" font-family="sans-serif" font-size="28" font-weight="bold">REKOMENDASI ${safeStore.toUpperCase()}</text>
    <text x="400" y="440" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="34" font-weight="bold">${safeTitle}</text>
    <text x="400" y="530" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="24">Klik untuk lihat harga promo &amp; detail produk</text>
  </svg>`;

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=1800",
    },
  });
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const productId = parseProductId(id);

  if (!Number.isFinite(productId) || productId <= 0) {
    return makeFallbackBannerSvg("Produk Pilihan", "Shopee");
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return makeFallbackBannerSvg("Produk Pilihan", "Shopee");
  }

  const { data: product } = await supabase
    .from("products")
    .select("*")
    .eq("id", productId)
    .maybeSingle();

  if (!product) {
    return makeFallbackBannerSvg("Rekomendasi Pilihan", "Shopee");
  }

  const prodName = String(product.name || "Rekomendasi Produk");
  const prodStore = String(product.marketplace || "Shopee");
  const rawImage = extractImageField(product as Record<string, unknown>);

  if (!rawImage) {
    return makeFallbackBannerSvg(prodName, prodStore);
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
          Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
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
      // Lanjut ke fallback banner
    }
  }

  return makeFallbackBannerSvg(prodName, prodStore);
}
