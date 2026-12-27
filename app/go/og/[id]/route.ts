import { NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";
import React from "react";
import sharp from "sharp";

export const dynamic = "force-dynamic";

const MAX_FETCH_BYTES = 5_000_000;
const FETCH_TIMEOUT_MS = 5000;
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

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3).trim()}...`;
}

async function fetchAndNormalizePhotoDataUri(
  rawUrl: string
): Promise<string | null> {
  let rawBytes: Uint8Array | null = null;

  if (rawUrl.startsWith("data:image/")) {
    const match = rawUrl.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
    if (!match?.[1]) return null;
    const decoded = new Uint8Array(Buffer.from(match[1], "base64"));
    if (decoded.byteLength > 0 && decoded.byteLength <= MAX_FETCH_BYTES) {
      rawBytes = decoded;
    }
  } else if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const upstream = await fetch(rawUrl, {
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Accept: "image/jpeg,image/png,image/webp,image/*,*/*;q=0.8",
        },
      });
      if (!upstream.ok) return null;

      const ctype = (upstream.headers.get("content-type") || "").toLowerCase();
      if (ctype.startsWith("text/") || ctype.includes("json") || ctype.includes("html")) {
        return null;
      }

      const declaredLen = Number(upstream.headers.get("content-length") || "0");
      if (declaredLen > MAX_FETCH_BYTES) return null;

      const ab = await upstream.arrayBuffer();
      if (ab.byteLength === 0 || ab.byteLength > MAX_FETCH_BYTES) return null;
      rawBytes = new Uint8Array(ab);
    } catch (err) {
      console.error("[go/og] Gagal fetch gambar produk:", err);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  if (!rawBytes) return null;

  // Konversi WebP / PNG / JPEG / GIF apa pun menjadi JPEG 416x416 agar Satori selalu bisa merender foto asli
  try {
    const jpegBuf = await sharp(Buffer.from(rawBytes))
      .rotate()
      .flatten({ background: { r: 255, g: 255, b: 255 } })
      .resize(416, 416, {
        fit: "contain",
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      })
      .jpeg({ quality: 86, progressive: false })
      .toBuffer();

    return `data:image/jpeg;base64,${jpegBuf.toString("base64")}`;
  } catch (err) {
    console.error("[go/og] Gagal konversi gambar dengan sharp:", err);
    return null;
  }
}

function renderPngBanner(
  title: string,
  store: string,
  price?: number | null,
  photoDataUri?: string | null
) {
  const safeTitle = truncateText(
    title || "Rekomendasi Produk",
    photoDataUri ? 72 : 84
  );
  const safeStore = truncateText(store || "Shopee", 24);
  const priceLine =
    price && price > 0
      ? `Kisaran Rp ${Number(price).toLocaleString("id-ID")}`
      : "Cek Harga Promo & Ulasan Resmi";

  const responseHeaders = {
    "Cache-Control": OG_CACHE_CONTROL,
    "X-OG-Has-Photo": photoDataUri ? "1" : "0",
  };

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
                fontSize: "42px",
                fontWeight: "bold",
                lineHeight: 1.24,
                color: "#ffffff",
                marginBottom: "24px",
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
                marginBottom: "18px",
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
            "Ketuk tautan untuk lihat detail asli & checkout resmi"
          )
        )
      ),
      {
        width: 1200,
        height: 630,
        headers: responseHeaders,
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
      headers: responseHeaders,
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

  const photoDataUri = await fetchAndNormalizePhotoDataUri(rawImage);
  return renderPngBanner(prodName, prodStore, prodPrice, photoDataUri);
}