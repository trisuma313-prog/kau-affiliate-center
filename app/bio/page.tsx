"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabasePublic as supabase } from "../../src/lib/supabase";

type BioProduct = {
  id: number;
  name: string;
  category: string | null;
  marketplace: string | null;
  demand_level: string | null;
  description: string | null;
  image_url: string | null;
  click_count: number | null;
  status: string | null;
};

function slugifySegment(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function buildBioGoHref(p: BioProduct): string {
  const nameSlug = slugifySegment(p.name) || "produk";
  const storeSlug = slugifySegment(p.marketplace || "shopee");
  const fullSlug =
    storeSlug && !nameSlug.endsWith(storeSlug)
      ? `${nameSlug}-${storeSlug}`
      : nameSlug;
  return `/go/${p.id}-${fullSlug}?src=bio`;
}

function resolveImage(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") || /^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export default function CreatorBioPage() {
  const [products, setProducts] = useState<BioProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStore, setSelectedStore] = useState("all");
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    supabase
      .from("products")
      .select(
        "id, name, category, marketplace, demand_level, description, image_url, click_count, status"
      )
      .eq("status", "active")
      .order("click_count", { ascending: false })
      .then(({ data }) => {
        if (!active) return;
        setProducts((data as BioProduct[]) ?? []);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const marketplaces = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.marketplace?.trim()) set.add(p.marketplace.trim());
    });
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (
        selectedStore !== "all" &&
        (p.marketplace || "").toLowerCase() !== selectedStore.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return [p.name, p.category, p.marketplace, p.description]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [products, selectedStore, search]);

  async function copyBioUrl() {
    const url = `${window.location.origin}/bio`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Salin tautan Bio-Link Tri SuMa:", url);
    }
  }

  return (
    <div className="min-h-screen bg-[#040711] text-slate-100">
      <div className="mx-auto max-w-xl px-4 py-8 sm:py-10">
        {/* Kartu Profil Kreator Tri SuMa */}
        <header className="relative overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-b from-slate-900/95 to-slate-950 p-6 text-center shadow-2xl">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 text-3xl font-black text-slate-950 shadow-lg shadow-amber-500/30">
            TS
          </div>

          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Kreator Resmi • Tri SuMa × KAU Center
          </div>

          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white">
            Tri SuMa
          </h1>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-300 sm:text-sm">
            Animasi Edukasi Keluarga, Tips Praktis Rumah Tangga, & Rekomendasi
            Barang Bermanfaat Pilihan.
          </p>

          {/* Tombol Aksi Utama Pengunjung */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <Link
              href="/hiburan"
              className="rounded-2xl border border-fuchsia-500/35 bg-fuchsia-500/15 px-3 py-2.5 text-xs font-semibold text-fuchsia-200 transition hover:bg-fuchsia-500/25"
            >
              🎮 Zona Hiburan
            </Link>
            <Link
              href="/riset"
              className="rounded-2xl border border-cyan-500/35 bg-cyan-500/15 px-3 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              💡 Request Barang
            </Link>
            <button
              type="button"
              onClick={copyBioUrl}
              className="col-span-2 rounded-2xl border border-amber-400/35 bg-amber-400/15 px-3 py-2.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25 sm:col-span-1"
            >
              {copied ? "✅ Link Tersalin!" : "🔗 Bagikan Bio"}
            </button>
          </div>
        </header>

        {/* Pencarian & Filter Marketplace */}
        <section className="mt-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-amber-300">
              🛍️ Rekomendasi Pilihan ({filteredProducts.length})
            </h2>
            <Link
              href="/"
              className="text-xs text-slate-400 underline-offset-4 hover:text-amber-300 hover:underline"
            >
              Lihat Katalog Penuh →
            </Link>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari barang yang muncul di video..."
            className="w-full rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none"
          />

          {marketplaces.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedStore("all")}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  selectedStore === "all"
                    ? "bg-amber-400 font-semibold text-slate-950"
                    : "border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
                }`}
              >
                Semua Toko
              </button>
              {marketplaces.map((mp) => (
                <button
                  key={mp}
                  type="button"
                  onClick={() => setSelectedStore(mp)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    selectedStore.toLowerCase() === mp.toLowerCase()
                      ? "bg-amber-400 font-semibold text-slate-950"
                      : "border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700"
                  }`}
                >
                  {mp}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Daftar Produk Bio-Link */}
        <section className="mt-4 space-y-3">
          {loading ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
              Memuat rekomendasi pilihan Tri SuMa...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
              Belum ada produk yang cocok. Punya saran barang? Klik tombol{" "}
              <Link href="/riset" className="font-semibold text-cyan-300 underline">
                Request Barang
              </Link>
              !
            </div>
          ) : (
            filteredProducts.map((p, idx) => {
              const img = resolveImage(p.image_url);
              const storeName = p.marketplace || "Shopee";
              return (
                <a
                  key={p.id}
                  href={buildBioGoHref(p)}
                  className="group flex items-center gap-3.5 rounded-2xl border border-slate-800/90 bg-slate-900/80 p-3.5 transition hover:border-amber-400/50 hover:bg-slate-900"
                >
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={img}
                        alt={p.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-2xl">
                        🛍️
                      </div>
                    )}
                    <span className="absolute left-1 top-1 rounded-md bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                      #{idx + 1}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                        {storeName}
                      </span>
                      {p.category && (
                        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-slate-300">
                          {p.category}
                        </span>
                      )}
                      {p.demand_level === "high" && (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                          🔥 Laris
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1 line-clamp-1 text-sm font-bold text-white group-hover:text-amber-300">
                      {p.name}
                    </h3>

                    {p.description && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-400">
                        {p.description}
                      </p>
                    )}
                  </div>

                  <span className="shrink-0 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-3 py-2 text-xs font-bold text-slate-950 shadow-md shadow-amber-500/15 transition group-hover:from-amber-300 group-hover:to-amber-400">
                    Cek {storeName} →
                  </span>
                </a>
              );
            })
          )}
        </section>

        <footer className="mt-8 border-t border-slate-800/80 pt-4 text-center text-[11px] leading-relaxed text-slate-500">
          <p>
            Transparansi: Tautan produk di atas merupakan tautan afiliasi resmi
            yang langsung mengarahkan Anda ke aplikasi {marketplaces.join(" / ") || "Marketplace"} tanpa biaya tambahan.
          </p>
          <p className="mt-1 text-slate-600">
            Powered by KAU Affiliate & Creative Center
          </p>
        </footer>
      </div>
    </div>
  );
}