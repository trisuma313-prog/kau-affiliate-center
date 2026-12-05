import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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
      return val.trim();
    }
  }
  return null;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const productId = parseProductId(id);

  if (!Number.isFinite(productId) || productId <= 0) {
    return new NextResponse("Invalid ID", { status: 400 });
  }

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return new NextResponse("Server config missing", { status: 500 });
  }

  const { data: product, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", productId)
    .maybeSingle();

  if (error) {
    return new NextResponse(`Supabase error: ${error.message}`, { status: 500 });
  }

  if (!product) {
    return new NextResponse(
      `Product ID ${productId} not found (cek RLS tabel products atau ID produk)`,
      { status: 404 }
    );
  }

  const rawImage = extractImageField(product as Record<string, unknown>);
  if (!rawImage) {
    const availableCols = Object.keys(product).join(", ");
    return new NextResponse(
      `Image column empty. Columns: ${availableCols}`,
      { status: 404 }
    );
  }

  // 1. Jika gambar berupa Base64 (data:image/jpeg;base64,...)
  if (rawImage.startsWith("data:image/")) {
    const match = rawImage.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match?.[1] || !match?.[2]) {
      return new NextResponse("Invalid base64 image", { status: 400 });
    }
    const contentType = match[1];
    const buffer = Buffer.from(match[2], "base64");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    });
  }

  // 2. Jika gambar berupa URL eksternal (https://...)
  if (rawImage.startsWith("http://") || rawImage.startsWith("https://")) {
    try {
      const upstream = await fetch(rawImage, {
        headers: {
          "User-Agent": "Mozilla/5.0",
        },
      });
      if (!upstream.ok) {
        return new NextResponse(
          `Failed to fetch upstream image (${upstream.status})`,
          { status: 502 }
        );
      }
      const arrayBuffer = await upstream.arrayBuffer();
      const contentType = upstream.headers.get("content-type") || "image/jpeg";

      return new NextResponse(arrayBuffer, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=3600, s-maxage=3600",
        },
      });
    } catch {
      return new NextResponse("Error fetching image", { status: 502 });
    }
  }

  return new NextResponse("Unsupported image format", { status: 400 });
}