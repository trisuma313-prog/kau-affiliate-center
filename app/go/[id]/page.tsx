import type { Metadata } from "next";
import { createClient } from "@supabase/supabase-js";
import GoRedirectClient from "../../../src/components/GoRedirectClient";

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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const productId = parseProductId(id);
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://kau-affiliate-center.vercel.app";

  if (!Number.isFinite(productId) || productId <= 0) {
    return { title: "Rekomendasi Produk Pilihan" };
  }

  const supabase = getSupabaseServerClient();
  const { data: product } = supabase
    ? await supabase
        .from("products")
        .select("id, name, marketplace, description")
        .eq("id", productId)
        .maybeSingle()
    : { data: null };

  const title = product?.name
    ? `${product.name} — Resmi ${product.marketplace || "Shopee"}`
    : "Cek Promo & Voucher Resmi Shopee";
  const description =
    "Ada voucher promo di akunmu! Klik link ini untuk melihat harga spesial dan klaim promonya.";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [`${baseUrl}/go/og/${productId}`],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${baseUrl}/go/og/${productId}`],
    },
  };
}

export default async function GoProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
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
    .select("id, name, marketplace, image_url, video_url, price, affiliate_url, click_count")
    .eq("id", productId)
    .maybeSingle();

  if (!product || !product.affiliate_url) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#020617] p-6 text-center text-white">
        <p className="text-sm">Produk sedang tidak tersedia atau link belum diisi.</p>
      </div>
    );
  }

  // Catat +1 klik ke Supabase sebelum mengalihkan ke Shopee
  await supabase
    .from("products")
    .update({ click_count: Number(product.click_count || 0) + 1 })
    .eq("id", productId);
  try {
    await supabase.from("clicks").insert({
      product_id: productId,
      source: "wa",
    });
  } catch {
    // Abaikan jika tabel clicks belum ada / skema berbeda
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