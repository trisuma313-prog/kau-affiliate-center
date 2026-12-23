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

const PAGE_SIZE = 16;

function getMarketplaceTheme(marketplace?: string | null) {
  const m = (marketplace || "").toLowerCase();
  if (m.includes("tokopedia")) {
    return {
      badge: "bg-emerald-600/95 text-white",
      button:
        "from-emerald-500 to-green-600 text-white hover:from-emerald-400 hover:to-green-500",
    };
  }
  if (m.includes("tiktok")) {
    return {
      badge: "bg-slate-950/95 text-white border border-slate-700",
      button:
        "from-slate-800 to-slate-950 text-white hover:from-slate-700 hover:to-slate-900",
    };
  }
  if (m.includes("lazada")) {
    return {
      badge: "bg-blue-600/95 text-white",
      button:
        "from-blue-500 to-indigo-600 text-white hover:from-blue-400 hover:to-indigo-500",
    };
  }
  if (m.includes("lynk")) {
    return {
      badge: "bg-indigo-600/95 text-white",
      button:
        "from-indigo-500 to-purple-600 text-white hover:from-indigo-400 hover:to-purple-500",
    };
  }
  return {
    badge: "bg-orange-500/95 text-white",
    button:
      "from-amber-400 to-orange-500 text-slate-950 hover:from-amber-300 hover:to-orange-400",
  };
}

function getDynamicCta(seed = 0, hour = new Date().getHours()): string {
  let pool: string[];

  if (hour >= 5 && hour < 10) {
    pool = [
      "Promo Pagi Untukmu →",
      "Cek Diskon Pagi Ini →",
      "Hemat di Akunmu →",
    ];
  } else if (hour >= 10 && hour < 14) {
    pool = [
      "Flash Sale Siang Ini →",
      "Klaim Voucher Siang →",
      "Diskon Spesial Untukmu →",
    ];
  } else if (hour >= 14 && hour < 18) {
    pool = [
      "Promo Sore Untukmu →",
      "Cek Harga Terbaik →",
      "Voucher di Akunmu →",
    ];
  } else if (hour >= 18 && hour < 22) {
    pool = [
      "Diskon Malam Ini →",
      "Cek Promo di Akunmu →",
      "Ambil Voucher Sekarang →",
    ];
  } else {
    pool = [
      "Promo Tengah Malam →",
      "Diskon Khusus Untukmu →",
      "Intip Harga Promo →",
    ];
  }

  return pool[Math.abs(seed) % pool.length];
}

function imageSrc(url?: string | null): string | null {
  if (!url) return null;
  const t = url.trim();
  if (!t) return null;
  if (t.startsWith("/") || /^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
}

function isNewProduct(createdAt?: string | null): boolean {
  if (!createdAt) return false;
  const createdTime = new Date(createdAt).getTime();
  if (Number.isNaN(createdTime)) return false;
  const diffHours = (Date.now() - createdTime) / (1000 * 60 * 60);
  return diffHours >= 0 && diffHours <= 24;
}

function ProductCard({
  item,
  index,
  currentHour,
}: {
  item: PublicProduct;
  index: number;
  currentHour: number;
}) {
  const [broken, setBroken] = useState(false);
  const src = imageSrc(item.image_url);
  const store = item.marketplace || "Shopee";
  const ctaText = getDynamicCta(index + item.id, currentHour);
  const theme = getMarketplaceTheme(store);
  const isNew = isNewProduct(item.created_at);

  return (
    <a
      href={`/go/${item.id}?src=catalog`}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="group flex flex-col overflow-hidden rounded-2xl border border-amber-500/10 bg-gradient-to-b from-slate-900/85 to-slate-950/95 shadow-lg shadow-black/30 transition duration-300 hover:-translate-y-0.5 hover:border-amber-400/40"
    >
      {/* Gambar Kotak 1:1 — Klik Langsung ke Marketplace */}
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
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 text-4xl opacity-60">
            🛍️
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-full bg-slate-950/80 px-2.5 py-0.5 text-[10px] font-medium text-amber-200 backdrop-blur">
          {item.category || "Umum"}
        </span>
        <span
          className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-sm ${theme.badge}`}
        >
          {store}
        </span>
        {isNew && (
          <span className="absolute bottom-2 left-2 rounded-full bg-rose-600/95 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
            ✨ Baru
          </span>
        )}
      </div>

      {/* Info & Tombol CTA Dinamis (Warna Mengikuti Marketplace) */}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <h2 className="line-clamp-2 min-h-[2.5em] text-xs font-semibold leading-snug text-white group-hover:text-amber-300 sm:text-sm">
          {item.name}
        </h2>

        <span
          className={`mt-auto block w-full rounded-xl bg-gradient-to-r px-2.5 py-2 text-center text-[11px] font-bold shadow-sm transition sm:text-xs ${theme.button}`}
        >
          {ctaText}
        </span>
      </div>
    </a>
  );
}

export default function HomePage() {
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [currentHour, setCurrentHour] = useState(() => new Date().getHours());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentHour(new Date().getHours());
    }, 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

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

  // Reset pagination saat filter atau pencarian berubah
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, category]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      const clean = p.category?.trim();
      if (clean) set.add(clean);
    });
    return ["ALL", ...Array.from(set).sort((a, b) => a.localeCompare(b, "id"))];
  }, [products]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== "ALL" && p.category?.trim() !== category) return false;
      if (!q) return true;
      return [p.name, p.category, p.description]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [products, search, category]);

  const displayedProducts = visible.slice(0, visibleCount);
  const remainingCount = Math.max(0, visible.length - visibleCount);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#05070f] text-slate-100">
      <MorningGreetingBanner />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-amber-500/10 via-transparent to-transparent" />
      <div className="relative mx-auto max-w-6xl space-y-8 px-3 py-6 sm:px-6 sm:py-8">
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

        <header className="space-y-3 text-center">
          <span className="inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-4 py-1 text-xs font-medium tracking-wide text-amber-300">
            Kurasi Produk Pilihan
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Rekomendasi{" "}
            <span className="bg-gradient-to-r from-amber-200 to-amber-500 bg-clip-text text-transparent">
              Terbaik
            </span>
          </h1>
          <p className="mx-auto max-w-xl text-xs leading-relaxed text-slate-400 sm:text-sm">
            Produk pilihan yang sudah dikurasi. Klik gambar atau tombol untuk
            melihat detail, harga, dan promo terbaru langsung di marketplace.
          </p>
        </header>

        <div className="mx-auto flex max-w-3xl flex-col gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari produk..."
            className="w-full rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400/50 focus:outline-none"
          />
          {categories.length > 2 && (
            <div className="flex flex-wrap justify-center gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-4 py-1 text-xs font-medium transition ${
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
          <div className="space-y-6">
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {displayedProducts.map((item, idx) => (
                <ProductCard
                  key={item.id}
                  item={item}
                  index={idx}
                  currentHour={currentHour}
                />
              ))}
            </section>

            {remainingCount > 0 && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="rounded-2xl border border-amber-400/40 bg-amber-500/10 px-6 py-2.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20 sm:text-sm"
                >
                  Muat Lebih Banyak ({remainingCount} produk lagi) ↓
                </button>
              </div>
            )}
          </div>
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