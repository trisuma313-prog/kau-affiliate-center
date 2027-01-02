import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CLICK_MILESTONES = [10, 25, 50, 100, 250, 500];
const DEDUP_WINDOW_MS = 30_000;

const g = globalThis as unknown as { __kauClickDedup?: Map<string, number> };
const dedupMap = g.__kauClickDedup ?? new Map<string, number>();
g.__kauClickDedup = dedupMap;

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

function isPreviewBot(userAgent: string): boolean {
  const ua = userAgent.trim();
  if (!ua) return false;

  if (
    /facebookexternalhit|facebookplatform|facebot|meta-externalagent|meta-externalfetcher|twitterbot|telegrambot|slackbot|linkedinbot|discordbot|pinterest|googlebot|bingbot|bingpreview|applebot|bytespider|embedly|vkshare|qwantify|skypeuripreview|crawler|spider|headlesschrome|curl\/|wget\/|python-requests|go-http-client/i.test(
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

function isSameOriginAllowed(req: NextRequest): boolean {
  const secFetchSite = (req.headers.get("sec-fetch-site") || "").toLowerCase();
  if (secFetchSite === "cross-site") return false;

  const origin = (req.headers.get("origin") || "").trim();
  if (!origin || origin === "null") return true;

  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost = (
      req.headers.get("x-forwarded-host") ||
      req.headers.get("host") ||
      ""
    )
      .split(",")[0]
      .trim()
      .toLowerCase();
    if (forwardedHost && originHost === forwardedHost) return true;

    const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
    const envMatch = rawSiteUrl.match(/https?:\/\/([a-zA-Z0-9.-]+(?::\d+)?)/);
    if (envMatch?.[1] && originHost === envMatch[1].toLowerCase()) return true;

    return false;
  } catch {
    return false;
  }
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function shouldDedupe(key: string): boolean {
  const now = Date.now();
  if (dedupMap.size > 1500) {
    for (const [k, ts] of dedupMap.entries()) {
      if (now - ts >= DEDUP_WINDOW_MS) dedupMap.delete(k);
    }
  }
  const prev = dedupMap.get(key);
  if (prev && now - prev < DEDUP_WINDOW_MS) return true;
  dedupMap.set(key, now);
  return false;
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
        console.error("[track-click] Gagal baca ulang click_count:", {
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
      console.error("[track-click] Gagal update click_count:", {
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

  console.warn("[track-click] 0 baris terupdate (cek RLS / race condition):", {
    productId,
    usingServiceRole,
  });
  return null;
}

async function notifyTelegramMilestone(
  supabase: NonNullable<ReturnType<typeof getSupabaseServerClient>>,
  product: {
    id: number;
    name?: string | null;
    user_id?: string | null;
    marketplace?: string | null;
  },
  newClickCount: number,
  clickSource: string
) {
  if (!CLICK_MILESTONES.includes(newClickCount)) return;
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
    console.error("[track-click] Gagal kirim milestone Telegram:", err);
  }
}

export async function POST(req: NextRequest) {
  if (!isSameOriginAllowed(req)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  const userAgent = req.headers.get("user-agent") || "";
  if (isPreviewBot(userAgent)) {
    return NextResponse.json({ ok: true, ignored: "bot" });
  }

  let body: { productId?: unknown; source?: unknown } | null = null;
  try {
    body = (await req.json()) as { productId?: unknown; source?: unknown } | null;
  } catch {
    return NextResponse.json({ ok: false, error: "Body tidak valid." }, { status: 400 });
  }

  const productId = Number(body?.productId);
  if (!Number.isInteger(productId) || productId <= 0) {
    return NextResponse.json({ ok: false, error: "productId tidak valid." }, { status: 400 });
  }

  const rawSource = typeof body?.source === "string" ? body.source : "wa";
  const clickSource =
    rawSource.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 30) || "wa";

  const ip = getClientIp(req);
  const dedupKey = createHash("sha256")
    .update(`${productId}|${ip}|${userAgent}`)
    .digest("hex")
    .slice(0, 24);

  if (shouldDedupe(dedupKey)) {
    return NextResponse.json({ ok: true, deduped: true });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ ok: false, error: "DB belum terkonfigurasi." }, { status: 500 });
  }

  const { data: product, error: prodErr } = await supabase
    .from("products")
    .select("id, user_id, name, marketplace, click_count")
    .eq("id", productId)
    .maybeSingle();

  if (prodErr || !product) {
    return NextResponse.json({ ok: false, error: "Produk tidak ditemukan." }, { status: 404 });
  }

  const initialCount =
    typeof product.click_count === "number" ? product.click_count : null;
  const usingServiceRole = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  const [updatedClickCount, clickInsertRes] = await Promise.all([
    incrementClickCountSafe(supabase, productId, initialCount),
    supabase.from("clicks").insert({
      product_id: productId,
      source: clickSource,
    }),
  ]);

  if (clickInsertRes.error) {
    console.error("[track-click] Gagal insert tabel clicks:", {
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

  return NextResponse.json({
    ok: true,
    counted: !clickInsertRes.error || updatedClickCount !== null,
  });
}