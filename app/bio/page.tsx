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
  return `/go/${p.id}-${fullSlug}?src=catalog`;
}

function resolveImage(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") || /^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function getMarketplaceBadgeStyle(marketplace?: string | null): string {
  const m = (marketplace || "").toLowerCase();
  if (m.includes("shopee")) return "bg-orange-500 text-white";
  if (m.includes("tiktok")) return "bg-slate-950 text-white border border-slate-700";
  if (m.includes("tokopedia")) return "bg-emerald-600 text-white";
  if (m.includes("lynk")) return "bg-indigo-600 text-white";
  return "bg-amber-500 text-slate-950";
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
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
        {/* Kartu Profil Kreator Tri SuMa */}
        <header className="relative overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-b from-slate-900/95 to-slate-950 p-5 text-center shadow-2xl sm:p-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 text-2xl font-black text-slate-950 shadow-lg shadow-amber-500/30 sm:h-20 sm:w-20 sm:rounded-3xl sm:text-3xl">
            TS
          </div>

          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Kreator Resmi • Tri SuMa × KAU Center
          </div>

          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white">
            Tri SuMa
          </h1>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-300 sm:text-sm">
            Animasi Edukasi Keluarga, Tips Praktis Rumah Tangga, & Rekomendasi
            Barang Bermanfaat Pilihan.
          </p>

          {/* Tombol Aksi Utama Pengunjung */}
          <div className="mx-auto mt-4 grid max-w-md grid-cols-2 gap-2 sm:grid-cols-3">
            <Link
              href="/hiburan"
              className="rounded-2xl border border-fuchsia-500/35 bg-fuchsia-500/15 px-3 py-2 text-xs font-semibold text-fuchsia-200 transition hover:bg-fuchsia-500/25"
            >
              🎮 Zona Hiburan
            </Link>
            <Link
              href="/riset"
              className="rounded-2xl border border-cyan-500/35 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              💡 Request Barang
            </Link>
            <button
              type="button"
              onClick={copyBioUrl}
              className="col-span-2 rounded-2xl border border-amber-400/35 bg-amber-400/15 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25 sm:col-span-1"
            >
              {copied ? "✅ Link Tersalin!" : "🔗 Bagikan Bio"}
            </button>
          </div>
        </header>

        {/* Pencarian & Filter Marketplace */}
        <section className="mt-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-amber-300">
              🛍️ Katalog Rekomendasi ({filteredProducts.length})
            </h2>
            <span className="text-[11px] text-slate-400">
              Klik gambar untuk cek produk
            </span>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari barang yang muncul di video..."
            className="w-full rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none"
          />

          {marketplaces.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedStore("all")}
                className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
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
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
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

        {/* Grid Katalog Produk ala Shopee / Tokopedia (Tanpa Tombol Salin / Masuk Marketplace) */}
        <section className="mt-4">
          {loading ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-xs text-slate-400">
              Memuat katalog pilihan Tri SuMa...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-xs text-slate-400">
              Belum ada produk yang cocok. Punya saran barang? Klik tombol{" "}
              <Link href="/riset" className="font-semibold text-cyan-300 underline">
                Request Barang
              </Link>
              !
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
              {filteredProducts.map((p, idx) => {
                const img = resolveImage(p.image_url);
                const storeName = p.marketplace || "Shopee";
                return (
                  <a
                    key={p.id}
                    href={buildBioGoHref(p)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-slate-900/85 shadow-sm transition hover:border-amber-400/60 hover:bg-slate-900 hover:shadow-lg hover:shadow-amber-500/10"
                  >
                    {/* Gambar Kotak 1:1 — Klik Langsung ke Marketplace */}
                    <div className="relative aspect-square w-full overflow-hidden bg-slate-950">
                      {img ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={img}
                          alt={p.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-4xl">
                          🛍️
                        </div>
                      )}

                      {/* Badge Nomor Urut */}
                      <span className="absolute left-1.5 top-1.5 rounded bg-slate-950/85 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 backdrop-blur-sm">
                        #{idx + 1}
                      </span>

                      {/* Badge Marketplace */}
                      <span
                        className={`absolute right-1.5 top-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold shadow-sm ${getMarketplaceBadgeStyle(
                          storeName
                        )}`}
                      >
                        {storeName}
                      </span>

                      {/* Label Laris di Bawah Gambar */}
                      {p.demand_level === "high" && (
                        <span className="absolute bottom-1.5 left-1.5 rounded bg-emerald-600/90 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          🔥 Laris
                        </span>
                      )}
                    </div>

                    {/* Info Produk Ringkas */}
                    <div className="flex flex-1 flex-col justify-between p-2.5">
                      <div>
                        <h3 className="line-clamp-2 min-h-[2.5em] text-xs font-semibold leading-snug text-white group-hover:text-amber-300 sm:text-[13px]">
                          {p.name}
                        </h3>
                        {p.category && (
                          <p className="mt-1 line-clamp-1 text-[10px] text-slate-400">
                            {p.category}
                          </p>
                        )}
                      </div>

                      <div className="mt-2 flex items-center justify-between border-t border-slate-800/80 pt-1.5 text-[10px] text-slate-400">
                        <span className="font-medium text-amber-300">
                          {storeName}
                        </span>
                        {Number(p.click_count || 0) > 0 && (
                          <span>{p.click_count} dilihat</span>
                        )}
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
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