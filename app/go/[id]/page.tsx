import type { Metadata } from "next";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import GoRedirectClient from "../../../src/components/GoRedirectClient";

export const dynamic = "force-dynamic";

const CLICK_MILESTONES = [10, 25, 50, 100, 250, 500];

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

function isPreviewBot(userAgent: string): boolean {
  return /whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|slackbot|linkedinbot|discordbot|pinterest|googlebot|bingbot/i.test(
    userAgent
  );
}

function buildHookDescription(rawDesc?: string | null, store = "Shopee"): string {
  const cleaned = (rawDesc || "").replace(/\s+/g, " ").trim();
  if (cleaned.length >= 20) {
    const short = cleaned.length > 105 ? `${cleaned.slice(0, 102).trim()}...` : cleaned;
    return `${short} - Klik untuk cek harga promo & stok resmi ${store}!`;
  }
  return `Stok terbatas & ada promo aktif! Klik link ini untuk lihat detail, ulasan asli, dan checkout resmi di ${store}.`;
}

async function notifyTelegramMilestone(
  supabase: ReturnType<typeof getSupabaseServerClient>,
  product: { id: number; name?: string | null; user_id?: string | null; marketplace?: string | null },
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
      `🔥 *MILESTONE KLIK!*\n\n` +
      `Produk: *${product.name || `Produk #${product.id}`}*\n` +
      `Toko: ${product.marketplace || "Shopee"}\n` +
      `Sumber terakhir: \`${clickSource}\`\n` +
      `Total: *${newClickCount} klik*\n\n` +
      `💡 Produk ini sedang diminati! Segera ulangi share di WA/FB atau pasang paling atas di Bio Link.`;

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
  const rawSiteUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  const matchedUrl = rawSiteUrl.match(/https?:\/\/[a-zA-Z0-9.-]+/);
  const baseUrl = matchedUrl
    ? matchedUrl[0].replace(/\/$/, "")
    : "https://kau-affiliate-center.vercel.app";

  if (!Number.isFinite(productId) || productId <= 0) {
    return { title: "Rekomendasi Produk Pilihan" };
  }

  const supabase = getSupabaseServerClient();
  const { data: product } = supabase
    ? await supabase
        .from("products")
        .select("id, name, marketplace, description, video_url, image_url")
        .eq("id", productId)
        .maybeSingle()
    : { data: null };

  const store = String(product?.marketplace || "Shopee");
  const title = product?.name
    ? `${product.name} - Resmi ${store}`
    : `Cek Promo & Voucher Resmi ${store}`;
  const description = buildHookDescription(product?.description, store);

  // Gunakan image_url langsung sebagai prioritas agar tidak timeout di scraper WhatsApp,
  // fallback ke endpoint generator /go/og/[id]
  const directImageUrl =
    typeof product?.image_url === "string" && product.image_url.startsWith("https://")
      ? product.image_url
      : null;
  const ogImageUrl = directImageUrl || `${baseUrl}/go/og/${productId}`;

  const videoUrl =
    typeof product?.video_url === "string" && product.video_url.startsWith("http")
      ? product.video_url
      : null;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${baseUrl}/go/${productId}`,
      siteName: `Resmi ${store} • KAU Affiliate`,
      type: "website",
      images: [
        {
          url: ogImageUrl,
          secureUrl: ogImageUrl,
          width: 1200,
          height: 630,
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

  const { data: product } = await supabase
    .from("products")
    .select("id, user_id, name, marketplace, image_url, video_url, price, affiliate_url, click_count")
    .eq("id", productId)
    .maybeSingle();

  if (!product || !product.affiliate_url) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#020617] p-6 text-center text-white">
        <p className="text-sm">Produk sedang tidak tersedia atau link belum diisi.</p>
      </div>
    );
  }

  // Kecualikan bot/crawler preview (WhatsApp, FB, Telegram, dll.) dari hitungan klik
  const reqHeaders = await headers();
  const userAgent = reqHeaders.get("user-agent") || "";
  if (!isPreviewBot(userAgent)) {
    const newClickCount = Number(product.click_count || 0) + 1;

    await supabase
      .from("products")
      .update({ click_count: newClickCount })
      .eq("id", productId);

    try {
      await supabase.from("clicks").insert({
        product_id: productId,
        source: clickSource,
      });
    } catch {
      // Abaikan jika tabel clicks belum ada / skema berbeda
    }

    // Kirim notifikasi ke Telegram jika tepat menyentuh milestone klik (10, 25, 50, dst.)
    await notifyTelegramMilestone(supabase, product, newClickCount, clickSource);
  }

  return (
    <GoRedirectClient
      productName={String(product.name || "Produk Pilihan")}
      marketplace={String(product.marketplace || "Shopee")}
      imageUrl={product.image_url ? String(product.image_url) : null}
      videoUrl={product.video_url ? String(product.video_url) : null}
      price={typeof product.price === "number" ? product.price : null}
      targetUrl={String(product.affiliate_url)}
      redirectDelayMs={1000}
    />
  );
}