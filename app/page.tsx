"use client";

import { useEffect, useMemo, useState } from "react";
import { supabasePublic as supabase } from "../src/lib/supabase";
import MorningGreetingBanner from "../src/components/MorningGreetingBanner";

type PublicProduct = {
  id: number;
  name: string;
  category: string | null;
  marketplace: string | null;
  description: string | null;
  image_url: string | null;
  created_at: string | null;
};

type CopyFeedback = {
  id: number;
  mode: "link" | "promo";
} | null;

function imageSrc(url?: string | null): string | null {
  if (!url) return null;
  const t = url.trim();
  if (!t) return null;
  if (t.startsWith("/") || /^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
}

function buildPlainShareUrl(baseUrl: string, item: PublicProduct): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/go/${item.id}?src=share`;
}

function buildPromoCaption(baseUrl: string, item: PublicProduct): string {
  const store = (item.marketplace || "Shopee").trim();
  const link = buildPlainShareUrl(baseUrl, item);
  const desc = item.description?.trim()
    ? `${item.description.trim()}\n`
    : `Pilihan praktis kategori ${item.category || "Umum"} yang sudah dikurasi.\n`;

  return [
    `✨ Rekomendasi Pilihan: ${item.name}`,
    desc.trim(),
    `Cek detail, ulasan pembeli & harga resmi ${store} di sini:`,
    link,
  ].join("\n\n");
}

function ProductCard({
  item,
  onCopyLink,
  onCopyPromo,
  copyState,
}: {
  item: PublicProduct;
  onCopyLink: (item: PublicProduct) => void;
  onCopyPromo: (item: PublicProduct) => void;
  copyState: CopyFeedback;
}) {
  const [broken, setBroken] = useState(false);
  const src = imageSrc(item.image_url);
  const store = item.marketplace || "Shopee";
  const isLinkCopied = copyState?.id === item.id && copyState.mode === "link";
  const isPromoCopied = copyState?.id === item.id && copyState.mode === "promo";

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-amber-500/10 bg-gradient-to-b from-slate-900/80 to-slate-950/90 shadow-xl shadow-black/30 transition duration-300 hover:-translate-y-1 hover:border-amber-400/30">
      <div className="relative aspect-square w-full overflow-hidden bg-slate-900">
        {src && !broken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={item.name}
            loading="lazy"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 text-5xl opacity-60">
            🛍️
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-slate-950/80 px-3 py-1 text-[11px] font-medium text-amber-200 backdrop-blur">
          {item.category || "Umum"}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <h2 className="text-base font-semibold leading-snug text-white">
          {item.name}
        </h2>

        {item.description && (
          <p className="line-clamp-2 text-sm leading-relaxed text-slate-400">
            {item.description}
          </p>
        )}

        <div className="mt-auto flex gap-2 pt-3">
          {/* <a> biasa agar tidak diprefetch dan tidak menghitung klik palsu */}
          <a
            href={`/go/${item.id}?src=catalog`}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex-1 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-3.5 py-3 text-center text-sm font-semibold text-slate-950 transition hover:from-amber-300 hover:to-amber-400"
          >
            Lanjut ke {store} →
          </a>
          <button
            type="button"
            onClick={() => onCopyPromo(item)}
            title="Salin caption promosi + link polos (siap tempel WA/FB)"
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-3 text-xs font-medium text-amber-200 transition hover:border-amber-400 hover:bg-amber-500/20"
          >
            {isPromoCopied ? "✓ Teks" : "📋 Promo"}
          </button>
          <button
            type="button"
            onClick={() => onCopyLink(item)}
            title="Salin link polos saja"
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-3 text-sm text-slate-200 transition hover:border-amber-400/40 hover:bg-slate-800"
          >
            {isLinkCopied ? "✓" : "🔗"}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function HomePage() {
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [copyState, setCopyState] = useState<CopyFeedback>(null);

  useEffect(() => {
    let mounted = true;
    supabase
      .from("public_products")
      .select("id, name, category, marketplace, description, image_url, created_at")
      .order("id", { ascending: false })
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setErrorMessage("Katalog belum bisa dimuat. Coba muat ulang halaman.");
        } else {
          setProducts((data as PublicProduct[]) ?? []);
        }
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.category && set.add(p.category));
    return ["ALL", ...Array.from(set)];
  }, [products]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== "ALL" && p.category !== category) return false;
      if (!q) return true;
      return [p.name, p.category, p.description]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [products, search, category]);

  function getBaseUrl(): string {
    return (
      process.env.NEXT_PUBLIC_SITE_URL ||
      (typeof window !== "undefined"
        ? window.location.origin
        : "https://kau-affiliate-center.vercel.app")
    );
  }

  async function copyText(text: string, id: number, mode: "link" | "promo") {
    try {
      await navigator.clipboard.writeText(text);
      setCopyState({ id, mode });
      setTimeout(() => setCopyState(null), 2000);
    } catch {
      window.prompt("Salin teks di bawah ini:", text);
    }
  }

  function handleCopyLink(item: PublicProduct) {
    const link = buildPlainShareUrl(getBaseUrl(), item);
    void copyText(link, item.id, "link");
  }

  function handleCopyPromo(item: PublicProduct) {
    const promo = buildPromoCaption(getBaseUrl(), item);
    void copyText(promo, item.id, "promo");
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#05070f] text-slate-100">
      <MorningGreetingBanner />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-amber-500/10 via-transparent to-transparent" />
      <div className="relative mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
        <nav className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/20 bg-slate-900/80 px-4 py-3 backdrop-blur">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400 text-xs font-extrabold text-slate-950">
              K
            </span>
            <span className="text-xs font-semibold text-slate-200">
              Mode Tamu / Pengunjung • Etalase KAU Affiliate Center
            </span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/sewa"
              className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
            >
              👑 Paket Sewa &amp; VIP
            </a>
            <a
              href="/login"
              className="rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              Masuk / Buat Katalog Sendiri →
            </a>
          </div>
        </nav>
        <header className="space-y-4 text-center">
          <span className="inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-4 py-1.5 text-xs font-medium tracking-wide text-amber-300">
            Kurasi Produk Pilihan
          </span>
          <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Rekomendasi{" "}
            <span className="bg-gradient-to-r from-amber-200 to-amber-500 bg-clip-text text-transparent">
              Terbaik
            </span>
          </h1>
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-400 sm:text-base">
            Produk pilihan yang sudah dikurasi. Klik tombol untuk melihat
            detail, harga, dan promo terbaru langsung di marketplace.
          </p>
        </header>

        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari produk..."
            className="w-full rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400/50 focus:outline-none"
          />
          {categories.length > 2 && (
            <div className="flex flex-wrap justify-center gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                    category === cat
                      ? "bg-amber-400 text-slate-950"
                      : "border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-amber-400/40"
                  }`}
                >
                  {cat === "ALL" ? "Semua" : cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {errorMessage && (
          <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-center text-sm text-red-300">
            {errorMessage}
          </div>
        )}

        {loading ? (
          <p className="text-center text-sm text-slate-400">Memuat produk...</p>
        ) : visible.length === 0 ? (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/50 p-10 text-center">
            <p className="font-semibold text-white">
              {products.length === 0
                ? "Produk segera hadir"
                : "Tidak ada produk yang cocok"}
            </p>
            <p className="mt-2 text-sm text-slate-400">
              {products.length === 0
                ? "Kunjungi lagi sebentar lagi untuk melihat rekomendasi terbaru."
                : "Coba kata kunci atau kategori lain."}
            </p>
          </div>
        ) : (
          <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((item) => (
              <ProductCard
                key={item.id}
                item={item}
                onCopyLink={handleCopyLink}
                onCopyPromo={handleCopyPromo}
                copyState={copyState}
              />
            ))}
          </section>
        )}

        <footer className="border-t border-slate-800/80 pt-6 text-center text-xs text-slate-500">
          <p>
            Beberapa tautan adalah tautan afiliasi. Kami dapat menerima komisi
            tanpa biaya tambahan untuk kamu. Harga dan promo mengikuti
            marketplace.
          </p>
          <a
            href="/login"
            className="mt-3 inline-block text-slate-700 transition hover:text-slate-400"
          >
            Admin
          </a>
        </footer>
      </div>
    </main>
  );
}

