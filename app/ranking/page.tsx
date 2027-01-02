"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AuthGuard from "../../src/components/AuthGuard";
import ControlNav from "../../src/components/ControlNav";
import { MobileSelect } from "@/src/components/MobileSelect";
import { supabase } from "../../src/lib/supabase";

type Row = {
  r_product_id: number;
  r_name: string;
  r_category: string;
  r_clicks: number;
  r_units: number;
  r_commission: number;
  r_cvr: number;
};

type ViewFilter = "all" | "optimize" | "closing";

const PERIODS = [
  { days: 7, label: "7 hari" },
  { days: 30, label: "30 hari" },
  { days: 90, label: "90 hari" },
  { days: 3650, label: "Semua waktu" },
];

const SHARE_BASE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  "https://kau-affiliate-center.vercel.app"
).replace(/\/$/, "");

// Ambang awal realistis agar detektor langsung aktif pada tahap validasi produk
const OPTIMIZE_CLICK_THRESHOLD = 5;

const rupiah = (n: number) =>
  "Rp " + Number(n || 0).toLocaleString("id-ID");

function buildShareLink(productId: number): string {
  return `${SHARE_BASE_URL}/go/${encodeURIComponent(String(productId))}?src=wa`;
}

function buildPlainWaDraft(row: Row): string {
  const cleanName = row.r_name.trim();
  const cat = row.r_category?.trim() || "kebutuhan harian";
  const link = buildShareLink(row.r_product_id);
  return [
    `Lagi cari ${cleanName}?`,
    "",
    `Kalau lagi butuh produk dari kategori ${cat}, coba cek varian terbaru, ulasan pembeli asli, dan promo aktifnya di halaman resmi toko sebelum stoknya habis.`,
    "",
    "Buka detail produknya lewat link ini ya:",
    link,
  ].join("\n");
}

function isNeedsOptimization(row: Row): boolean {
  const clicks = Number(row.r_clicks) || 0;
  const units = Number(row.r_units) || 0;
  return clicks >= OPTIMIZE_CLICK_THRESHOLD && units === 0;
}

function getOptimizationTip(row: Row): string {
  const clicks = Number(row.r_clicks) || 0;
  if (clicks >= 15) {
    return "Klik ramai tapi 0 terjual: cek harga/stok toko, uji link lain, atau ganti total sudut hook.";
  }
  return "Ada minat klik: coba ulangi share WA pakai sudut masalah & solusi atau naikkan ke urutan atas /bio.";
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Lanjut ke fallback textarea untuk WebView Android
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export default function RankingPage() {
  const [days, setDays] = useState(30);
  const [category, setCategory] = useState("all");
  const [viewFilter, setViewFilter] = useState<ViewFilter>("all");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setErrorMsg(null);

    supabase.rpc("product_ranking", { p_days: days }).then(({ data, error }) => {
      if (!mounted) return;
      if (error) {
        setErrorMsg(`Gagal memuat ranking: ${error.message}`);
        setRows([]);
      } else {
        setRows((data as Row[]) ?? []);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
    };
  }, [days]);

  const categories = useMemo(
    () => Array.from(new Set(rows.map((r) => r.r_category))).sort(),
    [rows]
  );

  const byCategory = useMemo(
    () =>
      category === "all"
        ? rows
        : rows.filter((r) => r.r_category === category),
    [rows, category]
  );

  const summary = useMemo(() => {
    let totalClicks = 0;
    let totalUnits = 0;
    let totalCommission = 0;
    let optimizeCount = 0;
    let closingCount = 0;

    for (const r of byCategory) {
      totalClicks += Number(r.r_clicks) || 0;
      totalUnits += Number(r.r_units) || 0;
      totalCommission += Number(r.r_commission) || 0;
      if (isNeedsOptimization(r)) optimizeCount++;
      if ((Number(r.r_units) || 0) > 0) closingCount++;
    }

    return {
      totalClicks,
      totalUnits,
      totalCommission,
      optimizeCount,
      closingCount,
    };
  }, [byCategory]);

  const visible = useMemo(() => {
    if (viewFilter === "optimize") {
      return byCategory.filter((r) => isNeedsOptimization(r));
    }
    if (viewFilter === "closing") {
      return byCategory.filter((r) => (Number(r.r_units) || 0) > 0);
    }
    return byCategory;
  }, [byCategory, viewFilter]);

  const hasSales = rows.some((r) => (Number(r.r_units) || 0) > 0);

  async function handleCopy(key: string, text: string) {
    const ok = await copyTextSafe(text);
    setCopiedState(ok ? key : `err:${key}`);
    setTimeout(() => {
      setCopiedState((prev) => (prev === key || prev === `err:${key}` ? null : prev));
    }, 2200);
  }

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#020617] text-slate-100">
        <ControlNav />
        <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-5">
            <div className="space-y-1.5">
              <span className="inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                Analitik Produk &amp; Detektor Konversi
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Ranking Produk Terlaris
              </h1>
              <p className="text-sm text-slate-400">
                Diurutkan berdasarkan komisi, unit terjual, lalu jumlah klik.
                Produk dengan {OPTIMIZE_CLICK_THRESHOLD}+ klik &amp; 0 terjual otomatis ditandai agar cepat dioptimasi.
              </p>
            </div>
            <Link
              href="/sales"
              className="inline-flex items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
            >
              + Catat Penjualan / Komisi
            </Link>
          </div>

          {/* Filter Periode & Kategori */}
          <div className="flex flex-wrap items-center gap-3">
            <MobileSelect
              value={String(days)}
              onChange={(v) => setDays(Number(v))}
              placeholder="Pilih Periode"
              options={PERIODS.map((p) => ({
                value: String(p.days),
                label: p.label,
              }))}
            />
            <MobileSelect
              value={category}
              onChange={setCategory}
              placeholder="Pilih Kategori"
              options={[
                { value: "all", label: "Semua kategori" },
                ...categories.map((c) => ({ value: c, label: c })),
              ]}
            />
          </div>

          {/* Ringkasan KPI */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/65 p-4">
              <p className="text-xs text-slate-400">Total Klik</p>
              <p className="mt-1 text-2xl font-bold text-amber-300">
                {summary.totalClicks.toLocaleString("id-ID")}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/65 p-4">
              <p className="text-xs text-slate-400">Unit Terjual</p>
              <p className="mt-1 text-2xl font-bold text-sky-300">
                {summary.totalUnits.toLocaleString("id-ID")}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/80 bg-slate-900/65 p-4">
              <p className="text-xs text-slate-400">Total Komisi</p>
              <p className="mt-1 text-2xl font-bold text-emerald-400">
                {rupiah(summary.totalCommission)}
              </p>
            </div>
            <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4">
              <p className="text-xs text-rose-200">Perlu Optimasi ({OPTIMIZE_CLICK_THRESHOLD}+ klik, 0 jual)</p>
              <p className="mt-1 text-2xl font-bold text-rose-300">
                {summary.optimizeCount}
              </p>
            </div>
          </div>

          {/* Tab Filter Cepat */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: `Semua (${byCategory.length})` },
                { id: "optimize", label: `Perlu Optimasi (${summary.optimizeCount})` },
                { id: "closing", label: `Sudah Closing (${summary.closingCount})` },
              ] as { id: ViewFilter; label: string }[]
            ).map((tab) => {
              const active = viewFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewFilter(tab.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? tab.id === "optimize"
                        ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
                        : "border-amber-400/60 bg-amber-500/20 text-amber-200"
                      : "border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {errorMsg}
            </div>
          )}

          {!loading && !errorMsg && !hasSales && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              Belum ada catatan penjualan pada periode ini, jadi urutan saat ini
              berdasarkan klik. Catat penjualan di halaman Penjualan agar detektor
              &amp; ranking langsung mencerminkan komisi asli.
            </div>
          )}

          {!loading && !errorMsg && summary.optimizeCount > 0 && viewFilter !== "closing" && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              Terdeteksi <strong>{summary.optimizeCount} produk</strong> dengan klik tinggi
              tetapi belum ada penjualan tercatat. Klik tombol{" "}
              <strong>Perlu Optimasi</strong> di atas untuk cek saran aksi cepat &amp; salin
              draf Status WA polos.
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/65">
            {loading ? (
              <p className="p-6 text-sm text-slate-400">Memuat ranking...</p>
            ) : visible.length === 0 ? (
              <p className="p-6 text-sm text-slate-400">
                Belum ada produk pada filter ini.
              </p>
            ) : (
              <>
                {/* Tampilan Kartu Mobile (Ringan di Android APK) */}
                <div className="divide-y divide-slate-800/70 md:hidden">
                  {visible.map((r, i) => {
                    const needsOpt = isNeedsOptimization(r);
                    const linkKey = `link-${r.r_product_id}`;
                    const waKey = `wa-${r.r_product_id}`;
                    return (
                      <div key={r.r_product_id} className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-bold text-amber-300">
                                {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`}
                              </span>
                              <p className="truncate font-semibold text-white">
                                {r.r_name}
                              </p>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="text-slate-400">{r.r_category}</span>
                              {needsOpt ? (
                                <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 font-medium text-rose-300">
                                  Klik Tinggi · 0 Jual
                                </span>
                              ) : (Number(r.r_units) || 0) > 0 ? (
                                <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-medium text-emerald-300">
                                  Closing
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <span className="shrink-0 text-sm font-bold text-emerald-400">
                            {rupiah(r.r_commission)}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-950/60 p-2.5 text-center text-xs">
                          <div>
                            <p className="text-slate-500">Klik</p>
                            <p className="font-bold text-amber-300">{r.r_clicks}</p>
                          </div>
                          <div>
                            <p className="text-slate-500">Terjual</p>
                            <p className="font-bold text-sky-300">{r.r_units}</p>
                          </div>
                          <div>
                            <p className="text-slate-500">CVR</p>
                            <p className="font-bold text-slate-200">{r.r_cvr}%</p>
                          </div>
                        </div>

                        {needsOpt && (
                          <p className="rounded-lg border border-rose-500/20 bg-rose-500/5 px-2.5 py-1.5 text-[11px] text-rose-200">
                            {getOptimizationTip(r)}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopy(linkKey, buildShareLink(r.r_product_id))}
                            className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 active:scale-95"
                          >
                            {copiedState === linkKey ? "Link Disalin" : "Salin Link WA"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy(waKey, buildPlainWaDraft(r))}
                            className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 active:scale-95"
                          >
                            {copiedState === waKey ? "Teks WA Disalin" : "Salin WA Polos"}
                          </button>
                          <Link
                            href={`/products/edit/${r.r_product_id}`}
                            className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-300"
                          >
                            Edit
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tampilan Tabel Desktop */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wider text-slate-400">
                        <th className="px-4 py-3">#</th>
                        <th className="px-4 py-3">Produk &amp; Status</th>
                        <th className="px-4 py-3 text-right">Klik</th>
                        <th className="px-4 py-3 text-right">Terjual</th>
                        <th className="px-4 py-3 text-right">CVR</th>
                        <th className="px-4 py-3 text-right">Komisi</th>
                        <th className="px-4 py-3 text-right">Aksi Cepat</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((r, i) => {
                        const needsOpt = isNeedsOptimization(r);
                        const linkKey = `link-${r.r_product_id}`;
                        const waKey = `wa-${r.r_product_id}`;
                        return (
                          <tr
                            key={r.r_product_id}
                            className="border-b border-slate-800/60 last:border-0 hover:bg-slate-800/25"
                          >
                            <td className="px-4 py-3 align-top font-semibold text-amber-300">
                              {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
                            </td>
                            <td className="max-w-sm px-4 py-3 align-top">
                              <p className="font-medium text-white">{r.r_name}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                                <span className="text-slate-500">{r.r_category}</span>
                                {needsOpt ? (
                                  <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-300">
                                    Klik Tinggi · 0 Jual
                                  </span>
                                ) : (Number(r.r_units) || 0) > 0 ? (
                                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                                    Closing
                                  </span>
                                ) : null}
                              </div>
                              {needsOpt && (
                                <p className="mt-1.5 text-xs text-rose-200/90">
                                  {getOptimizationTip(r)}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right align-top font-medium text-amber-300">
                              {r.r_clicks}
                            </td>
                            <td className="px-4 py-3 text-right align-top font-medium text-sky-300">
                              {r.r_units}
                            </td>
                            <td className="px-4 py-3 text-right align-top">{r.r_cvr}%</td>
                            <td className="px-4 py-3 text-right align-top font-medium text-emerald-400">
                              {rupiah(r.r_commission)}
                            </td>
                            <td className="px-4 py-3 text-right align-top">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCopy(linkKey, buildShareLink(r.r_product_id))}
                                  className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700"
                                >
                                  {copiedState === linkKey ? "Disalin!" : "Link WA"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(waKey, buildPlainWaDraft(r))}
                                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/20"
                                >
                                  {copiedState === waKey ? "Teks Disalin!" : "WA Polos"}
                                </button>
                                <Link
                                  href={`/products/edit/${r.r_product_id}`}
                                  className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition hover:bg-slate-800"
                                >
                                  Edit
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </AuthGuard>
  );
}