import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed.startsWith("https://") || trimmed.startsWith("http://");
}

function parseProductId(rawId: string): number {
  const match = rawId.trim().match(/^(\d+)/);
  if (!match?.[1]) return NaN;
  return Number(match[1]);
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const homeUrl = new URL("/", request.url);

  const productId = parseProductId(id);
  if (!Number.isFinite(productId) || productId <= 0) {
    console.warn("[/go] ID tidak valid:", id);
    return NextResponse.redirect(homeUrl, { status: 302 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error("[/go] ENV Supabase belum terbaca");
    return NextResponse.redirect(homeUrl, { status: 302 });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });

  const { data: product, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", productId)
    .maybeSingle();

  if (error || !product) {
    console.error(
      "[/go] Gagal baca produk ID",
      productId,
      error?.message || "Row null / RLS"
    );
    return NextResponse.redirect(homeUrl, { status: 302 });
  }

  const statusVal = String(product.status ?? "active").trim().toLowerCase();
  if (statusVal && statusVal !== "active" && statusVal !== "aktif") {
    console.warn("[/go] Status produk nonaktif:", statusVal);
    return NextResponse.redirect(homeUrl, { status: 302 });
  }

  const src =
    request.nextUrl.searchParams.get("src")?.trim().toLowerCase() || "direct";

  const sourceLinks =
    product.source_links && typeof product.source_links === "object"
      ? (product.source_links as Record<string, unknown>)
      : {};

  // Cek semua kemungkinan nama kolom link tujuan
  const candidates = [
    sourceLinks[src],
    product.affiliate_url,
    product.url,
    product.link,
    product.product_url,
    product.target_url,
    product.shopee_url,
  ];

  const candidateUrl = candidates.find(isValidHttpUrl)?.trim() ?? null;

  if (!candidateUrl) {
    console.warn(
      "[/go] Link tujuan kosong pada produk:",
      Object.keys(product)
    );
    return NextResponse.redirect(homeUrl, { status: 302 });
  }

  // Catat klik ke tabel clicks
  await supabase
    .from("clicks")
    .insert({
      product_id: productId,
      source: src,
    })
    .then(
      () => null,
      () => null
    );

  return NextResponse.redirect(candidateUrl, { status: 302 });
}