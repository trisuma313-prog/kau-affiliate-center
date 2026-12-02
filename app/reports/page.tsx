"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ControlNav from "../../src/components/ControlNav";
import AuthGuard from "../../src/components/AuthGuard";
import { supabase } from "../../src/lib/supabase";

interface ProductRow {
  id: number | string;
  name: string;
  category: string | null;
  click_count: number | null;
}

interface ClickLogItem {
  id: number | string;
  product_id: number | string | null;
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

function isSameLocalDay(dateStr?: string | null, ref?: Date | null) {
  if (!dateStr || !ref) return false;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === ref.getFullYear() &&
    d.getMonth() === ref.getMonth() &&
    d.getDate() === ref.getDate()
  );
}

const rupiah = (n: number) => "Rp " + Number(n || 0).toLocaleString("id-ID");

export default function ReportsPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [logs, setLogs] = useState<ClickLogItem[]>([]);
  const [sales, setSales] = useState<SaleLogItem[]>([]);
  const [phone, setPhone] = useState("");
  const [scope, setScope] = useState<ReportScope>("all");
  const [todayRef, setTodayRef] = useState<Date | null>(null);
  const [reportDate, setReportDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const refreshAnalytics = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const now = new Date();
    setTodayRef(now);
    setReportDate(
      now.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    );

    const [prodRes, logRes, saleRes] = await Promise.all([
      supabase
        .from("products")
        .select("id, name, category, click_count")
        .order("click_count", { ascending: false }),
      supabase
        .from("click_logs")
        .select("id, product_id, source, created_at")
        .order("id", { ascending: false })
        .limit(300),
      supabase
        .from("sales_logs")
        .select("*")
        .order("id", { ascending: false })
        .limit(300),
    ]);

    const firstError = prodRes.error || logRes.error || saleRes.error;
    if (firstError) {
      setErrorMsg(
        `Sebagian data gagal dimuat: ${firstError.message}. Pastikan kamu sudah login sebagai admin.`
      );
    }

    setProducts((prodRes.data as ProductRow[]) ?? []);
    setLogs((logRes.data as ClickLogItem[]) ?? []);
    setSales((saleRes.data as SaleLogItem[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    refreshAnalytics();
  }, [refreshAnalytics]);

  const analytics = useMemo(() => {
    const filteredLogs =
      scope === "today"
        ? logs.filter((i) => isSameLocalDay(i.created_at, todayRef))
        : logs;
    const filteredSales =
      scope === "today"
        ? sales.filter((i) => isSameLocalDay(i.created_at, todayRef))
        : sales;

    const sourceMap: Record<string, number> = {};
    const clicksByProductId: Record<string, number> = {};

    for (const log of filteredLogs) {
      const key = (log.source || "direct").toLowerCase();
      sourceMap[key] = (sourceMap[key] || 0) + 1;
      const pid = String(log.product_id ?? "");
      if (pid) clicksByProductId[pid] = (clicksByProductId[pid] || 0) + 1;
    }

    const salesByKey: Record<
      string,
      { units: number; commission: number; transactions: number }
    > = {};

    for (const sale of filteredSales) {
      const key = sale.product_id
        ? `id:${String(sale.product_id)}`
        : `name:${(sale.product_name || "").trim().toLowerCase()}`;
      if (!salesByKey[key]) {
        salesByKey[key] = { units: 0, commission: 0, transactions: 0 };
      }
      salesByKey[key].units += Number(sale.quantity ?? 0);
      salesByKey[key].commission += Number(sale.commission ?? 0);
      salesByKey[key].transactions += 1;
    }

    const rows = products.map((prod) => {
      const pid = String(prod.id);
      const logClicks = clicksByProductId[pid] || 0;
      const catalogClicks = Number(prod.click_count ?? 0);
      const clicks =
        scope === "today" ? logClicks : Math.max(catalogClicks, logClicks);

      const info =
        salesByKey[`id:${pid}`] ||
        salesByKey[`name:${(prod.name || "").trim().toLowerCase()}`] || {
          units: 0,
          commission: 0,
          transactions: 0,
        };

      return {
        id: prod.id,
        name: prod.name,
        category: prod.category || "Umum",
        clicks,
        units: info.units,
        commission: info.commission,
        conversionRate:
          clicks > 0 ? ((info.units / clicks) * 100).toFixed(1) : "0.0",
      };
    });

    rows.sort((a, b) => {
      if (b.commission !== a.commission) return b.commission - a.commission;
      if (b.units !== a.units) return b.units - a.units;
      return b.clicks - a.clicks;
    });

    return {
      totalProducts: products.length,
      totalClicks:
        scope === "today"
          ? filteredLogs.length
          : Math.max(
              products.reduce((a, p) => a + Number(p.click_count ?? 0), 0),
              filteredLogs.length
            ),
      totalSalesCount: filteredSales.length,
      totalSoldUnits: filteredSales.reduce(
        (a, s) => a + Number(s.quantity ?? 0),
        0
      ),
      totalCommission: filteredSales.reduce(
        (a, s) => a + Number(s.commission ?? 0),
        0
      ),
      sourceMap,
      productRows: rows,
    };
  }, [products, logs, sales, scope, todayRef]);

  const waReportText = useMemo(() => {
    const scopeLabel =
      scope === "today" ? "REKAP HARIAN (HARI INI)" : "REKAP KESELURUHAN";

    const sourceLines = Object.entries(analytics.sourceMap)
      .map(([src, count]) => `- ${src.toUpperCase()}: ${count} klik`)
      .join("\n");

    const top = analytics.productRows
      .slice(0, 5)
      .map(
        (r, i) =>
          `${i + 1}. ${r.name}\n   Klik: ${r.clicks} | Terjual: ${r.units} unit | Komisi: ${rupiah(r.commission)} (CVR ${r.conversionRate}%)`
      )
      .join("\n");

    return [
      `📊 *LAPORAN AFFILIATE CONTROL CENTER*`,
      `Mode: ${scopeLabel}`,
      `Tanggal: ${reportDate || "-"}`,
      `Total Produk: ${analytics.totalProducts}`,
      `Total Klik: ${analytics.totalClicks}`,
      `Penjualan: ${analytics.totalSalesCount} transaksi (${analytics.totalSoldUnits} unit)`,
      `Total Komisi: ${rupiah(analytics.totalCommission)}`,
      ``,
      `*Klik per Sumber:*`,
      sourceLines || "- Belum ada data klik",
      ``,
      `*Performa Produk Unggulan:*`,
      top || "- Belum ada data produk",
    ].join("\n");
  }, [analytics, reportDate, scope]);

  // 08xxx -> 628xxx
  let cleanPhone = phone.replace(/\D/g, "");
  if (cleanPhone.startsWith("0")) cleanPhone = "62" + cleanPhone.slice(1);

  const waShareUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(waReportText)}`
    : `https://wa.me/?text=${encodeURIComponent(waReportText)}`;

  async function handleCopyReport() {
    try {
      await navigator.clipboard.writeText(waReportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Salin laporan ini:", waReportText);
    }
  }

  const stats = [
    { label: "Total Produk", value: String(analytics.totalProducts), color: "text-white" },
    { label: "Total Klik", value: analytics.totalClicks.toLocaleString("id-ID"), color: "text-amber-400" },
    { label: "Unit Terjual", value: analytics.totalSoldUnits.toLocaleString("id-ID"), color: "text-sky-400" },
    { label: "Total Komisi", value: rupiah(analytics.totalCommission), color: "text-emerald-400" },
  ];

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#05070f] text-slate-100">
        <ControlNav />
        <main className="mx-auto max-w-5xl space-y-7 px-4 py-8 sm:px-6">
          <div className="flex flex-col justify-between gap-5 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <span className="inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                Analitik & Pelaporan
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Laporan Klik, Komisi & WhatsApp
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-400">
                Performa klik, unit terjual, komisi, dan rasio konversi per
                produk dalam format laporan WhatsApp.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/80 p-1">
                {(
                  [
                    { key: "all", label: "Semua Waktu" },
                    { key: "today", label: "Hari Ini" },
                  ] as const
                ).map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => setScope(o.key)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                      scope === o.key
                        ? "bg-gradient-to-r from-amber-400 to-amber-500 font-semibold text-slate-950"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={refreshAnalytics}
                disabled={loading}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-400/40 hover:bg-slate-800 disabled:opacity-50"
              >
                {loading ? "Memuat..." : "🔄 Refresh"}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
              Memuat analitik klik dan penjualan...
            </div>
          ) : (
            <>
              <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {stats.map((s) => (
                  <div
                    key={s.label}
                    className="rounded-2xl border border-slate-800/80 bg-gradient-to-b from-slate-900/80 to-slate-950/80 p-4 sm:p-5"
                  >
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 sm:text-xs">
                      {s.label}
                    </p>
                    <p className={`mt-1 text-xl font-bold tracking-tight sm:text-3xl ${s.color}`}>
                      {s.value}
                    </p>
                  </div>
                ))}
              </section>

              <section className="space-y-4 rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/70 to-slate-950/80 p-5 shadow-xl shadow-black/20 sm:p-6">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Rincian Performa per Produk
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Diurutkan berdasarkan komisi, unit terjual, lalu klik.
                  </p>
                </div>

                {analytics.productRows.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    Belum ada produk untuk dianalisis.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                          <th className="py-2.5 pr-3">#</th>
                          <th className="py-2.5 pr-4">Produk</th>
                          <th className="px-3 py-2.5 text-right">Klik</th>
                          <th className="px-3 py-2.5 text-right">Terjual</th>
                          <th className="px-3 py-2.5 text-right">CVR</th>
                          <th className="py-2.5 pl-3 text-right">Komisi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {analytics.productRows.map((row, i) => (
                          <tr key={row.id} className="transition hover:bg-slate-900/50">
                            <td className="py-3 pr-3 font-semibold text-amber-300">
                              {i + 1}
                            </td>
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-white">{row.name}</div>
                              <div className="text-xs text-slate-500">{row.category}</div>
                            </td>
                            <td className="px-3 py-3 text-right font-medium text-amber-300">
                              {row.clicks}
                            </td>
                            <td className="px-3 py-3 text-right font-medium text-sky-300">
                              {row.units}
                            </td>
                            <td className="px-3 py-3 text-right text-slate-300">
                              {row.conversionRate}%
                            </td>
                            <td className="whitespace-nowrap py-3 pl-3 text-right font-semibold text-emerald-400">
                              {rupiah(row.commission)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="space-y-5 rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/70 to-slate-950/80 p-5 shadow-xl shadow-black/20 sm:p-6">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      Draf Laporan WhatsApp
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Salin teks atau buka langsung ke WhatsApp.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyReport}
                      className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-400/40 hover:bg-slate-900"
                    >
                      {copied ? "✓ Tersalin" : "Salin Teks"}
                    </button>
                    <a
                      href={waShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                    >
                      Kirim ke WhatsApp →
                    </a>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="wa-phone"
                    className="block text-xs font-medium text-slate-400"
                  >
                    Nomor WA tujuan (opsional, contoh 081234567890)
                  </label>
                  <input
                    id="wa-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="081234567890"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition focus:border-emerald-500/60 focus:outline-none sm:w-72"
                  />
                </div>

                <pre className="whitespace-pre-wrap rounded-2xl border border-slate-800/80 bg-slate-950/80 p-4 font-sans text-xs leading-relaxed text-slate-200 sm:p-5 sm:text-sm">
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