"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "../../src/lib/supabase";
import AuthGuard from "../../src/components/AuthGuard";
import ControlNav from "../../src/components/ControlNav";
import type { Product } from "../../src/types/product";

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [demandFilter, setDemandFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "clicks" | "demand">("newest");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | string | null>(null);
  const [copiedId, setCopiedId] = useState<number | string | null>(null);
  const [origin, setOrigin] = useState("http://localhost:3000");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
    loadProducts();
  }, []);

  async function loadProducts() {
    setLoading(true);
    setErrorMsg(null);

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("id", { ascending: false });

    if (error) {
      setErrorMsg(`Gagal memuat produk: ${error.message}`);
    } else if (data) {
      setProducts(data);
    }

    setLoading(false);
  }

  async function handleDelete(id: number | string, name: string) {
    const confirmed = window.confirm(`Hapus produk "${name}" dari katalog?`);
    if (!confirmed) return;

    setDeletingId(id);
    const { error } = await supabase.from("products").delete().eq("id", id);
    setDeletingId(null);

    if (error) {
      setErrorMsg(`Gagal menghapus produk: ${error.message}`);
      return;
    }

    setProducts((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleCopyTrack(id: number | string) {
    const link = `${origin}/go/${id}?src=wa`;
    await navigator.clipboard.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  const demandWeight = (level?: string | null) => {
    if (level === "high") return 3;
    if (level === "medium") return 2;
    return 1;
  };

  const demandLabel = (level?: string | null) => {
    if (level === "high") return "Laris Tinggi";
    if (level === "low") return "Riset Awal";
    return "Permintaan Sedang";
  };

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = products.filter((item) => {
      const matchesSearch =
        !q ||
        item.name?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q) ||
        item.marketplace?.toLowerCase().includes(q) ||
        item.commission_note?.toLowerCase().includes(q);

      const currentDemand = item.demand_level || "medium";
      const matchesDemand =
        demandFilter === "all" || currentDemand === demandFilter;

      return matchesSearch && matchesDemand;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "clicks") {
        return Number(b.click_count ?? 0) - Number(a.click_count ?? 0);
      }
      if (sortBy === "demand") {
        return demandWeight(b.demand_level) - demandWeight(a.demand_level);
      }
      return Number(b.id) - Number(a.id);
    });
  }, [products, search, demandFilter, sortBy]);

  const totalClicks = products.reduce(
    (sum, item) => sum + Number(item.click_count ?? 0),
    0
  );

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#020617] text-slate-100">
        <ControlNav />
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div className="space-y-1.5">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                Riset & Katalog Produk
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Daftar Produk
              </h1>
              <p className="text-sm text-slate-400">
                Kelola produk, pantau potensi komisi & tingkat laris, serta salin link pelacak /go/[id].
              </p>
            </div>

            <Link
              href="/products/new"
              className="self-start sm:self-auto inline-flex items-center justify-center bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors shadow-sm shadow-amber-500/20"
            >
              + Tambah Produk
            </Link>
          </div>

          <section className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-4 sm:p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Total Produk
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-white mt-1">
                {products.length}
              </p>
            </div>
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-4 sm:p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Produk Laris Tinggi
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-emerald-400 mt-1">
                {products.filter((p) => p.demand_level === "high").length}
              </p>
            </div>
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-4 sm:p-5 col-span-2 sm:col-span-1">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Akumulasi Klik
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-amber-400 mt-1">
                {totalClicks}
              </p>
            </div>
          </section>

          <section className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari produk, kategori, atau komisi..."
              className="sm:col-span-1 rounded-xl px-4 py-2.5 bg-slate-900/75 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70 transition-colors"
            />

            <select
              value={demandFilter}
              onChange={(e) => setDemandFilter(e.target.value)}
              className="rounded-xl px-3.5 py-2.5 bg-slate-900/75 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70 transition-colors"
            >
              <option value="all">Semua Tingkat Laris</option>
              <option value="high">Laris Tinggi</option>
              <option value="medium">Permintaan Sedang</option>
              <option value="low">Riset Awal</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "newest" | "clicks" | "demand")
              }
              className="rounded-xl px-3.5 py-2.5 bg-slate-900/75 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70 transition-colors"
            >
              <option value="newest">Urutan: Terbaru</option>
              <option value="demand">Urutan: Potensi Laris Tertinggi</option>
              <option value="clicks">Urutan: Klik Terbanyak</option>
            </select>
          </section>

          {errorMsg && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl px-4 py-3 text-sm">
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-6 text-sm text-slate-400">
              Memuat daftar produk...
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm text-slate-300">
                {products.length === 0
                  ? "Belum ada produk tersimpan di katalog."
                  : "Tidak ada produk yang cocok dengan filter atau kata kunci."}
              </p>
              {products.length === 0 && (
                <Link
                  href="/products/new"
                  className="inline-flex items-center bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-4 py-2 rounded-xl text-sm transition-colors"
                >
                  + Tambah Produk Pertama
                </Link>
              )}
            </div>
          ) : (
            <section className="grid gap-4">
              {visibleProducts.map((item) => {
                const isActive = (item.status || "active") === "active";
                const level = item.demand_level || "medium";
                return (
                  <article
                    key={item.id}
                    className="bg-slate-900/65 hover:bg-slate-900/90 border border-slate-800/80 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      {item.image_url && (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="h-20 w-20 sm:h-24 sm:w-24 object-cover rounded-xl border border-slate-800 bg-slate-950 shrink-0"
                        />
                      )}

                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-medium">
                            {item.category || "Umum"}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-800/70 text-slate-400">
                            {item.marketplace || "Marketplace"}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-medium ${
                              level === "high"
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/25"
                                : level === "low"
                                ? "bg-sky-500/10 text-sky-300 border border-sky-500/20"
                                : "bg-amber-500/10 text-amber-300 border border-amber-500/20"
                            }`}
                          >
                            {demandLabel(level)}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-medium ${
                              isActive
                                ? "bg-slate-800 text-slate-200"
                                : "bg-slate-800/60 text-slate-500"
                            }`}
                          >
                            {isActive ? "Aktif" : "Nonaktif"}
                          </span>
                          <span className="text-amber-300/90 font-semibold">
                            {Number(item.click_count ?? 0)} klik
                          </span>
                        </div>

                        <h2 className="text-base sm:text-lg font-bold text-white truncate">
                          {item.name}
                        </h2>

                        {item.commission_note && (
                          <p className="text-xs font-medium text-emerald-300/90">
                            Komisi / Riset: {item.commission_note}
                          </p>
                        )}

                        {item.description && (
                          <p className="text-xs sm:text-sm text-slate-400 line-clamp-2">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyTrack(item.id)}
                        className="bg-slate-950 hover:bg-slate-800 text-amber-300 border border-slate-800 px-3 py-2 rounded-xl text-xs font-semibold transition-colors"
                      >
                        {copiedId === item.id ? "✓ Link Tersalin" : "Salin /go"}
                      </button>

                      <Link
                        href={`/products/edit/${item.id}`}
                        className="bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-800 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors"
                      >
                        Edit
                      </Link>

                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => handleDelete(item.id, item.name)}
                        className="bg-slate-950 hover:bg-rose-500/15 text-rose-300 border border-slate-800 hover:border-rose-500/30 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors disabled:opacity-50"
                      >
                        {deletingId === item.id ? "Menghapus..." : "Hapus"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </main>
      </div>
    </AuthGuard>
  );
}