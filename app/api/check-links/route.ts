import { NextResponse } from "next/server";

interface LinkInput {
  id: number;
  url: string;
}

interface LinkResult {
  id: number;
  status: "ok" | "broken" | "restricted" | "timeout";
  httpCode?: number;
  message: string;
}

async function checkSingleUrl(item: LinkInput): Promise<LinkResult> {
  const cleanUrl = (item.url || "").trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    return { id: item.id, status: "broken", message: "Format URL tidak valid" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(cleanUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });

    clearTimeout(timer);

    // 404 / 410 = benar-benar hilang atau dihapus penjual
    if (res.status === 404 || res.status === 410) {
      return {
        id: item.id,
        status: "broken",
        httpCode: res.status,
        message: `Halaman tidak ditemukan (${res.status})`,
      };
    }

    // 403 / 429 sering muncul karena proteksi bot marketplace (bukan berarti produk mati)
    if (res.status === 403 || res.status === 429) {
      return {
        id: item.id,
        status: "restricted",
        httpCode: res.status,
        message: `Dilindungi anti-bot (${res.status})`,
      };
    }

    if (res.ok || (res.status >= 300 && res.status < 400)) {
      return {
        id: item.id,
        status: "ok",
        httpCode: res.status,
        message: "Aktif",
      };
    }

    return {
      id: item.id,
      status: "restricted",
      httpCode: res.status,
      message: `Status ${res.status}`,
    };
  } catch (err: unknown) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === "AbortError") {
      return { id: item.id, status: "timeout", message: "Respon lambat (timeout)" };
    }
    return { id: item.id, status: "broken", message: "Gagal diakses" };
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { links?: LinkInput[] };
    const links = Array.isArray(body?.links) ? body.links.slice(0, 15) : [];

    if (links.length === 0) {
      return NextResponse.json({ ok: false, results: [] }, { status: 400 });
    }

    // Cek paralel ringan (maks 15 link per batch)
    const results = await Promise.all(links.map(checkSingleUrl));
    return NextResponse.json({ ok: true, results });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Gagal memproses pengecekan link" },
      { status: 500 }
    );
  }
}