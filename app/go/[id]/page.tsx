import type { Metadata } from "next";
import { cache } from "react";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import GoRedirectClient from "../../../src/components/GoRedirectClient";
import { OG_IMAGE_VERSION } from "../../../src/lib/og-config";

export const dynamic = "force-dynamic";

const DEFAULT_SITE_URL = "https://kau-affiliate-center.vercel.app";
const CLICK_MILESTONES = [10, 25, 50, 100, 250, 500];

function parseProductId(rawId: string): number {
  const match = rawId.trim().match(/^(\d+)/);
  if (!match?.[1]) return NaN;
  return Number(match[1]);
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
      "id, user_id, name, marketplace, description, image_url, video_url, price, affiliate_url, click_count"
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

function isPrefetchRequest(reqHeaders: Headers): boolean {
  const candidates = [
    reqHeaders.get("purpose"),
    reqHeaders.get("sec-purpose"),
    reqHeaders.get("x-purpose"),
    reqHeaders.get("x-moz"),
    reqHeaders.get("next-router-prefetch"),
    reqHeaders.get("x-middleware-prefetch"),
  ];
  return candidates.some((val) =>
    val ? /prefetch|preview|1/i.test(val) : false
  );
}

function isPreviewBot(userAgent: string): boolean {
  const ua = userAgent.trim();
  if (!ua) return false;

  if (
    /facebookexternalhit|facebookplatform|facebot|meta-externalagent|meta-externalfetcher|twitterbot|telegrambot|slackbot|linkedinbot|discordbot|pinterest|googlebot|bingbot|applebot|embedly|vkshare|qwantify|skypeuripreview|crawler|spider|headlesschrome|curl\/|wget\/|python-requests|go-http-client/i.test(
      ua
    )
  ) {
    return true;
  }

  if (/whatsapp/i.test(ua)) {
    const looksLikeRealMobileBrowser =
      /(applewebkit|chrome\/|crios\/|fxios\/|safari\/)/i.test(ua) &&
      /(mobile|android|iphone|ipad)/i.test(ua);
    return !looksLikeRealMobileBrowser;
  }

  return false;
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
  store = "Shopee"
): string {
  const cleaned = fixMojibake(rawDesc || "").replace(/\s+/g, " ").replace(/[\s|]+$/g, "").trim();
  if (cleaned.length >= 20) {
    const short =
      cleaned.length > 105 ? `${cleaned.slice(0, 102).trim()}...` : cleaned;
    return `${short} - Klik untuk cek harga promo & stok resmi ${store}!`;
  }
  return `Stok terbatas & ada promo aktif! Klik link ini untuk lihat detail, ulasan asli, dan checkout resmi di ${store}.`;
}

async function incrementClickCountSafe(
  supabase: NonNullable<ReturnType<typeof getSupabaseServerClient>>,
  productId: number,
  initialCount: number | null
): Promise<number | null> {
  const usingServiceRole = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  let expectedCount: number | null = initialCount;

  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      const { data: latest, error: readErr } = await supabase
        .from("products")
        .select("click_count")
        .eq("id", productId)
        .maybeSingle();

      if (readErr) {
        console.error("[go/click] Gagal baca ulang click_count:", {
          productId,
          message: readErr.message,
          code: readErr.code,
          usingServiceRole,
        });
        return null;
      }
      expectedCount =
        typeof latest?.click_count === "number" ? latest.click_count : null;
    }

    const nextCount = Number(expectedCount ?? 0) + 1;
    const baseQuery = supabase
      .from("products")
      .update({ click_count: nextCount })
      .eq("id", productId);

    const guardedQuery =
      expectedCount === null
        ? baseQuery.is("click_count", null)
        : baseQuery.eq("click_count", expectedCount);

    const { data: updatedRows, error: updateErr } =
      await guardedQuery.select("click_count");

    if (updateErr) {
      console.error("[go/click] Gagal update click_count:", {
        productId,
        message: updateErr.message,
        code: updateErr.code,
        usingServiceRole,
      });
      return null;
    }

    if (Array.isArray(updatedRows) && updatedRows.length > 0) {
      return nextCount;
    }
  }

  console.warn("[go/click] 0 baris terupdate (cek RLS / race condition):", {
    productId,
    usingServiceRole,
  });
  return null;
}

async function notifyTelegramMilestone(
  supabase: ReturnType<typeof getSupabaseServerClient>,
  product: {
    id: number;
    name?: string | null;
    user_id?: string | null;
    marketplace?: string | null;
  },
  newClickCount: number,
  clickSource: string
) {
  if (!supabase || !CLICK_MILESTONES.includes(newClickCount)) return;
  const botToken = process.env.BOT_TOKEN;
  if (!botToken || !product.user_id) return;

  try {
    const { data: settings } = await supabase
      .from("user_settings")
      .select("telegram_chat_id")
      .eq("user_id", product.user_id)
      .maybeSingle();

    const chatId = settings?.telegram_chat_id;
    if (!chatId) return;

    const text =
      `\u{1F525} *MILESTONE KLIK!*\n\n` +
      `Produk: *${product.name || `Produk #${product.id}`}*\n` +
      `Toko: ${product.marketplace || "Shopee"}\n` +
      `Sumber terakhir: \`${clickSource}\`\n` +
      `Total: *${newClickCount} klik*\n\n` +
      `\u{1F4A1} Produk ini sedang diminati! Segera ulangi share di WA/FB atau pasang paling atas di Bio Link.`;

    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "Markdown",
      }),
    });
  } catch (err) {
    console.error("Gagal kirim notifikasi milestone Telegram:", err);
  }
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
  const description = buildHookDescription(product?.description, store);
  const ogImageUrl = `${baseUrl}/go/og/${productId}.png?v=${OG_IMAGE_VERSION}`;

  const videoUrl =
    typeof product?.video_url === "string" &&
    product.video_url.startsWith("http")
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
  const clickSource = (sp?.src || "wa").toLowerCase().slice(0, 30);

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

  if (!product || !product.affiliate_url) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#020617] p-6 text-center text-white">
        <p className="text-sm">
          Produk sedang tidak tersedia atau link belum diisi.
        </p>
      </div>
    );
  }

  const reqHeaders = await headers();
  const userAgent = reqHeaders.get("user-agent") || "";
  const usingServiceRole = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!isPreviewBot(userAgent) && !isPrefetchRequest(reqHeaders)) {
    const initialCount =
      typeof product.click_count === "number" ? product.click_count : null;

    const [updatedClickCount, clickInsertRes] = await Promise.all([
      incrementClickCountSafe(supabase, productId, initialCount),
      supabase.from("clicks").insert({
        product_id: productId,
        source: clickSource,
      }),
    ]);

    if (clickInsertRes.error) {
      console.error("[go/click] Gagal insert tabel clicks:", {
        productId,
        message: clickInsertRes.error.message,
        code: clickInsertRes.error.code,
        usingServiceRole,
      });
    }

    if (updatedClickCount !== null) {
      await notifyTelegramMilestone(
        supabase,
        product,
        updatedClickCount,
        clickSource
      );
    }
  }

  return (
    <GoRedirectClient
      productName={fixMojibake(String(product.name || "Produk Pilihan")).replace(/[\s|]+$/g, "").trim() || "Produk Pilihan"}
      marketplace={String(product.marketplace || "Shopee")}
      imageUrl={product.image_url ? String(product.image_url) : null}
      videoUrl={product.video_url ? String(product.video_url) : null}
      price={typeof product.price === "number" ? product.price : null}
      targetUrl={String(product.affiliate_url)}
      redirectDelayMs={1000}
    />
  );
}