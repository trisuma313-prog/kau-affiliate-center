import { NextResponse, type NextRequest } from "next/server";
import {
  assertSafeExternalUrl,
  readTextLimited,
  requireAuthUser,
  UnsafeUrlError,
} from "../../../src/lib/server-security";

const ALLOWED_HOSTS = [
  "shopee.co.id",
  "shope.ee",
  "shp.ee",
  "tokopedia.com",
  "tokopedia.link",
  "tokoped.link",
  "tiktok.com",
  "lazada.co.id",
  "lzd.co",
  "blibli.com",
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
  const auth = await requireAuthUser(request);
  if (!auth.ok) return auth.response;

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
      await assertSafeExternalUrl(current.toString());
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
        res.body?.cancel().catch(() => {});
        if (!loc) break;
        current = new URL(loc, current);
        if (!isAllowed(current)) break;
        continue;
      }

      const html = await readTextLimited(res, 512 * 1024, 6000);
      const image = extractImage(html);
      if (!image) break;

      const imgUrl = new URL(image, current);
      if (imgUrl.protocol !== "https:") break;
      return NextResponse.json({ image: imgUrl.toString() });
    }
  } catch (err) {
    if (err instanceof UnsafeUrlError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
  }

  return NextResponse.json(
    { error: "Gambar tidak ditemukan otomatis, isi manual" },
    { status: 404 }
  );
}
