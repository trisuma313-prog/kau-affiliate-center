import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

const ALLOWED_HOSTS = [
  "shopee.co.id",
  "shope.ee",
  "shp.ee",
  "tokopedia.com",
  "tokopedia.link",
  "tiktok.com",
];

function isAllowed(url: URL): boolean {
  if (url.protocol !== "https:") return false;
  const h = url.hostname.toLowerCase();
  return ALLOWED_HOSTS.some((a) => h === a || h.endsWith(`.${a}`));
}

function extractImage(html: string): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
  ];
  for (const p of patterns) {
    const m = html.match(p);
    if (m?.[1]) return m[1].replace(/&amp;/g, "&");
  }
  return null;
}

export async function POST(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!token || !supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });
  const { data: userData, error: authError } =
    await supabase.auth.getUser(token);
  const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();

  if (
    authError ||
    !userData.user ||
    (adminEmail && userData.user.email?.toLowerCase() !== adminEmail)
  ) {
    return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  let current: URL;
  try {
    current = new URL(String(body?.url ?? "").trim());
  } catch {
    return NextResponse.json({ error: "Link tidak valid" }, { status: 400 });
  }
  if (!isAllowed(current)) {
    return NextResponse.json({ error: "Domain tidak didukung" }, { status: 400 });
  }

  try {
    for (let hop = 0; hop < 5; hop++) {
      const res = await fetch(current, {
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; LinkPreviewBot/1.0)",
          accept: "text/html",
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) break;
        current = new URL(loc, current);
        if (!isAllowed(current)) break;
        continue;
      }

      const html = (await res.text()).slice(0, 500_000);
      const image = extractImage(html);
      if (!image) break;

      const imgUrl = new URL(image, current);
      if (imgUrl.protocol !== "https:") break;
      return NextResponse.json({ image: imgUrl.toString() });
    }
  } catch {
    // jatuh ke respons gagal di bawah
  }

  return NextResponse.json(
    { error: "Gambar tidak ditemukan otomatis, isi manual" },
    { status: 404 }
  );
}