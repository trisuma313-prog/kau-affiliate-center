import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

interface GoProductRecord {
  id: number;
  name: string;
  category: string | null;
  marketplace: string | null;
  description: string | null;
  image_url: string | null;
  price: number | null;
  status?: string | null;
  source_links?: Record<string, unknown> | null;
  affiliate_url?: string | null;
  url?: string | null;
  link?: string | null;
  product_url?: string | null;
  target_url?: string | null;
  shopee_url?: string | null;
}

function parseProductId(rawId: string): number {
  const match = rawId.trim().match(/^(\d+)/);
  if (!match?.[1]) return NaN;
  return Number(match[1]);
}

function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed.startsWith("https://") || trimmed.startsWith("http://");
}

function isPreviewBot(userAgent: string): boolean {
  return /whatsapp|facebookexternalhit|facebot|telegrambot|twitterbot|linkedinbot|slackbot|discordbot|googlebot|bingbot|crawler|spider|preview/i.test(
    userAgent
  );
}

function getSupabaseServerClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Prioritaskan SERVICE_ROLE_KEY di server agar insert clicks tidak terblokir RLS
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) return null;

  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });
}

async function fetchProductById(productId: number): Promise<GoProductRecord | null> {
  if (!Number.isFinite(productId) || productId <= 0) return null;
  const supabase = getSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", productId)
    .maybeSingle();

  if (error || !data) return null;
  return data as GoProductRecord;
}

function resolveDestinationUrl(
  product: GoProductRecord,
  src: string
): string | null {
  const sourceLinks =
    product.source_links && typeof product.source_links === "object"
      ? product.source_links
      : {};

  const candidates = [
    sourceLinks[src],
    product.affiliate_url,
    product.url,
    product.link,
    product.product_url,
    product.target_url,
    product.shopee_url,
  ];

  return candidates.find(isValidHttpUrl)?.trim() ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const productId = parseProductId(id);
  const product = await fetchProductById(productId);
  const baseUrl = "https://kau-affiliate-center.vercel.app";

  if (!product) {
    return {
      title: "Rekomendasi Produk Pilihan • KAU Affiliate Center",
      description:
        "Lihat detail produk pilihan, kisaran harga, dan promo resmi marketplace.",
    };
  }

  const store = (product.marketplace || "Shopee").trim();
  const priceTag =
    product.price && product.price > 0
      ? ` — Rp ${product.price.toLocaleString("id-ID")}`
      : "";
  const title = `${product.name}${priceTag} (${store})`;
  const description =
    product.description?.trim() ||
    `Cek detail, ulasan pembeli, dan harga terbaru ${product.name} langsung di halaman resmi ${store}.`;

  // Semua gambar (baik URL eksternal maupun Base64) dilewatkan ke /api/og/[id]
  const ogImageUrl = `${baseUrl}/api/og/${product.id}`;
  const ogImages = product.image_url?.trim()
    ? [
        {
          url: ogImageUrl,
          secureUrl: ogImageUrl,
          width: 800,
          height: 800,
          alt: product.name,
        },
      ]
    : undefined;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `${baseUrl}/go/${product.id}`,
      type: "website",
      siteName: `${store} • KAU Affiliate Center`,
      images: ogImages,
    },
    twitter: {
      card: ogImages ? "summary_large_image" : "summary",
      title,
      description,
      images: ogImages?.map((img) => img.url),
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
  const resolvedSearch = await searchParams;
  const productId = parseProductId(id);

  if (!Number.isFinite(productId) || productId <= 0) {
    redirect("/");
  }

  const product = await fetchProductById(productId);
  if (!product) {
    redirect("/");
  }

  const statusVal = String(product.status ?? "active")
    .trim()
    .toLowerCase();
  if (statusVal && statusVal !== "active" && statusVal !== "aktif") {
    redirect("/");
  }

  const src = resolvedSearch?.src?.trim().toLowerCase() || "direct";
  const destinationUrl = resolveDestinationUrl(product, src);

  if (!destinationUrl) {
    redirect("/");
  }

  const headersList = await headers();
  const userAgent = headersList.get("user-agent") || "";
  const botRequest = isPreviewBot(userAgent);

  // Catat klik hanya untuk pengunjung manusia (abaikan bot preview WA/FB/TG)
  if (!botRequest) {
    const supabase = getSupabaseServerClient();
    if (supabase) {
      const { error: clickError } = await supabase.from("clicks").insert({
        product_id: productId,
        source: src,
      });
      if (clickError) {
        console.error("[KAU-Pantau] Gagal mencatat klik:", clickError.message);
      }
    }
  }

  const store = (product.marketplace || "Shopee").trim();
  const hasPreviewImage = Boolean(product.image_url?.trim());

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#05070f] px-4 py-10 text-slate-100">
      {/* Redirect otomatis HANYA untuk manusia, bukan crawler WhatsApp/Facebook */}
      {!botRequest && (
        <>
          <meta httpEquiv="refresh" content={`1;url=${destinationUrl}`} />
          <script
            dangerouslySetInnerHTML={{
              __html: `setTimeout(function(){ window.location.replace(${JSON.stringify(
                destinationUrl
              )}); }, 900);`,
            }}
          />
        </>
      )}

      <div className="w-full max-w-md space-y-5 rounded-3xl border border-slate-800 bg-slate-900/80 p-6 text-center shadow-2xl">
        <span className="inline-flex items-center rounded-full border border-orange-500/30 bg-orange-500/15 px-3 py-1 text-xs font-semibold text-orange-300">
          Halaman Resmi {store}
        </span>

        {hasPreviewImage && (
          <div className="mx-auto aspect-square w-48 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/og/${product.id}`}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-white">{product.name}</h1>
          {product.price && product.price > 0 ? (
            <p className="text-sm font-semibold text-amber-300">
              Kisaran harga: Rp {product.price.toLocaleString("id-ID")}
            </p>
          ) : null}
          {product.description ? (
            <p className="line-clamp-3 text-xs leading-relaxed text-slate-400">
              {product.description}
            </p>
          ) : null}
        </div>

        <p className="text-xs text-slate-400">
          Sedang mengarahkan ke halaman resmi {store}...
        </p>

        <a
          href={destinationUrl}
          rel="noopener noreferrer"
          className="inline-flex w-full items-center justify-center rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-orange-400"
        >
          Lanjut ke {store} →
        </a>
      </div>
    </main>
  );
}