import { NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";
import React from "react";
import sharp from "sharp";
import { assertSafeExternalUrl } from "../../../../src/lib/server-security";

export const dynamic = "force-dynamic";

const MAX_FETCH_BYTES = 5_000_000;
const FETCH_TIMEOUT_MS = 5000;
const OG_CACHE_CONTROL =
  "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400";

interface NormalizedPhotoResult {
  dataUri: string;
  cropped: boolean;
  dims: string;
}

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

function dedupeTitle(raw: string): string {
  const clean = raw.replace(/\uFFFD/g, "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const words = clean.split(" ");
  for (let k = Math.min(10, Math.floor(words.length / 2)); k >= 3; k--) {
    for (let i = 0; i <= words.length - k * 2; i++) {
      const first = words
        .slice(i, i + k)
        .join(" ")
        .toLowerCase()
        .replace(/^[\-\u2013\u2014\u2022,:\s]+|[\-\u2013\u2014\u2022,:\s]+$/g, "");
      const second = words
        .slice(i + k, i + k * 2)
        .join(" ")
        .toLowerCase()
        .replace(/^[\-\u2013\u2014\u2022,:\s]+|[\-\u2013\u2014\u2022,:\s]+$/g, "");
      if (first && first === second) {
        words.splice(i + k, k);
        return dedupeTitle(words.join(" "));
      }
    }
  }
  return clean;
}

function truncateText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, Math.max(1, maxLen - 3));
  const lastSpace = sliced.lastIndexOf(" ");
  const cut =
    lastSpace > Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  const trimmed = cut.replace(/[\s\-\u2013\u2014\u2022,:;|/.]+$/g, "").trim();
  return `${trimmed || sliced.trim()}...`;
}

async function fetchAndNormalizePhoto(
  rawUrl: string
): Promise<NormalizedPhotoResult | null> {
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
      let currentUrl = rawUrl;
      let upstream: Response | null = null;
      for (let hop = 0; hop < 4; hop++) {
        await assertSafeExternalUrl(currentUrl);
        const res = await fetch(currentUrl, {
          signal: controller.signal,
          redirect: "manual",
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            Accept: "image/jpeg,image/png,image/webp,image/*,*/*;q=0.8",
          },
        });
        if (res.status >= 300 && res.status < 400) {
          const loc = res.headers.get("location");
          res.body?.cancel().catch(() => {});
          if (!loc) return null;
          currentUrl = new URL(loc, currentUrl).toString();
          continue;
        }
        upstream = res;
        break;
      }
      if (!upstream || !upstream.ok) return null;

      const ctype = (upstream.headers.get("content-type") || "").toLowerCase();
      if (
        ctype.startsWith("text/") ||
        ctype.includes("json") ||
        ctype.includes("html")
      ) {
        upstream.body?.cancel().catch(() => {});
        return null;
      }

      const declaredLen = Number(upstream.headers.get("content-length") || "0");
      if (declaredLen > MAX_FETCH_BYTES) {
        upstream.body?.cancel().catch(() => {});
        return null;
      }

      if (!upstream.body) return null;
      const reader = upstream.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        total += value.byteLength;
        if (total > MAX_FETCH_BYTES) {
          await reader.cancel().catch(() => {});
          return null;
        }
        chunks.push(value);
      }
      if (total === 0) return null;
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      rawBytes = merged;
    } catch (err) {
      console.error("[go/og] Gagal fetch gambar produk:", err);
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  if (!rawBytes) return null;

  try {
    // Normalisasi ke buffer sRGB raw agar pemindai letterbox kebal terhadap alpha/WebP/EXIF
    const { data, info } = await sharp(Buffer.from(rawBytes))
      .rotate()
      .toColorspace("srgb")
      .flatten({ background: { r: 255, g: 255, b: 255 } })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const { width, height, channels } = info;
    if (width < 20 || height < 20 || channels < 3) {
      const fallbackBuf = await sharp(Buffer.from(rawBytes))
        .rotate()
        .flatten({ background: { r: 255, g: 255, b: 255 } })
        .resize(416, 416, {
          fit: "contain",
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .jpeg({ quality: 86, progressive: false })
        .toBuffer();
      return {
        dataUri: `data:image/jpeg;base64,${fallbackBuf.toString("base64")}`,
        cropped: false,
        dims: `${width}x${height}->nocrop`,
      };
    }

    const stepX = Math.max(1, Math.floor(width / 120));
    const stepY = Math.max(1, Math.floor(height / 120));

    const isBarRow = (y: number): boolean => {
      let sampled = 0;
      let darkCount = 0;
      let whiteCount = 0;
      const rowOffset = y * width * channels;
      for (let x = 0; x < width; x += stepX) {
        const idx = rowOffset + x * channels;
        const r = data[idx] ?? 0;
        const g = data[idx + 1] ?? 0;
        const b = data[idx + 2] ?? 0;
        sampled++;
        if (r <= 34 && g <= 34 && b <= 34) {
          darkCount++;
        } else if (r >= 242 && g >= 242 && b >= 242) {
          whiteCount++;
        }
      }
      if (sampled === 0) return false;
      return darkCount / sampled >= 0.94 || whiteCount / sampled >= 0.96;
    };

    const isBarCol = (x: number, yStart: number, yEnd: number): boolean => {
      let sampled = 0;
      let darkCount = 0;
      let whiteCount = 0;
      for (let y = yStart; y <= yEnd; y += stepY) {
        const idx = (y * width + x) * channels;
        const r = data[idx] ?? 0;
        const g = data[idx + 1] ?? 0;
        const b = data[idx + 2] ?? 0;
        sampled++;
        if (r <= 34 && g <= 34 && b <= 34) {
          darkCount++;
        } else if (r >= 242 && g >= 242 && b >= 242) {
          whiteCount++;
        }
      }
      if (sampled === 0) return false;
      return darkCount / sampled >= 0.94 || whiteCount / sampled >= 0.96;
    };

    // Batas aman potong: maksimal 35% atas/bawah & 30% kiri/kanan agar produk gelap asli aman
    const maxCropY = Math.floor(height * 0.35);
    let top = 0;
    while (top < maxCropY && isBarRow(top)) top++;

    let bottom = height - 1;
    while (
      bottom > height - 1 - maxCropY &&
      bottom > top &&
      isBarRow(bottom)
    ) {
      bottom--;
    }

    const maxCropX = Math.floor(width * 0.3);
    let left = 0;
    while (left < maxCropX && isBarCol(left, top, bottom)) left++;

    let right = width - 1;
    while (
      right > width - 1 - maxCropX &&
      right > left &&
      isBarCol(right, top, bottom)
    ) {
      right--;
    }

    const cropWidth = right - left + 1;
    const cropHeight = bottom - top + 1;
    const hasMeaningfulCrop =
      top >= 4 ||
      height - 1 - bottom >= 4 ||
      left >= 4 ||
      width - 1 - right >= 4;
    const shouldCrop =
      hasMeaningfulCrop &&
      cropWidth >= Math.floor(width * 0.35) &&
      cropHeight >= Math.floor(height * 0.25);

    const basePipe = sharp(data, {
      raw: { width, height, channels },
    });

    const jpegBuf = await (shouldCrop
      ? basePipe.extract({
          left,
          top,
          width: cropWidth,
          height: cropHeight,
        })
      : basePipe
    )
      .resize(416, 416, {
        fit: "contain",
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      })
      .jpeg({ quality: 86, progressive: false })
      .toBuffer();

    return {
      dataUri: `data:image/jpeg;base64,${jpegBuf.toString("base64")}`,
      cropped: shouldCrop,
      dims: shouldCrop
        ? `${width}x${height}->${cropWidth}x${cropHeight}`
        : `${width}x${height}`,
    };
  } catch (err) {
    console.error("[go/og] Gagal konversi/crop gambar dengan sharp:", err);
    return null;
  }
}

async function finalizeOgPngResponse(
  imgRes: ImageResponse,
  responseHeaders: Record<string, string>
): Promise<NextResponse> {
  try {
    const rawBuf = Buffer.from(await imgRes.arrayBuffer());
    let finalBytes = new Uint8Array(rawBuf);
    let compressed = false;
    try {
      const optBuf = await sharp(rawBuf)
        .png({
          palette: true,
          quality: 80,
          effort: 7,
          compressionLevel: 9,
        })
        .toBuffer();
      if (
        optBuf.byteLength > 1024 &&
        optBuf.byteLength < rawBuf.byteLength &&
        optBuf[0] === 0x89 &&
        optBuf[1] === 0x50 &&
        optBuf[2] === 0x4e &&
        optBuf[3] === 0x47
      ) {
        finalBytes = new Uint8Array(optBuf);
        compressed = true;
      }
    } catch (optErr) {
      console.error("[go/og] Kompresi PNG palet dilewati:", optErr);
    }
    const outAb = new ArrayBuffer(finalBytes.byteLength);
    new Uint8Array(outAb).set(finalBytes);
    return new NextResponse(outAb, {
      status: 200,
      headers: {
        ...responseHeaders,
        "Content-Type": "image/png",
        "Content-Length": String(finalBytes.byteLength),
        "X-OG-Raw-Bytes": String(rawBuf.byteLength),
        "X-OG-Final-Bytes": String(finalBytes.byteLength),
        "X-OG-Compressed": compressed ? "1" : "0",
      },
    });
  } catch (err) {
    console.error("[go/og] Gagal membaca buffer ImageResponse:", err);
    return new NextResponse(imgRes.body, {
      status: 200,
      headers: {
        ...responseHeaders,
        "Content-Type": "image/png",
      },
    });
  }
}

async function renderPngBanner(
  title: string,
  store: string,
  price?: number | null,
  photo?: NormalizedPhotoResult | null
) {
  const safeTitle = truncateText(
    dedupeTitle(title || "Rekomendasi Produk"),
    photo ? 72 : 84
  );
  const safeStore = truncateText(store || "Shopee", 24);
  const priceLine =
    price && price > 0
      ? `Kisaran Rp ${Number(price).toLocaleString("id-ID")}`
      : "Cek Harga Promo & Ulasan Resmi";

  const responseHeaders: Record<string, string> = {
    "Cache-Control": OG_CACHE_CONTROL,
    "X-Content-Type-Options": "nosniff",
    "X-OG-Has-Photo": photo ? "1" : "0",
    "X-OG-Cropped": photo?.cropped ? "1" : "0",
    "X-OG-Dims": photo?.dims || "none",
  };

  if (photo) {
    const imgRes = new ImageResponse(
      React.createElement(
        "div",
        {
          style: {
            width: "1200px",
            height: "630px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "linear-gradient(135deg, #060911 0%, #0f172a 55%, #172033 100%)",
            color: "#ffffff",
          },
        },
        React.createElement(
          "div",
          {
            style: {
              width: "900px",
              height: "510px",
              display: "flex",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              background: "linear-gradient(135deg, #0b1222 0%, #162238 100%)",
              border: "6px solid #f59e0b",
              borderRadius: "32px",
              padding: "36px",
            },
          },
          React.createElement(
            "div",
            {
              style: {
                width: "356px",
                height: "356px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#ffffff",
                borderRadius: "24px",
                padding: "14px",
                flexShrink: 0,
              },
            },
            React.createElement("img", {
              src: photo.dataUri,
              width: 328,
              height: 328,
              style: {
                width: "328px",
                height: "328px",
                objectFit: "contain",
                borderRadius: "16px",
              },
            })
          ),
          React.createElement(
            "div",
            {
              style: {
                width: "428px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                marginLeft: "32px",
              },
            },
            React.createElement(
              "div",
              {
                style: {
                  display: "flex",
                  alignItems: "center",
                  alignSelf: "flex-start",
                  backgroundColor: "rgba(245, 158, 11, 0.22)",
                  border: "2px solid rgba(251, 191, 36, 0.85)",
                  borderRadius: "999px",
                  padding: "7px 18px",
                  fontSize: "20px",
                  fontWeight: "bold",
                  color: "#fde68a",
                  letterSpacing: "1.4px",
                  textTransform: "uppercase",
                  marginBottom: "16px",
                },
              },
              `RESMI ${safeStore}`
            ),
            React.createElement(
              "div",
              {
                style: {
                  display: "flex",
                  width: "428px",
                  fontSize: "34px",
                  fontWeight: "bold",
                  lineHeight: 1.2,
                  color: "#ffffff",
                  marginBottom: "16px",
                },
              },
              safeTitle
            ),
            React.createElement(
              "div",
              {
                style: {
                  display: "flex",
                  alignItems: "center",
                  alignSelf: "flex-start",
                  maxWidth: "428px",
                  backgroundColor: "rgba(16, 185, 129, 0.16)",
                  border: "2px solid rgba(52, 211, 153, 0.45)",
                  borderRadius: "12px",
                  padding: "6px 14px",
                  fontSize: "28px",
                  fontWeight: "bold",
                  color: "#6ee7b7",
                  marginBottom: "14px",
                },
              },
              priceLine
            ),
            React.createElement(
              "div",
              {
                style: {
                  display: "flex",
                  width: "428px",
                  fontSize: "20px",
                  fontWeight: "bold",
                  color: "#e2e8f0",
                },
              },
              "Cek Promo & Checkout Resmi"
            )
          )
        )
      ),
      {
        width: 1200,
        height: 630,
        headers: responseHeaders,
      }
    );
    return await finalizeOgPngResponse(imgRes, responseHeaders);
  }

  const fallbackRes = new ImageResponse(
    React.createElement(
      "div",
      {
        style: {
          width: "1200px",
          height: "630px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #060911 0%, #0f172a 55%, #172033 100%)",
          color: "#ffffff",
        },
      },
      React.createElement(
        "div",
        {
          style: {
            width: "900px",
            height: "510px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            background: "linear-gradient(135deg, #0b1222 0%, #1e293b 100%)",
            border: "6px solid #f59e0b",
            borderRadius: "32px",
            padding: "44px 56px",
            textAlign: "center",
          },
        },
        React.createElement(
          "div",
          {
            style: {
              display: "flex",
              fontSize: "22px",
              fontWeight: "bold",
              color: "#fbbf24",
              marginBottom: "18px",
              letterSpacing: "1.8px",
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
              fontSize: "40px",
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
              fontSize: "27px",
              fontWeight: "bold",
              color: "#34d399",
            },
          },
          priceLine
        )
      )
    ),
    {
      width: 1200,
      height: 630,
      headers: responseHeaders,
    }
  );
  return await finalizeOgPngResponse(fallbackRes, responseHeaders);
}

export async function HEAD() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": OG_CACHE_CONTROL,
      "X-Content-Type-Options": "nosniff",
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

  const photo = await fetchAndNormalizePhoto(rawImage);
  return renderPngBanner(prodName, prodStore, prodPrice, photo);
}