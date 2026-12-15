"use client";

import { useEffect, useMemo, useState } from "react";
import ControlNav from "../../src/components/ControlNav";
import AuthGuard from "../../src/components/AuthGuard";
import { supabase } from "../../src/lib/supabase";
import { ADMIN_WA_INTL, buildWhatsAppUrl } from "../../src/lib/whatsappContact";

interface ReportProduct {
  id: number;
  name: string;
  category: string | null;
  marketplace: string | null;
  price: number | null;
}

interface ClickRow {
  id: number;
  product_id: number | null;
  source: string | null;
  created_at: string;
}

export default function LaporanWaPage() {
  const [products, setProducts] = useState<ReportProduct[]>([]);
  const [clicks, setClicks] = useState<ClickRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [printedDateLabel, setPrintedDateLabel] = useState("");
  const [waDateLabel, setWaDateLabel] = useState("");

  useEffect(() => {
    const now = new Date();
    setPrintedDateLabel(
      now.toLocaleDateString("id-ID", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    );
    setWaDateLabel(
      now.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    );

    let active = true;

    async function loadReport() {
      setLoading(true);
      setErrorMsg(null);

      const [prodRes, clickRes] = await Promise.all([
        supabase
          .from("products")
          .select("id, name, category, marketplace, price")
          .order("id", { ascending: false }),
        supabase
          .from("clicks")
          .select("id, product_id, source, created_at")
          .order("created_at", { ascending: false })
          .limit(500),
      ]);

      if (!active) return;

      if (prodRes.error) {
        setErrorMsg(`Gagal memuat produk: ${prodRes.error.message}`);
      } else {
        setProducts((prodRes.data as ReportProduct[]) || []);
      }

      if (!clickRes.error && clickRes.data) {
        setClicks(clickRes.data as ClickRow[]);
      }

      setLoading(false);
    }

    loadReport();
    return () => {
      active = false;
    };
  }, []);

  const summary = useMemo(() => {
    const byProduct = new Map<
      number,
      { total: number; sources: Record<string, number> }
    >();
    const bySource: Record<string, number> = {};

    for (const c of clicks) {
      const src = (c.source || "direct").toLowerCase();
      bySource[src] = (bySource[src] || 0) + 1;

      if (c.product_id) {
        const entry = byProduct.get(c.product_id) || {
          total: 0,
          sources: {},
        };
        entry.total += 1;
        entry.sources[src] = (entry.sources[src] || 0) + 1;
        byProduct.set(c.product_id, entry);
      }
    }

    const rows = products.map((p) => {
      const stat = byProduct.get(p.id) || { total: 0, sources: {} };
      return {
        ...p,
        totalClicks: stat.total,
        sources: stat.sources,
      };
    });

    rows.sort((a, b) => b.totalClicks - a.totalClicks);

    return {
      totalClicks: clicks.length,
      totalProducts: products.length,
      bySource,
      rows,
    };
  }, [products, clicks]);

  const waSummaryText = useMemo(() => {
    const topLines = summary.rows
      .slice(0, 5)
      .map(
        (r, i) =>
          `${i + 1}. *${r.name}* — ${r.totalClicks} klik${
            r.price && r.price > 0
              ? ` (Rp ${r.price.toLocaleString("id-ID")})`
              : ""
          }`
      );

    const sourceLines = Object.entries(summary.bySource)
      .sort((a, b) => b[1] - a[1])
      .map(([src, count]) => `• ${src}: ${count} klik`);

    return [
      `📊 *LAPORAN KAU AFFILIATE CENTER*`,
      waDateLabel ? `Tanggal: ${waDateLabel}` : null,
      `Total Produk: ${summary.totalProducts} | Total Klik: ${summary.totalClicks}`,
      ``,
      `🏆 *Performa Produk Teratas:*`,
      ...(topLines.length > 0 ? topLines : ["- Belum ada data klik"]),
      ``,
      `📡 *Klik per Kanal:*`,
      ...(sourceLines.length > 0 ? sourceLines : ["- Belum ada data kanal"]),
    ]
      .filter((line): line is string => line !== null)
      .join("\n");
  }, [summary, waDateLabel]);

  async function handleCopyWa() {
    try {
      await navigator.clipboard.writeText(waSummaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt("Salin rekap laporan:", waSummaryText);
    }
  }

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#05070f] text-slate-100 print:min-h-0 print:bg-white print:text-slate-950">
        <ControlNav />

        <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 print:max-w-none print:space-y-4 print:px-0 print:py-2">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end print:border-slate-300 print:pb-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300 print:border-slate-300 print:bg-slate-100 print:text-slate-700">
                Rekap Performa & Cetak Laporan
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl print:text-slate-950">
                Laporan KAU Affiliate Center
              </h1>
              {printedDateLabel && (
                <p className="text-xs text-slate-400 print:text-slate-600">
                  Dicetak pada: {printedDateLabel}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2.5 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-300 sm:text-sm"
              >
                🖨️ Cetak / Simpan PDF
              </button>
              <button
                type="button"
                onClick={handleCopyWa}
                className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 sm:text-sm"
              >
                {copied ? "✓ Rekap WA Tersalin" : "Salin Rekap WA"}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300 print:hidden">
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
              Memuat data laporan...
            </div>
          ) : (
            <>
              <section className="grid gap-4 sm:grid-cols-3 print:grid-cols-3">
                <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 print:border-slate-300 print:bg-white">
                  <p className="text-xs uppercase tracking-wider text-slate-400 print:text-slate-600">
                    Total Produk
                  </p>
                  <p className="mt-1 text-2xl font-bold text-white print:text-slate-950">
                    {summary.totalProducts}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 print:border-slate-300 print:bg-white">
                  <p className="text-xs uppercase tracking-wider text-slate-400 print:text-slate-600">
                    Total Klik Redirect
                  </p>
                  <p className="mt-1 text-2xl font-bold text-amber-300 print:text-slate-950">
                    {summary.totalClicks}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 print:border-slate-300 print:bg-white">
                  <p className="text-xs uppercase tracking-wider text-slate-400 print:text-slate-600">
                    Kanal Aktif
                  </p>
                  <p className="mt-1 text-2xl font-bold text-emerald-300 print:text-slate-950">
                    {Object.keys(summary.bySource).length}
                  </p>
                </div>
              </section>

              <section className="overflow-hidden rounded-3xl border border-slate-800/80 bg-slate-900/50 print:rounded-none print:border-slate-300 print:bg-white">
                <div className="border-b border-slate-800/80 px-5 py-4 print:border-slate-300">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-sky-300 print:text-slate-900">
                    Rincian Klik per Produk
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-800/80 bg-slate-950/60 text-xs uppercase text-slate-400 print:border-slate-300 print:bg-slate-100 print:text-slate-800">
                      <tr>
                        <th className="px-4 py-3">Produk</th>
                        <th className="px-4 py-3">Kategori</th>
                        <th className="px-4 py-3">Harga</th>
                        <th className="px-4 py-3">Kanal</th>
                        <th className="px-4 py-3 text-right">Total Klik</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 print:divide-slate-300">
                      {summary.rows.map((row) => {
                        const kanalText = Object.entries(row.sources)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(", ");
                        return (
                          <tr key={row.id}>
                            <td className="px-4 py-3 font-medium text-white print:text-slate-950">
                              {row.name}
                            </td>
                            <td className="px-4 py-3 text-slate-400 print:text-slate-700">
                              {row.category || "-"}
                            </td>
                            <td className="px-4 py-3 text-slate-300 print:text-slate-800">
                              {row.price && row.price > 0
                                ? `Rp ${row.price.toLocaleString("id-ID")}`
                                : "-"}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-400 print:text-slate-700">
                              {kanalText || "-"}
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-amber-300 print:text-slate-950">
                              {row.totalClicks}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-5 print:hidden">
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  Pratinjau Ringkasan Siap Kirim ke WhatsApp
                </h2>
                <pre className="whitespace-pre-wrap rounded-2xl border border-slate-800/80 bg-slate-950/80 p-4 font-sans text-xs leading-relaxed text-slate-200 sm:text-sm">
                  {waSummaryText}
                </pre>
              </section>
            </>
          )}
        </main>
      </div>
    </AuthGuard>
  );
}
