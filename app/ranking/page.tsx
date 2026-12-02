"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../src/lib/supabase";
import AuthGuard from "../../src/components/AuthGuard";
import ControlNav from "../../src/components/ControlNav";

type Row = {
  r_product_id: number;
  r_name: string;
  r_category: string;
  r_clicks: number;
  r_units: number;
  r_commission: number;
  r_cvr: number;
};

const PERIODS = [
  { days: 7, label: "7 hari" },
  { days: 30, label: "30 hari" },
  { days: 90, label: "90 hari" },
  { days: 3650, label: "Semua waktu" },
];

const rupiah = (n: number) =>
  "Rp " + Number(n || 0).toLocaleString("id-ID");

export default function RankingPage() {
  const [days, setDays] = useState(30);
  const [category, setCategory] = useState("all");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const visible = useMemo(
    () =>
      category === "all"
        ? rows
        : rows.filter((r) => r.r_category === category),
    [rows, category]
  );

  const hasSales = rows.some((r) => r.r_units > 0);

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#020617] text-slate-100">
        <ControlNav />
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="border-b border-slate-800/80 pb-5 space-y-1.5">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
              Analitik Produk
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Ranking Produk Terlaris
            </h1>
            <p className="text-sm text-slate-400">
              Diurutkan berdasarkan komisi, unit terjual, lalu jumlah klik.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm"
            >
              {PERIODS.map((p) => (
                <option key={p.days} value={p.days}>
                  {p.label}
                </option>
              ))}
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm"
            >
              <option value="all">Semua kategori</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {errorMsg && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl px-4 py-3 text-sm">
              {errorMsg}
            </div>
          )}

          {!loading && !errorMsg && !hasSales && (
            <div className="bg-amber-500/10 border border-amber-500/30 text-amber-200 rounded-xl px-4 py-3 text-sm">
              Belum ada catatan penjualan pada periode ini, jadi urutan saat ini
              hanya berdasarkan klik. Catat penjualan di halaman Penjualan agar
              ranking mencerminkan komisi.
            </div>
          )}

          <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl overflow-x-auto">
            {loading ? (
              <p className="p-6 text-sm text-slate-400">Memuat ranking...</p>
            ) : visible.length === 0 ? (
              <p className="p-6 text-sm text-slate-400">Belum ada data.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Produk</th>
                    <th className="px-4 py-3 text-right">Klik</th>
                    <th className="px-4 py-3 text-right">Terjual</th>
                    <th className="px-4 py-3 text-right">CVR</th>
                    <th className="px-4 py-3 text-right">Komisi</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((r, i) => (
                    <tr
                      key={r.r_product_id}
                      className="border-b border-slate-800/60 last:border-0"
                    >
                      <td className="px-4 py-3 font-semibold text-amber-300">
                        {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">{r.r_name}</p>
                        <p className="text-xs text-slate-500">{r.r_category}</p>
                      </td>
                      <td className="px-4 py-3 text-right text-amber-300">
                        {r.r_clicks}
                      </td>
                      <td className="px-4 py-3 text-right text-sky-300">
                        {r.r_units}
                      </td>
                      <td className="px-4 py-3 text-right">{r.r_cvr}%</td>
                      <td className="px-4 py-3 text-right text-emerald-400">
                        {rupiah(r.r_commission)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </main>
      </div>
    </AuthGuard>
  );
}