import type { Metadata } from "next";
import { cache } from "react";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import GoRedirectClient from "../../../src/components/GoRedirectClient";
import { OG_IMAGE_VERSION } from "../../../src/lib/og-config";

export const dynamic = "force-dynamic";

const DEFAULT_SITE_URL = "https://kau-affiliate-center.vercel.app";

function parseProductId(rawId: string): number {
  const match = rawId.trim().match(/^(\d+)/);
  if (!match?.[1]) return NaN;
  return Number(match[1]);
}

function isHttpUrl(val: unknown): val is string {
  return typeof val === "string" && /^https?:\/\//i.test(val.trim());
}

function sanitizeClickSource(raw?: string | null): string {
  return (
    String(raw || "wa")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 30) || "wa"
  );
}

// Ambil Custom Link resmi per kanal dari source_links (bila diisi),
// selain itu pakai affiliate_url utama secara UTUH tanpa memodifikasi URL marketplace.
function resolveTargetUrl(
  affiliateUrl: unknown,
  sourceLinks: unknown,
  clickSource: string
): string | null {
  if (
    sourceLinks &&
    typeof sourceLinks === "object" &&
    !Array.isArray(sourceLinks)
  ) {
    const map = sourceLinks as Record<string, unknown>;
    const candidate = map[clickSource];
    if (isHttpUrl(candidate)) {
      return candidate.trim();
    }
  }
  return isHttpUrl(affiliateUrl) ? affiliateUrl.trim() : null;
}

function getSupabaseServerClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseKey =
    serviceRoleKey ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) return null;
  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });
}

// Deduplikasi query produk antara generateMetadata & GoProductPage dalam 1 request
const getProductById = cache(async (productId: number) => {
  const supabase = getSupabaseServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("products")
    .select(
      "id, user_id, name, marketplace, description, image_url, video_url, price, affiliate_url, source_links, click_count"
    )
    .eq("id", productId)
    .maybeSingle();

  return data || null;
});

function resolveBaseUrl(reqHeaders: Headers): string {
  const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  const matchedEnv = rawSiteUrl.match(/https?:\/\/[a-zA-Z0-9.-]+(?::\d+)?/);
  if (matchedEnv?.[0]) {
    return matchedEnv[0].replace(/\/$/, "");
  }

  const forwardedHost = (
    reqHeaders.get("x-forwarded-host") ||
    reqHeaders.get("host") ||
    ""
  )
    .split(",")[0]
    .trim();

  if (
    forwardedHost &&
    /^[a-zA-Z0-9.-]+(?::\d+)?$/.test(forwardedHost) &&
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(forwardedHost)
  ) {
    const rawProto = (reqHeaders.get("x-forwarded-proto") || "https")
      .split(",")[0]
      .trim()
      .toLowerCase();
    const proto = rawProto === "http" ? "http" : "https";
    return `${proto}://${forwardedHost}`;
  }

  return DEFAULT_SITE_URL;
}

function fixMojibake(raw: string): string {
  return raw
    .replace(/\u0393\u00C7\u00F6/g, "\u2014")
    .replace(/\u0393\u00C7\u00F4/g, "\u2013")
    .replace(/\u0393\u00C7\u00F3/g, "\u2022")
    .replace(/\u0393\u00C7\u00D6/g, "'")
    .replace(/\u0393\u00C7\u00FF/g, "'")
    .replace(/\u0393\u00C7\u00A3/g, '"')
    .replace(/\u0393\u00C7\u00A5/g, '"')
    .replace(/\u0393\u00C7\u00AA/g, "...")
    .replace(/\u00E2\u20AC\u201D/g, "\u2014")
    .replace(/\u00E2\u20AC\u201C/g, "\u2013")
    .replace(/\u00E2\u20AC\u00A2/g, "\u2022")
    .replace(/\u00E2\u20AC\u00A6/g, "...")
    .replace(/\u00E2\u20AC\u2122/g, "'")
    .replace(/\u00E2\u20AC\u0153/g, '"')
    .replace(/\u00E2\u20AC\u009D/g, '"')
    .replace(/\uFFFD/g, "");
}

function dedupeTitle(raw: string): string {
  const clean = fixMojibake(raw)
    .replace(/\s+/g, " ")
    .replace(/[\s|,\-\u2013\u2014]+$/g, "")
    .trim();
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

function formatMetaTitle(rawName?: string | null, store = "Shopee"): string {
  const suffix = ` - Resmi ${store}`;
  const clean = dedupeTitle(rawName || "");
  if (!clean) return `Cek Promo & Voucher Resmi ${store}`;
  const maxNameLen = Math.max(24, 90 - suffix.length);
  let shortName = clean;
  if (clean.length > maxNameLen) {
    const sliced = clean.slice(0, Math.max(1, maxNameLen - 3));
    const lastSpace = sliced.lastIndexOf(" ");
    const cut =
      lastSpace > Math.floor(maxNameLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
    shortName = `${cut.replace(/[\s\-\u2013\u2014\u2022,:;|/.]+$/g, "").trim() || sliced.trim()}...`;
  }
  return `${shortName}${suffix}`;
}

function buildHookDescription(
  rawDesc?: string | null,
  store = "Shopee",
  rawName?: string | null,
  price?: number | null
): string {
  const pricePrefix =
    typeof price === "number" && Number.isFinite(price) && price > 0
      ? `Kisaran Rp ${Math.round(price).toLocaleString("id-ID")} \u2022 `
      : "";

  let cleaned = fixMojibake(rawDesc || "")
    .replace(/\s+/g, " ")
    .replace(/[\s|]+$/g, "")
    .trim();

  // Hapus pengulangan judul produk di awal deskripsi (tanpa RegExp agar aman untuk karakter [ / ])
  const nameCandidates = [dedupeTitle(rawName || ""), fixMojibake(rawName || "").replace(/\s+/g, " ").trim()]
    .filter((s) => s.length >= 6);

  for (const candidate of nameCandidates) {
    if (cleaned.toLowerCase().startsWith(candidate.toLowerCase())) {
      cleaned = cleaned
        .slice(candidate.length)
        .replace(/^[\s\-–—:|•,.;]+/, "")
        .trim();
      break;
    }
  }

  // Buang frasa pembuka template yang tidak menambah informasi di preview WA
  cleaned = cleaned
    .replace(
      /^pilihan praktis kategori [^.:;]{2,45}(?:\buntuk\b)?[\s,.:;\u2013\u2014-]*/i,
      ""
    )
    .trim();

  if (cleaned.length >= 24 && !/\.\.\.$/.test(cleaned.slice(0, 60))) {
    const maxBody = pricePrefix ? 82 : 102;
    const short =
      cleaned.length > maxBody ? `${cleaned.slice(0, maxBody - 3).trim()}...` : cleaned;
    return `${pricePrefix}${short} - Cek promo resmi ${store}!`;
  }

  return `${pricePrefix}Cek varian, ulasan pembeli asli & promo aktif resmi ${store} sebelum stok habis!`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const productId = parseProductId(id);
  const reqHeaders = await headers();
  const baseUrl = resolveBaseUrl(reqHeaders);

  if (!Number.isFinite(productId) || productId <= 0) {
    return { title: "Rekomendasi Produk Pilihan" };
  }

  const product = await getProductById(productId);
  const store = String(product?.marketplace || "Shopee");
  const title = formatMetaTitle(product?.name, store);
  const priceNum =
    typeof product?.price === "number" && Number.isFinite(product.price)
      ? product.price
      : null;
  const description = buildHookDescription(
    product?.description,
    store,
    product?.name,
    priceNum
  );
  const ogImageUrl = `${baseUrl}/go/og/${productId}.png?v=${OG_IMAGE_VERSION}`;

  const videoUrl =
    typeof product?.video_url === "string" &&
    /^https?:\/\//i.test(product.video_url)
      ? product.video_url
      : null;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${baseUrl}/go/${productId}`,
      siteName: `Resmi ${store} \u2022 KAU Affiliate`,
      type: "website",
      images: [
        {
          url: ogImageUrl,
          secureUrl: ogImageUrl,
          width: 1200,
          height: 630,
          type: "image/png",
          alt: title,
        },
      ],
      ...(videoUrl
        ? {
            videos: [
              {
                url: videoUrl,
                type: "video/mp4",
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function GoProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ src?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const clickSource = sanitizeClickSource(sp?.src);

  const productId = parseProductId(id);
  const supabase = getSupabaseServerClient();

  if (!supabase || !Number.isFinite(productId) || productId <= 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#020617] p-6 text-center text-white">
        <p className="text-sm">Link produk tidak ditemukan atau tidak valid.</p>
      </div>
    );
  }

  const product = await getProductById(productId);
  const targetUrl = product
    ? resolveTargetUrl(product.affiliate_url, product.source_links, clickSource)
    : null;

  if (!product || !targetUrl) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#020617] p-6 text-center text-white">
        <p className="text-sm">
          Produk sedang tidak tersedia atau link belum diisi.
        </p>
      </div>
    );
  }

  // Pencatatan klik dipindah ke POST /api/track-click dari GoRedirectClient
  // agar bot preview, prefetch Link, dan prerender browser tidak terbaca 2x.
  return (
    <GoRedirectClient
      productId={productId}
      clickSource={clickSource}
      productName={
        fixMojibake(String(product.name || "Produk Pilihan"))
          .replace(/[\s|]+$/g, "")
          .trim() || "Produk Pilihan"
      }
      marketplace={String(product.marketplace || "Shopee")}
      imageUrl={product.image_url ? String(product.image_url) : null}
      videoUrl={product.video_url ? String(product.video_url) : null}
      price={typeof product.price === "number" ? product.price : null}
      targetUrl={targetUrl}
      redirectDelayMs={1000}
    />
  );
}