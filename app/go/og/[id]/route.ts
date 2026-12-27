import { NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";
import React from "react";

export const dynamic = "force-dynamic";

type SupportedMime =
  | "image/png"
  | "image/jpeg"
  | "image/gif"
  | "image/webp"
  | null;

const MAX_FETCH_BYTES = 2_500_000;
const MAX_EMBED_BYTES = 1_200_000;
const FETCH_TIMEOUT_MS = 4000;
const OG_CACHE_CONTROL =
  "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400";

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
      const trimmed = val.trim();
      if (trimmed.startsWith("//")) return `https:${trimmed}`;
      return trimmed;
    }
  }
  return null;
}

function detectImageMime(bytes: Uint8Array): SupportedMime {
  if (bytes.length < 12) return null;
  // PNG: 89 50 4E 47
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // GIF: 47 49 46 38
  if (
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return "image/gif";
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3).trim()}...`;
}

async function fetchProductImage(
  rawUrl: string
): Promise<{ bytes: Uint8Array; mime: "image/png" | "image/jpeg" } | null> {
  if (rawUrl.startsWith("data:image/")) {
    const match = rawUrl.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
    if (!match?.[1]) return null;
    const decoded = new Uint8Array(Buffer.from(match[1], "base64"));
    if (decoded.byteLength === 0 || decoded.byteLength > MAX_FETCH_BYTES) {
      return null;
    }
    const detected = detectImageMime(decoded);
    if (detected === "image/png" || detected === "image/jpeg") {
      return { bytes: decoded, mime: detected };
    }
    return null;
  }

  if (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://")) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const upstream = await fetch(rawUrl, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        // Minta JPEG/PNG terlebih dahulu agar tidak mendapat WebP dari CDN marketplace
        Accept: "image/png,image/jpeg;q=0.9,*/*;q=0.1",
      },
    });
    if (!upstream.ok) return null;

    const declaredLen = Number(upstream.headers.get("content-length") || "0");
    if (declaredLen > MAX_FETCH_BYTES) return null;

    const arrayBuffer = await upstream.arrayBuffer();
    if (
      arrayBuffer.byteLength === 0 ||
      arrayBuffer.byteLength > MAX_FETCH_BYTES
    ) {
      return null;
    }

    const bytes = new Uint8Array(arrayBuffer);
    const detected = detectImageMime(bytes);
    if (detected === "image/png" || detected === "image/jpeg") {
      return { bytes, mime: detected };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function renderPngBanner(
  title: string,
  store: string,
  price?: number | null,
  photoDataUri?: string | null
) {
  const safeTitle = truncateText(title || "Rekomendasi Produk", photoDataUri ? 72 : 84);
  const safeStore = truncateText(store || "Shopee", 24);
  const priceLine =
    price && price > 0
      ? `Kisaran Rp ${Number(price).toLocaleString("id-ID")}`
      : "Cek Harga Promo & Ulasan Resmi";

  if (photoDataUri) {
    return new ImageResponse(
      React.createElement(
        "div",
        {
          style: {
            width: "1200px",
            height: "630px",
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            background: "linear-gradient(135deg, #070b14 0%, #172033 100%)",
            color: "#ffffff",
            padding: "56px",
            border: "12px solid #f59e0b",
          },
        },
        React.createElement(
          "div",
          {
            style: {
              width: "448px",
              height: "448px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "#ffffff",
              borderRadius: "28px",
              padding: "16px",
              flexShrink: 0,
            },
          },
          React.createElement("img", {
            src: photoDataUri,
            width: 416,
            height: 416,
            style: {
              width: "416px",
              height: "416px",
              objectFit: "contain",
              borderRadius: "18px",
            },
          })
        ),
        React.createElement(
          "div",
          {
            style: {
              width: "576px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              paddingLeft: "40px",
            },
          },
          React.createElement(
            "div",
            {
              style: {
                display: "flex",
                alignItems: "center",
                alignSelf: "flex-start",
                backgroundColor: "rgba(245, 158, 11, 0.18)",
                border: "2px solid rgba(251, 191, 36, 0.65)",
                borderRadius: "999px",
                padding: "10px 22px",
                fontSize: "22px",
                fontWeight: "bold",
                color: "#fbbf24",
                letterSpacing: "1.5px",
                textTransform: "uppercase",
                marginBottom: "24px",
              },
            },
            `RESMI ${safeStore}`
          ),
          React.createElement(
            "div",
            {
              style: {
                display: "flex",
                fontSize: "44px",
                fontWeight: "bold",
                lineHeight: 1.24,
                color: "#ffffff",
                marginBottom: "26px",
              },
            },
            safeTitle
          ),
          React.createElement(
            "div",
            {
              style: {
                display: "flex",
                fontSize: "30px",
                fontWeight: "bold",
                color: "#34d399",
                marginBottom: "20px",
              },
            },
            priceLine
          ),
          React.createElement(
            "div",
            {
              style: {
                display: "flex",
                fontSize: "20px",
                color: "#cbd5e1",
              },
            },
            "Ketuk tautan untuk lihat foto asli & checkout resmi"
          )
        )
      ),
      {
        width: 1200,
        height: 630,
        headers: {
          "Cache-Control": OG_CACHE_CONTROL,
        },
      }
    );
  }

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
            display: "flex",
            fontSize: "26px",
            fontWeight: "bold",
            color: "#fbbf24",
            marginBottom: "20px",
            letterSpacing: "2px",
            textTransform: "uppercase",
          },
        },
        `REKOMENDASI PILIHAN \u2022 ${safeStore}`
      ),
      React.createElement(
        "div",
        {
          style: {
            display: "flex",
            fontSize: "48px",
            fontWeight: "bold",
            lineHeight: 1.25,
            color: "#ffffff",
            marginBottom: "28px",
          },
        },
        safeTitle
      ),
      React.createElement(
        "div",
        {
          style: {
            display: "flex",
            fontSize: "28px",
            fontWeight: "bold",
            color: "#34d399",
          },
        },
        priceLine
      )
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": OG_CACHE_CONTROL,
      },
    }
  );
}

export async function HEAD() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": OG_CACHE_CONTROL,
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
    return renderPngBanner("Produk Pilihan", "Shopee");
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return renderPngBanner("Produk Pilihan", "Shopee");
  }

  const { data: product } = await supabase
    .from("products")
    .select("id, name, marketplace, price, image_url")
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

  const fetched = await fetchProductImage(rawImage);
  if (fetched) {
    // Jika file gambar terlalu besar untuk ditanam base64 di Satori, kirim langsung byte PNG/JPEG valid
    if (fetched.bytes.byteLength > MAX_EMBED_BYTES) {
      return new NextResponse(toArrayBuffer(fetched.bytes), {
        status: 200,
        headers: {
          "Content-Type": fetched.mime,
          "Cache-Control": OG_CACHE_CONTROL,
        },
      });
    }

    const base64 = Buffer.from(fetched.bytes).toString("base64");
    const dataUri = `data:${fetched.mime};base64,${base64}`;
    return renderPngBanner(prodName, prodStore, prodPrice, dataUri);
  }

  return renderPngBanner(prodName, prodStore, prodPrice);
}