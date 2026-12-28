import { NextResponse } from "next/server";
import { assertSafeExternalUrl, readTextLimited, requireAuthUser, safeFetchExternal, UnsafeUrlError } from "../../../src/lib/server-security";

export const dynamic = "force-dynamic";

function detectMarketplace(urlStr: string): string {
  const u = urlStr.toLowerCase();
  if (u.includes("shopee") || u.includes("shp.ee")) return "Shopee";
  if (u.includes("tokopedia") || u.includes("tokoped.link")) return "Tokopedia";
  if (u.includes("tiktok")) return "TikTok Shop";
  if (u.includes("lazada") || u.includes("lzd.co")) return "Lazada";
  if (u.includes("blibli")) return "Blibli";
  return "Marketplace";
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function cleanProductTitle(rawTitle: string): string {
  return decodeEntities(rawTitle)
    .replace(/^Jual\s+/i, "")
    .replace(/\s*\|\s*Shopee Indonesia.*$/i, "")
    .replace(/\s*-\s*Shopee Indonesia.*$/i, "")
    .replace(/\s*\|\s*Tokopedia.*$/i, "")
    .replace(/\s*-\s*Jual.*Tokopedia.*$/i, "")
    .replace(/\s*\|\s*Lazada Indonesia.*$/i, "")
    .replace(/\s*\|\s*TikTok Shop.*$/i, "")
    .replace(/\[[^\]]*(?:cod|promo|diskon|gratis ongkir|murah|ready|original|terlaris|best seller|flash sale)[^\]]*\]/gi, " ")
    .replace(/\((?:bisa\s+)?cod[^)]*\)/gi, " ")
    .replace(/\b(?:BAYAR DI TEMPAT|BISA COD|TERMURAH|TERLARIS|READY STOCK)\b/gi, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function cleanDescription(rawDesc: string): string {
  const cleaned = decodeEntities(rawDesc).replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  if (
    /beli .* dengan harga termurah|gratis ongkir|dapatkan harga terbaik|promo diskon|jual .* online terdekat|tokopedia/i.test(
      cleaned
    ) &&
    cleaned.length < 180
  ) {
    return "";
  }
  return cleaned;
}

function titleFromUrlSlug(finalUrl: string): string {
  try {
    const parsed = new URL(finalUrl);
    const segments = parsed.pathname.split("/").filter(Boolean);
    for (const seg of segments) {
      const shopeeMatch = seg.match(/^(.+)-i\.\d+\.\d+$/);
      if (shopeeMatch?.[1]) {
        return decodeURIComponent(shopeeMatch[1]).replace(/[-_]+/g, " ").trim();
      }
    }
    const slugSeg = segments
      .filter((s) => s.includes("-") && !s.startsWith("i") && s.length > 8)
      .sort((a, b) => b.length - a.length)[0];
    if (slugSeg) {
      return decodeURIComponent(slugSeg)
        .replace(/\.html$/i, "")
        .replace(/[-_]+/g, " ")
        .trim();
    }
  } catch {
    // Abaikan error parsing URL
  }
  return "";
}

function extractMetaTag(html: string, propertyName: string): string {
  const regex1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${propertyName}["'][^>]+content=["']([^"']+)["']`,
    "i"
  );
  const m1 = html.match(regex1);
  if (m1?.[1]) return m1[1].trim();

  const regex2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${propertyName}["']`,
    "i"
  );
  const m2 = html.match(regex2);
  if (m2?.[1]) return m2[1].trim();

  return "";
}

export async function POST(req: Request) {
  const auth = await requireAuthUser(req);
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const rawUrl = String(body?.url || "").trim();
    if (!rawUrl || (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://"))) {
      return NextResponse.json({ ok: false, message: "URL tidak valid." }, { status: 400 });
    }

    try {
      await assertSafeExternalUrl(rawUrl);
    } catch (err) {
      const msg = err instanceof UnsafeUrlError ? err.message : "URL tidak diizinkan.";
      return NextResponse.json({ ok: false, message: msg }, { status: 400 });
    }

    const marketplace = detectMarketplace(rawUrl);
    let finalUrl = rawUrl;
    let html = "";

    try {
      const { response: res, finalUrl: resolved } = await safeFetchExternal(rawUrl, {
        method: "GET",
        timeoutMs: 7000,
        maxRedirects: 5,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
          "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8",
        },
      });
      finalUrl = resolved || rawUrl;
      html = await readTextLimited(res, 512 * 1024, 6000);
    } catch (err) {
      if (err instanceof UnsafeUrlError) {
        return NextResponse.json({ ok: false, message: err.message }, { status: 400 });
      }
      // Tetap lanjutkan ekstraksi dari slug URL jika marketplace memblokir fetch server
    }

    const ogTitle = extractMetaTag(html, "og:title") || extractMetaTag(html, "twitter:title");
    const titleTagMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const rawPageTitle = ogTitle || titleTagMatch?.[1] || "";

    let name = cleanProductTitle(rawPageTitle);
    if (
      !name ||
      (/login|masuk|captcha|verifikasi|shopee indonesia|tokopedia/i.test(name) &&
        name.length < 28)
    ) {
      name = titleFromUrlSlug(finalUrl) || titleFromUrlSlug(rawUrl);
    }

    const ogImage =
      extractMetaTag(html, "og:image") || extractMetaTag(html, "twitter:image");
    const description = cleanDescription(
      extractMetaTag(html, "og:description") || extractMetaTag(html, "description")
    );

    return NextResponse.json({
      ok: true,
      marketplace:
        detectMarketplace(finalUrl) !== "Marketplace"
          ? detectMarketplace(finalUrl)
          : marketplace,
      name,
      imageUrl: ogImage.startsWith("http") ? ogImage : "",
      description,
      resolvedUrl: finalUrl,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message: err instanceof Error ? err.message : "Gagal mengekstrak link.",
      },
      { status: 500 }
    );
  }
}