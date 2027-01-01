import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { OG_IMAGE_VERSION } from "../../../../src/lib/og-config";

export const dynamic = "force-dynamic";

const DEFAULT_SITE_URL = "https://kau-affiliate-center.vercel.app";
const CACHE_OK =
  "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";
const CACHE_MISS = "public, max-age=30, s-maxage=60";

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
  const cleanStore = store.trim() || "Shopee";
  const suffix = ` - Resmi ${cleanStore}`;
  const clean = dedupeTitle(rawName || "");
  if (!clean) return `Cek Promo & Voucher Resmi ${cleanStore}`;
  const maxNameLen = Math.max(24, 90 - suffix.length);
  let shortName = clean;
  if (clean.length > maxNameLen) {
    const sliced = clean.slice(0, Math.max(1, maxNameLen - 3));
    const lastSpace = sliced.lastIndexOf(" ");
    const cut =
      lastSpace > Math.floor(maxNameLen * 0.55)
        ? sliced.slice(0, lastSpace)
        : sliced;
    shortName = `${cut.replace(/[\s\-\u2013\u2014\u2022,:;|/.]+$/g, "").trim() || sliced.trim()}...`;
  }
  return `${shortName.trim()}${suffix}`;
}

function buildHookDescription(
  rawDesc?: string | null,
  store = "Shopee"
): string {
  const cleanStore = store.trim() || "Shopee";
  const cleaned = fixMojibake(rawDesc || "")
    .replace(/\s+/g, " ")
    .replace(/[\s|]+$/g, "")
    .trim();
  if (cleaned.length >= 20) {
    const short =
      cleaned.length > 105 ? `${cleaned.slice(0, 102).trim()}...` : cleaned;
    return `${short} - Klik untuk cek harga promo & stok resmi ${cleanStore}!`;
  }
  return `Stok terbatas & ada promo aktif! Klik link ini untuk lihat detail, ulasan asli, dan checkout resmi di ${cleanStore}.`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildHtml(params: {
  title: string;
  description: string;
  canonicalUrl: string;
  store: string;
  ogImageUrl: string;
  videoUrl?: string | null;
}): string {
  const safeTitle = escapeHtml(params.title);
  const safeDesc = escapeHtml(params.description);
  const safeCanonical = escapeHtml(params.canonicalUrl);
  const safeStore = escapeHtml(params.store);
  const safeOgImage = escapeHtml(params.ogImageUrl);
  const videoTag =
    params.videoUrl && /^https?:\/\//i.test(params.videoUrl)
      ? `<meta property="og:video" content="${escapeHtml(params.videoUrl)}" />\n<meta property="og:video:type" content="video/mp4" />`
      : "";

  return [
    "<!DOCTYPE html>",
    '<html lang="id">',
    "<head>",
    '<meta charset="utf-8" />',
    `<title>${safeTitle}</title>`,
    `<meta name="description" content="${safeDesc}" />`,
    `<meta property="og:title" content="${safeTitle}" />`,
    `<meta property="og:description" content="${safeDesc}" />`,
    `<meta property="og:url" content="${safeCanonical}" />`,
    `<meta property="og:site_name" content="Resmi ${safeStore} \u2022 KAU Affiliate" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:image" content="${safeOgImage}" />`,
    `<meta property="og:image:secure_url" content="${safeOgImage}" />`,
    '<meta property="og:image:type" content="image/png" />',
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${safeTitle}" />`,
    videoTag,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    `<meta name="twitter:image" content="${safeOgImage}" />`,
    `<link rel="canonical" href="${safeCanonical}" />`,
    "</head>",
    `<body><a href="${safeCanonical}">${safeTitle}</a></body>`,
    "</html>",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function HEAD() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": CACHE_OK,
      "X-Content-Type-Options": "nosniff",
      "X-Go-Preview": "edge-lite",
    },
  });
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const productId = parseProductId(id);
  const baseUrl = resolveBaseUrl(req.headers);

  if (!Number.isFinite(productId) || productId <= 0) {
    const html = buildHtml({
      title: "Rekomendasi Produk Pilihan",
      description: "Lihat rekomendasi produk resmi pilihan KAU Affiliate.",
      canonicalUrl: baseUrl,
      store: "Shopee",
      ogImageUrl: `${baseUrl}/go/og/0.png?v=${OG_IMAGE_VERSION}`,
    });
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": CACHE_MISS,
        "X-Content-Type-Options": "nosniff",
        "X-Go-Preview": "edge-lite-invalid",
      },
    });
  }

  const canonicalUrl = `${baseUrl}/go/${productId}`;
  const ogImageUrl = `${baseUrl}/go/og/${productId}.png?v=${OG_IMAGE_VERSION}`;
  const supabase = getSupabaseServerClient();

  if (!supabase) {
    const html = buildHtml({
      title: formatMetaTitle(null, "Shopee"),
      description: buildHookDescription(null, "Shopee"),
      canonicalUrl,
      store: "Shopee",
      ogImageUrl,
    });
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": CACHE_MISS,
        "X-Content-Type-Options": "nosniff",
        "X-Go-Preview": "edge-lite-nodb",
      },
    });
  }

  const { data: product, error } = await supabase
    .from("products")
    .select("id, name, marketplace, description, video_url")
    .eq("id", productId)
    .maybeSingle();

  const store = fixMojibake(String(product?.marketplace || "Shopee")).trim() || "Shopee";
  const title = formatMetaTitle(product?.name, store);
  const description = buildHookDescription(product?.description, store);
  const videoUrl =
    typeof product?.video_url === "string" ? product.video_url.trim() : null;

  const html = buildHtml({
    title,
    description,
    canonicalUrl,
    store,
    ogImageUrl,
    videoUrl,
  });

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": !error && product ? CACHE_OK : CACHE_MISS,
      "X-Content-Type-Options": "nosniff",
      "X-Go-Preview": !error && product ? "edge-lite" : "edge-lite-miss",
    },
  });
}
