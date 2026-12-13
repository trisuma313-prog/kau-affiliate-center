"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "../../src/lib/supabase";
import AuthGuard from "../../src/components/AuthGuard";
import ControlNav from "../../src/components/ControlNav";

type Product = {
  id: number;
  name: string;
  category: string | null;
  marketplace: string | null;
  demand_level: string | null;
  status: string | null;
  click_count: number | null;
  description: string | null;
  image_url: string | null;
  commission_note: string | null;
  affiliate_url: string | null;
  created_at: string | null;
};

const SOURCES = [
  { key: "wa", label: "WhatsApp" },
  { key: "tiktok", label: "TikTok" },
  { key: "ig", label: "Instagram" },
  { key: "fb", label: "Facebook" },
  { key: "tg", label: "Telegram" },
  { key: "", label: "Tanpa sumber" },
];

const DEMAND_LABEL: Record<string, string> = {
  high: "Laris Tinggi",
  medium: "Permintaan Sedang",
  low: "Riset Awal",
};

const DEMAND_STYLE: Record<string, string> = {
  high: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  medium: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  low: "border-slate-600/40 bg-slate-500/10 text-slate-300",
};

const DEMAND_ORDER: Record<string, number> = { high: 3, medium: 2, low: 1 };

const fieldClass =
  "w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition focus:border-amber-400/60 focus:outline-none";

function imageSrc(url?: string | null): string | null {
  if (!url) return null;
  const t = url.trim();
  if (!t) return null;
  if (
    t.startsWith("/") ||
    t.startsWith("data:image/") ||
    /^https?:\/\//i.test(t)
  ) {
    return t;
  }
  return `https://${t}`;
}

function Thumb({ url, name }: { url: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  const src = imageSrc(url);
  if (!src || broken) {
    return (
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 text-2xl opacity-70">
        🛍️
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={name}
      loading="lazy"
      onError={() => setBroken(true)}
      className="h-16 w-16 shrink-0 rounded-2xl border border-slate-800 bg-slate-900 object-cover"
    />
  );
}

export default function ProductsPage() {
  useEffect(() => {
    const channel = supabase
      .channel("kau-products-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => {
          window.dispatchEvent(new Event("kau-refresh-products"));
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "clicks" },
        () => {
          window.dispatchEvent(new Event("kau-refresh-products"));
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [marketplaceFilter, setMarketplaceFilter] = useState("all");
  const [demandFilter, setDemandFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [source, setSource] = useState("wa");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, name, category, marketplace, demand_level, status, click_count, description, image_url, commission_note, affiliate_url, created_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMsg(`Gagal memuat produk: ${error.message}`);
      setProducts([]);
    } else {
      setProducts((data as Product[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2600);
  }

  async function copyTrackedPreviewLink(p: Product) {
    const rawLink = (p.affiliate_url || "").trim();
    if (!rawLink) {
      flash("Link affiliate belum diisi. Klik Edit untuk menambahkannya.");
      return;
    }
    const origin = typeof window !== "undefined" ? window.location.origin : "https://kau-affiliate-center.vercel.app";
    const srcParam = encodeURIComponent(source || "wa");
    const trackedUrl = `${origin}/go/${p.id}?src=${srcParam}`;
    try {
      await navigator.clipboard.writeText(trackedUrl);
      flash(`Link Pantau + Gambar "${p.name}" tersalin! Klik pembeli otomatis terhitung.`);
    } catch {
      window.prompt("Salin link pantau ini:", trackedUrl);
    }
  }

  async function copyDirectLink(p: Product) {
    const link = (p.affiliate_url || "").trim();
    if (!link) {
      flash("Link affiliate belum diisi. Klik Edit untuk menambahkannya.");
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      flash(`Link langsung ${p.marketplace || "Shopee"} tersalin.`);
    } catch {
      window.prompt("Salin link ini:", link);
    }
  }

  async function copyReadyPackage(p: Product) {
    const link = (p.affiliate_url || "").trim();
    if (!link) {
      flash("Link affiliate belum diisi. Klik Edit untuk menambahkannya.");
      return;
    }
    const descLine = p.description?.trim() ? `\n${p.description.trim()}` : "";
    const origin = typeof window !== "undefined" ? window.location.origin : "https://kau-affiliate-center.vercel.app"; const trackedUrl = `${origin}/go/${p.id}?src=${encodeURIComponent(source || "wa")}`; const text = `Rekomendasi ${p.marketplace || "Shopee"}: ${p.name}${descLine}\n\nLihat foto & harga promonya:\n${trackedUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      flash(`Paket siap sebar "${p.name}" tersalin! Klik pembeli otomatis terhitung.`);
    } catch {
      window.prompt("Salin paket promosi ini:", text);
    }
  }

  async function handleDelete(p: Product) {
    const ok = window.confirm(
      `Hapus produk "${p.name}"? Tindakan ini tidak bisa dibatalkan.`
    );
    if (!ok) return;

    setDeletingId(p.id);
    setErrorMsg(null);
    const { error } = await supabase.from("products").delete().eq("id", p.id);
    setDeletingId(null);

    if (error) {
      setErrorMsg(
        `Gagal menghapus produk: ${error.message}. Jika produk sudah punya riwayat klik, ubah statusnya menjadi inactive lewat Edit.`
      );
      return;
    }
    flash("Produk dihapus.");
    load();
  }

  const availableMarketplaces = useMemo(() => {
    const set = new Set<string>(["Shopee", "Tokopedia", "TikTok Shop", "Lazada"]);
    products.forEach((p) => {
      if (p.marketplace?.trim()) set.add(p.marketplace.trim());
    });
    return Array.from(set);
  }, [products]);

  const stats = useMemo(
    () => ({
      total: products.length,
      active: products.filter((p) => (p.status ?? "active") === "active").length,
      clicks: products.reduce((sum, p) => sum + (p.click_count ?? 0), 0),
    }),
    [products]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = products.filter((p) => {
      if (
        marketplaceFilter !== "all" &&
        (p.marketplace || "").toLowerCase() !== marketplaceFilter.toLowerCase()
      ) {
        return false;
      }
      if (demandFilter !== "all" && p.demand_level !== demandFilter) return false;
      if (!q) return true;
      return [p.name, p.category, p.marketplace, p.description]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });

    list = [...list].sort((a, b) => {
      switch (sort) {
        case "clicks":
          return (b.click_count ?? 0) - (a.click_count ?? 0);
        case "demand":
          return (
            (DEMAND_ORDER[b.demand_level ?? ""] ?? 0) -
            (DEMAND_ORDER[a.demand_level ?? ""] ?? 0)
          );
        case "name":
          return a.name.localeCompare(b.name);
        default:
          return (
            new Date(b.created_at ?? 0).getTime() -
            new Date(a.created_at ?? 0).getTime()
          );
      }
    });
    return list;
  }, [products, search, marketplaceFilter, demandFilter, sort]);

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#05070f] text-slate-100">
        <ControlNav />
        <main className="mx-auto max-w-5xl space-y-7 px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div className="space-y-2">
              <span className="inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                Katalog Produk Multi-Marketplace
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Daftar Produk
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-slate-400">
                Kelola produk Shopee, Tokopedia, maupun marketplace lain—link asli
                langsung siap tempel di Status WhatsApp.
              </p>
            </div>
            <Link
              href="/products/new"
              className="rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:from-amber-300 hover:to-amber-400"
            >
              + Tambah Produk
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {[
              { label: "Total Produk", value: stats.total, color: "text-white" },
              { label: "Produk Aktif", value: stats.active, color: "text-emerald-400" },
              { label: "Total Klik", value: stats.clicks, color: "text-amber-400" },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-slate-800/80 bg-gradient-to-b from-slate-900/80 to-slate-950/80 p-4 sm:p-5"
              >
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 sm:text-xs">
                  {s.label}
                </p>
                <p className={`mt-1 text-2xl font-bold sm:text-3xl ${s.color}`}>
                  {s.value.toLocaleString("id-ID")}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari produk..."
              className={fieldClass}
            />
            <select
              value={marketplaceFilter}
              onChange={(e) => setMarketplaceFilter(e.target.value)}
              className={fieldClass}
            >
              <option value="all">Semua Marketplace</option>
              {availableMarketplaces.map((mp) => (
                <option key={mp} value={mp}>
                  {mp}
                </option>
              ))}
            </select>
            <select
              value={demandFilter}
              onChange={(e) => setDemandFilter(e.target.value)}
              className={fieldClass}
            >
              <option value="all">Semua Tingkat Laris</option>
              <option value="high">Laris Tinggi</option>
              <option value="medium">Permintaan Sedang</option>
              <option value="low">Riset Awal</option>
            </select>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className={fieldClass}
            >
              <option value="newest">Urutan: Terbaru</option>
              <option value="clicks">Urutan: Klik Terbanyak</option>
              <option value="demand">Urutan: Tingkat Laris</option>
              <option value="name">Urutan: Nama A-Z</option>
            </select>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className={fieldClass}
            >
              {SOURCES.map((s) => (
                <option key={s.key || "none"} value={s.key}>
                  Link untuk: {s.label}
                </option>
              ))}
            </select>
          </div>

          {errorMsg && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {errorMsg}
            </div>
          )}
          {notice && (
            <div className="break-all rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              {notice}
            </div>
          )}

          {loading ? (
            <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
              Memuat produk...
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-10 text-center">
              <p className="font-semibold text-white">
                {products.length === 0
                  ? "Belum ada produk"
                  : "Tidak ada produk yang cocok"}
              </p>
              <p className="mt-2 text-sm text-slate-400">
                {products.length === 0
                  ? "Klik + Tambah Produk untuk memulai."
                  : "Coba kata kunci atau filter lain."}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visible.map((p) => {
                const demand = p.demand_level ?? "";
                const active = (p.status ?? "active") === "active";
                const noLink = !p.affiliate_url?.trim();
                return (
                  <article
                    key={p.id}
                    className="rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/70 to-slate-950/80 p-4 transition hover:border-amber-400/20 sm:p-5"
                  >
                    <div className="flex gap-4">
                      <Thumb url={p.image_url} name={p.name} />

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {p.category && (
                            <span className="rounded-full bg-slate-800 px-2.5 py-1 text-slate-200">
                              {p.category}
                            </span>
                          )}
                          {p.marketplace && (
                            <span className="rounded-full bg-slate-800/60 px-2.5 py-1 text-slate-400">
                              {p.marketplace}
                            </span>
                          )}
                          {DEMAND_LABEL[demand] && (
                            <span
                              className={`rounded-full border px-2.5 py-1 ${
                                DEMAND_STYLE[demand] ?? ""
                              }`}
                            >
                              {DEMAND_LABEL[demand]}
                            </span>
                          )}
                          <span
                            className={`rounded-full px-2.5 py-1 ${
                              active
                                ? "bg-emerald-500/10 text-emerald-300"
                                : "bg-rose-500/10 text-rose-300"
                            }`}
                          >
                            {active ? "Aktif" : "Nonaktif"}
                          </span>
                          <span className="font-semibold text-amber-400">
                            {(p.click_count ?? 0).toLocaleString("id-ID")} klik
                          </span>
                        </div>

                        <h2 className="break-words text-base font-semibold text-white sm:text-lg">
                          {p.name}
                        </h2>

                        {p.description && (
                          <p className="line-clamp-2 break-words text-sm text-slate-400">
                            {p.description}
                          </p>
                        )}

                        {p.commission_note && (
                          <p className="text-xs text-amber-300/90">
                            💰 {p.commission_note}
                          </p>
                        )}
                        {noLink && (
                          <p className="text-xs text-rose-300">
                            ⚠️ Link affiliate belum diisi. Klik Edit untuk menambahkannya.
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-4">
                      <button
                        type="button"
                        onClick={() => copyDirectLink(p)}
                        className="rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:from-amber-300 hover:to-amber-400"
                      >
                        Salin link ({p.marketplace || "Shopee"})
                      </button>
                      <Link
                        href={`/products/edit/${p.id}`}
                        className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-400/40 hover:bg-slate-900"
                      >
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => void copyReadyPackage(p)}
                        className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                      >
                        ⚡ Salin Paket WA/Sosmed
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyTrackedPreviewLink(p)}
                        className="rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/25"
                      >
                        🔗 Link Pantau + Gambar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        disabled={deletingId === p.id}
                        className="ml-auto rounded-xl border border-slate-800 px-4 py-2 text-xs font-medium text-rose-300 transition hover:border-rose-500/30 hover:bg-rose-500/10 disabled:opacity-50"
                      >
                        {deletingId === p.id ? "Menghapus..." : "Hapus"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </AuthGuard>
  );
}






