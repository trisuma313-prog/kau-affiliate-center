"use client";

import ControlNav from "../../src/components/ControlNav";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../src/lib/supabase";
import AuthGuard from "../../src/components/AuthGuard";
import type { Product } from "../../src/types/product";

interface ClickLogItem {
  id: number | string;
  product_id: number | string;
  source: string | null;
  created_at?: string | null;
}

interface SaleLogItem {
  id: number | string;
  product_id?: number | string | null;
  product_name: string;
  source: string | null;
  quantity: number;
  commission: number;
  created_at?: string | null;
}

type ReportScope = "all" | "today";

function isSameLocalDay(dateStr?: string | null, referenceDate?: Date | null) {
  if (!dateStr || !referenceDate) return false;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return false;
  return (
    parsed.getFullYear() === referenceDate.getFullYear() &&
    parsed.getMonth() === referenceDate.getMonth() &&
    parsed.getDate() === referenceDate.getDate()
  );
}

export default function ReportsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [logs, setLogs] = useState<ClickLogItem[]>([]);
  const [sales, setSales] = useState<SaleLogItem[]>([]);
  const [phone, setPhone] = useState<string>("");
  const [scope, setScope] = useState<ReportScope>("all");
  const [todayRef, setTodayRef] = useState<Date | null>(null);
  const [reportDate, setReportDate] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    const current = new Date();
    setTodayRef(current);
    setReportDate(
      current.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    );

    async function loadAnalytics() {
      setLoading(true);

      const [{ data: prodData }, { data: logData }, { data: saleData }] =
        await Promise.all([
          supabase
            .from("products")
            .select("*")
            .order("click_count", { ascending: false }),
          supabase
            .from("click_logs")
            .select("*")
            .order("id", { ascending: false })
            .limit(300),
          supabase
            .from("sales_logs")
            .select("*")
            .order("id", { ascending: false })
            .limit(300),
        ]);

      if (prodData) setProducts(prodData);
      if (logData) setLogs(logData);
      if (saleData) setSales(saleData);
      setLoading(false);
    }

    loadAnalytics();
  }, []);

  const scopedData = useMemo(() => {
    const filteredLogs =
      scope === "today"
        ? logs.filter((item) => isSameLocalDay(item.created_at, todayRef))
        : logs;

    const filteredSales =
      scope === "today"
        ? sales.filter((item) => isSameLocalDay(item.created_at, todayRef))
        : sales;

    return { filteredLogs, filteredSales };
  }, [logs, sales, scope, todayRef]);

  const analytics = useMemo(() => {
    const { filteredLogs, filteredSales } = scopedData;

    const sourceMap: Record<string, number> = {};
    const clicksByProductId: Record<string, number> = {};

    for (const log of filteredLogs) {
      const srcKey = (log.source || "direct").toLowerCase();
      sourceMap[srcKey] = (sourceMap[srcKey] || 0) + 1;

      const pid = String(log.product_id ?? "");
      if (pid) {
        clicksByProductId[pid] = (clicksByProductId[pid] || 0) + 1;
      }
    }

    const salesByProductKey: Record<
      string,
      { units: number; commission: number; transactions: number }
    > = {};

    for (const sale of filteredSales) {
      const key = sale.product_id
        ? `id:${String(sale.product_id)}`
        : `name:${sale.product_name.trim().toLowerCase()}`;

      if (!salesByProductKey[key]) {
        salesByProductKey[key] = { units: 0, commission: 0, transactions: 0 };
      }
      salesByProductKey[key].units += Number(sale.quantity ?? 0);
      salesByProductKey[key].commission += Number(sale.commission ?? 0);
      salesByProductKey[key].transactions += 1;
    }

    const productRows = products.map((prod) => {
      const pidStr = String(prod.id);
      const logClicks = clicksByProductId[pidStr] || 0;
      const catalogClicks = Number(prod.click_count ?? 0);
      const clicks = scope === "today" ? logClicks : Math.max(catalogClicks, logClicks);

      const byId = salesByProductKey[`id:${pidStr}`];
      const byName =
        salesByProductKey[`name:${(prod.name || "").trim().toLowerCase()}`];
      const saleInfo = byId || byName || {
        units: 0,
        commission: 0,
        transactions: 0,
      };

      const conversionRate =
        clicks > 0 ? ((saleInfo.units / clicks) * 100).toFixed(1) : "0.0";

      return {
        id: prod.id,
        name: prod.name,
        category: prod.category || "Umum",
        clicks,
        units: saleInfo.units,
        commission: saleInfo.commission,
        transactions: saleInfo.transactions,
        conversionRate,
      };
    });

    const sortedRows = [...productRows].sort((a, b) => {
      if (b.commission !== a.commission) return b.commission - a.commission;
      if (b.units !== a.units) return b.units - a.units;
      return b.clicks - a.clicks;
    });

    const totalClicks =
      scope === "today"
        ? filteredLogs.length
        : Math.max(
            products.reduce((acc, p) => acc + Number(p.click_count ?? 0), 0),
            filteredLogs.length
          );

    const totalSoldUnits = filteredSales.reduce(
      (acc, s) => acc + Number(s.quantity ?? 0),
      0
    );

    const totalCommission = filteredSales.reduce(
      (acc, s) => acc + Number(s.commission ?? 0),
      0
    );

    return {
      totalProducts: products.length,
      totalClicks,
      totalSalesCount: filteredSales.length,
      totalSoldUnits,
      totalCommission,
      sourceMap,
      productRows: sortedRows,
    };
  }, [products, scopedData, scope]);

  const waReportText = useMemo(() => {
    const scopeLabel =
      scope === "today" ? "REKAP HARIAN (HARI INI)" : "REKAP KESELURUHAN";

    const sourceLines = Object.entries(analytics.sourceMap)
      .map(([src, count]) => `- ${src.toUpperCase()}: ${count} klik`)
      .join("\n");

    const topBreakdown = analytics.productRows
      .slice(0, 5)
      .map(
        (row, idx) =>
          `${idx + 1}. ${row.name}\n   Klik: ${row.clicks} | Terjual: ${row.units} unit | Komisi: Rp ${row.commission.toLocaleString("id-ID")} (CVR ${row.conversionRate}%)`
      )
      .join("\n");

    return [
      `📊 *LAPORAN AFFILIATE CONTROL CENTER*`,
      `Mode: ${scopeLabel}`,
      `Tanggal: ${reportDate || "-"}`,
      `Total Produk: ${analytics.totalProducts}`,
      `Total Klik: ${analytics.totalClicks}`,
      `Penjualan: ${analytics.totalSalesCount} transaksi (${analytics.totalSoldUnits} unit)`,
      `Total Komisi: Rp ${analytics.totalCommission.toLocaleString("id-ID")}`,
      ``,
      `*Klik per Sumber:*`,
      sourceLines || "- Belum ada data klik",
      ``,
      `*Performa Produk Unggulan:*`,
      topBreakdown || "- Belum ada data produk",
    ].join("\n");
  }, [analytics, reportDate, scope]);

  const cleanPhone = phone.replace(/\D/g, "");
  const waShareUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waReportText)}`
    : `https://wa.me/?text=${encodeURIComponent(waReportText)}`;

  async function handleCopyReport() {
    await navigator.clipboard.writeText(waReportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#020617] text-slate-100">
        <ControlNav />
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div className="space-y-1.5">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                Analitik & Pelaporan
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Laporan Klik, Komisi & WhatsApp
              </h1>
              <p className="text-sm text-slate-400 max-w-2xl">
                Analisis performa klik, unit terjual, komisi, dan rasio konversi per produk dalam format laporan WhatsApp.
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-1 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setScope("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  scope === "all"
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Semua Waktu
              </button>
              <button
                type="button"
                onClick={() => setScope("today")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  scope === "today"
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Hari Ini
              </button>
            </div>
          </div>

          {loading ? (
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-6 text-sm text-slate-400">
              Memuat analitik klik dan penjualan...
            </div>
          ) : (
            <>
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 space-y-1.5">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Total Produk
                  </p>
                  <p className="text-3xl font-bold tracking-tight text-white">
                    {analytics.totalProducts}
                  </p>
                </div>
                <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 space-y-1.5">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Total Klik
                  </p>
                  <p className="text-3xl font-bold tracking-tight text-amber-400">
                    {analytics.totalClicks}
                  </p>
                </div>
                <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 space-y-1.5">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Unit Terjual
                  </p>
                  <p className="text-3xl font-bold tracking-tight text-sky-400">
                    {analytics.totalSoldUnits}
                  </p>
                </div>
                <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 space-y-1.5">
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Total Komisi
                  </p>
                  <p className="text-2xl sm:text-3xl font-bold tracking-tight text-emerald-400">
                    Rp {analytics.totalCommission.toLocaleString("id-ID")}
                  </p>
                </div>
              </section>

              <section className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg shadow-black/20">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      Rincian Performa per Produk
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Diurutkan berdasarkan komisi tertinggi, unit terjual, dan jumlah klik.
                    </p>
                  </div>
                </div>

                {analytics.productRows.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    Belum ada produk untuk dianalisis.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 text-xs uppercase tracking-wider">
                          <th className="py-2.5 pr-4">Produk</th>
                          <th className="py-2.5 px-3">Klik</th>
                          <th className="py-2.5 px-3">Terjual</th>
                          <th className="py-2.5 px-3">CVR</th>
                          <th className="py-2.5 pl-3 text-right">Komisi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {analytics.productRows.map((row) => (
                          <tr key={row.id} className="hover:bg-slate-900/50">
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-white">
                                {row.name}
                              </div>
                              <div className="text-xs text-slate-400">
                                {row.category}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-amber-300 font-medium">
                              {row.clicks}
                            </td>
                            <td className="py-3 px-3 text-sky-300 font-medium">
                              {row.units} unit
                            </td>
                            <td className="py-3 px-3 text-slate-300">
                              {row.conversionRate}%
                            </td>
                            <td className="py-3 pl-3 text-right font-semibold text-emerald-400">
                              Rp {row.commission.toLocaleString("id-ID")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-5 shadow-lg shadow-black/20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      Draf Laporan WhatsApp
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Salin teks atau buka langsung ke WhatsApp untuk dibagikan.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyReport}
                      className="bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-800 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors"
                    >
                      {copied ? "✓ Laporan Tersalin" : "Salin Teks"}
                    </button>
                    <a
                      href={waShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
                    >
                      Kirim ke WhatsApp →
                    </a>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-400">
                    Nomor WA Tujuan (Opsional, format 628xxxx)
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Contoh: 6281234567890"
                    className="w-full sm:w-72 rounded-xl px-3.5 py-2 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/70 transition-colors"
                  />
                </div>

                <pre className="bg-slate-950/90 border border-slate-800/80 rounded-xl p-4 sm:p-5 text-xs sm:text-sm text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
                  {waReportText}
                </pre>
              </section>
            </>
          )}
        </main>
      </div>
    </AuthGuard>
  );
}