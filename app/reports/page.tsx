"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AuthGuard from "../../src/components/AuthGuard";
import ControlNav from "../../src/components/ControlNav";
import { supabase } from "../../src/lib/supabase";
import {
  getChannelLabel,
  parseShareMap,
  type ShareMap,
  type ShareRecord,
} from "../../src/lib/share-tracker";

interface ProductRow {
  id: number;
  name: string;
  marketplace: string | null;
  click_count: number | null;
  share_count: number | null;
  last_shared_at: string | null;
  price: number | null;
}

interface ClickRow {
  id: number;
  product_id: number | null;
  source: string | null;
  created_at: string | null;
}

type PeriodKey = "7" | "30" | "all";
type ThresholdKey = 1 | 3 | 5;

const STORAGE_PREFIX = "kau_share_tracker_v1";
const CLICK_CHUNK_SIZE = 100;
const MAX_CLICKS_LOADED = 2000;
const INITIAL_EVAL_LIMIT = 20;

function sanitizeScope(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
}

function mergeShareRecord(
  prev: ShareRecord | undefined,
  next: ShareRecord
): ShareRecord {
  if (!prev) return next;
  const prevChannels = Array.isArray(prev.channels) ? prev.channels : [];
  const nextChannels = Array.isArray(next.channels) ? next.channels : [];
  const mergedChannels = Array.from(new Set([...prevChannels, ...nextChannels]));
  const pickNext = (next.sharedAt || "") >= (prev.sharedAt || "");
  return {
    sharedAt: pickNext ? next.sharedAt : prev.sharedAt,
    shareCount: Math.max(Number(prev.shareCount || 0), Number(next.shareCount || 0)),
    syncedCount: Math.max(Number(prev.syncedCount || 0), Number(next.syncedCount || 0)),
    lastChannel: pickNext ? next.lastChannel : prev.lastChannel,
    channels: mergedChannels,
  };
}

/** Baca riwayat share manual dari localStorage KHUSUS milik user yang sedang login */
function readOwnLocalShareMap(
  userId?: string | null,
  email?: string | null
): { map: ShareMap; matchedKeys: string[] } {
  if (typeof window === "undefined") return { map: {}, matchedKeys: [] };
  const candidates = new Set<string>();
  if (userId) candidates.add(`${STORAGE_PREFIX}:${sanitizeScope(userId)}`);
  if (email) {
    candidates.add(`${STORAGE_PREFIX}:${sanitizeScope(email)}`);
    candidates.add(`${STORAGE_PREFIX}:${sanitizeScope(email.toLowerCase())}`);
  }

  const merged: ShareMap = {};
  const matchedKeys: string[] = [];
  try {
    for (const key of candidates) {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = parseShareMap(raw);
      const entries = Object.entries(parsed);
      if (entries.length === 0) continue;
      matchedKeys.push(key);
      for (const [pid, rec] of entries) {
        merged[pid] = mergeShareRecord(merged[pid], rec);
      }
    }
  } catch {
    // Abaikan jika storage diblokir browser/WebView
  }
  return { map: merged, matchedKeys };
}

function formatSourceLabel(src: string): string {
  const s = src.toLowerCase();
  if (s === "wa") return "Status / Chat WhatsApp";
  if (s === "catalog") return "Katalog Utama (/)";
  if (s === "bio") return "Bio Link (/bio)";
  if (s === "room") return "Room Marketplace (/room)";
  if (s === "fb") return "Facebook";
  if (s === "tg") return "Telegram";
  if (s === "tiktok") return "TikTok";
  if (s === "ig") return "Instagram";
  if (s === "direct") return "Langsung / Tanpa Tag";
  return src.toUpperCase();
}

function getWibHour(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return (d.getUTCHours() + 7) % 24;
}

async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Lanjut ke fallback WebView
    }
  }
  if (typeof document !== "undefined") {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.style.top = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) return true;
    } catch {
      // Lanjut ke prompt manual
    }
  }
  if (typeof window !== "undefined") {
    return window.prompt("Salin ringkasan analitik ini:", text) !== null;
  }
  return false;
}

export default function ReportsAnalyticsPage() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [clicks, setClicks] = useState<ClickRow[]>([]);
  const [localShares, setLocalShares] = useState<ShareMap>({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clickWarning, setClickWarning] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodKey>("30");
  const [threshold, setThreshold] = useState<ThresholdKey>(3);
  const [showAllEval, setShowAllEval] = useState(false);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadAnalytics() {
      try {
        const { data: userRes, error: userErr } = await supabase.auth.getUser();
        if (!active) return;
        if (userErr) {
          setErrorMsg(`Sesi login bermasalah: ${userErr.message}`);
          setLoading(false);
          return;
        }

        const user = userRes.user;
        const ownLocal = readOwnLocalShareMap(user?.id, user?.email);
        setLocalShares(ownLocal.map);

        // Query products via session client (isolasi multi-tenant mengikuti RLS)
        const { data: prodData, error: prodErr } = await supabase
          .from("products")
          .select("id, name, marketplace, click_count, share_count, last_shared_at, price")
          .order("click_count", { ascending: false });

        if (!active) return;
        if (prodErr) {
          setErrorMsg(`Gagal memuat produk: ${prodErr.message}`);
          setProducts([]);
          setClicks([]);
          setLoading(false);
          return;
        }

        const loadedProducts = (prodData as ProductRow[] | null) ?? [];
        setProducts(loadedProducts);

        // Kunci query clicks hanya ke product_id milik user ini
        const productIds = loadedProducts.map((p) => p.id);
        const collected: ClickRow[] = [];
        const seenIds = new Set<number>();
        let warn: string | null = null;

        for (let i = 0; i < productIds.length; i += CLICK_CHUNK_SIZE) {
          const chunk = productIds.slice(i, i + CLICK_CHUNK_SIZE);
          const { data: clickData, error: clickErr } = await supabase
            .from("clicks")
            .select("id, product_id, source, created_at")
            .in("product_id", chunk)
            .order("id", { ascending: false })
            .limit(1000);

          if (!active) return;
          if (clickErr) {
            warn = clickErr.message;
            break;
          }
          for (const row of (clickData as ClickRow[] | null) ?? []) {
            if (!seenIds.has(row.id)) {
              seenIds.add(row.id);
              collected.push(row);
            }
          }
          if (collected.length >= MAX_CLICKS_LOADED) break;
        }

        collected.sort((a, b) => b.id - a.id);
        setClicks(collected.slice(0, MAX_CLICKS_LOADED));
        setClickWarning(warn);
        setErrorMsg(null);
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : "Terjadi kesalahan memuat analitik.";
        setErrorMsg(msg);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadAnalytics();
    return () => {
      active = false;
    };
  }, [refreshTick]);

  const enrichedProducts = useMemo(() => {
    return products.map((p) => {
      const dbShares = Number(p.share_count || 0);
      const localRec = localShares[String(p.id)];
      const rawManualShares = Number(localRec?.shareCount || 0);
      const syncedLocal = Number(localRec?.syncedCount || 0);
      const manualShares = Math.max(0, rawManualShares - syncedLocal);
      const totalShares = dbShares + manualShares;
      const totalClicks = Number(p.click_count || 0);
      return {
        ...p,
        dbShares,
        manualShares,
        totalShares,
        totalClicks,
        lastChannel: localRec?.lastChannel,
      };
    });
  }, [products, localShares]);

  const productMap = useMemo(
    () => new Map(enrichedProducts.map((p) => [p.id, p])),
    [enrichedProducts]
  );

  const filteredClicks = useMemo(() => {
    if (period === "all") return clicks;
    const days = Number(period);
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return clicks.filter((c) => {
      if (!c.created_at) return false;
      const ts = new Date(c.created_at).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    });
  }, [clicks, period]);

  const analytics = useMemo(() => {
    const sourceMap = new Map<string, number>();
    const slotCounts = { pagi: 0, siang: 0, malam: 0, diniHari: 0 };
    const periodProductClicks = new Map<number, number>();

    for (const c of filteredClicks) {
      const key = String(c.source || "direct").toLowerCase().trim() || "direct";
      sourceMap.set(key, (sourceMap.get(key) || 0) + 1);

      const wibHour = getWibHour(c.created_at);
      if (wibHour !== null) {
        if (wibHour >= 5 && wibHour <= 10) slotCounts.pagi += 1;
        else if (wibHour >= 11 && wibHour <= 16) slotCounts.siang += 1;
        else if (wibHour >= 17 && wibHour <= 23) slotCounts.malam += 1;
        else slotCounts.diniHari += 1;
      }

      if (c.product_id) {
        const pid = Number(c.product_id);
        periodProductClicks.set(pid, (periodProductClicks.get(pid) || 0) + 1);
      }
    }

    const sourceStats = Array.from(sourceMap.entries())
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count);

    const timeSlots = [
      { key: "pagi", label: "Pagi (05.00-10.59 WIB)", count: slotCounts.pagi },
      { key: "siang", label: "Siang (11.00-16.59 WIB)", count: slotCounts.siang },
      { key: "malam", label: "Malam (17.00-23.59 WIB)", count: slotCounts.malam },
      { key: "diniHari", label: "Dini Hari (00.00-04.59 WIB)", count: slotCounts.diniHari },
    ];
    const totalTimeClicks = timeSlots.reduce((sum, s) => sum + s.count, 0);
    const bestSlot =
      totalTimeClicks > 0
        ? [...timeSlots].sort((a, b) => b.count - a.count)[0]
        : null;

    const topPeriodProducts = Array.from(periodProductClicks.entries())
      .map(([productId, periodClicks]) => ({
        productId,
        periodClicks,
        product: productMap.get(productId),
      }))
      .filter((item) => Boolean(item.product))
      .sort((a, b) => b.periodClicks - a.periodClicks)
      .slice(0, 5);

    return {
      sourceStats,
      bestSource: sourceStats[0] ?? null,
      timeSlots,
      totalTimeClicks,
      bestSlot,
      topPeriodProducts,
    };
  }, [filteredClicks, productMap]);

  const totalProductClicks = useMemo(
    () => enrichedProducts.reduce((sum, p) => sum + p.totalClicks, 0),
    [enrichedProducts]
  );

  const totalBotShares = useMemo(
    () => enrichedProducts.reduce((sum, p) => sum + p.dbShares, 0),
    [enrichedProducts]
  );

  const totalManualShares = useMemo(
    () => enrichedProducts.reduce((sum, p) => sum + p.manualShares, 0),
    [enrichedProducts]
  );

  const topAllTime = useMemo(
    () => enrichedProducts.filter((p) => p.totalClicks > 0).slice(0, 5),
    [enrichedProducts]
  );

  const needEvaluation = useMemo(
    () =>
      enrichedProducts
        .filter((p) => p.totalShares >= threshold && p.totalClicks === 0)
        .sort((a, b) => b.totalShares - a.totalShares),
    [enrichedProducts, threshold]
  );

  const visibleEval = showAllEval
    ? needEvaluation
    : needEvaluation.slice(0, INITIAL_EVAL_LIMIT);

  const periodLabel =
    period === "7" ? "7 Hari" : period === "30" ? "30 Hari" : "Semua Log";

  async function handleCopySummary() {
    const lines: string[] = [
      `REKAP ANALITIK AFFILIATE (${periodLabel})`,
      `Total Klik Produk: ${totalProductClicks}`,
      `Total Sebar: ${totalBotShares + totalManualShares}x (Tersinkron DB: ${totalBotShares}x${totalManualShares > 0 ? ` | Lokal belum sinkron: ${totalManualShares}x` : ""})`,
      `Log Klik Periode Ini: ${filteredClicks.length}`,
    ];
    if (analytics.bestSource) {
      lines.push(
        `Sumber Terbaik: ${formatSourceLabel(analytics.bestSource.source)} (${analytics.bestSource.count} klik)`
      );
    }
    if (analytics.bestSlot) {
      lines.push(
        `Jam Ramai WIB: ${analytics.bestSlot.label} (${analytics.bestSlot.count} klik)`
      );
    }
    lines.push(
      `Perlu Evaluasi (Sebar >= ${threshold}x, 0 klik): ${needEvaluation.length} produk`
    );
    if (needEvaluation.length > 0) {
      needEvaluation.slice(0, 5).forEach((p, idx) => {
        lines.push(`${idx + 1}. ${p.name} (${p.totalShares}x sebar, 0 klik)`);
      });
    }
    const ok = await copyTextSafely(lines.join("\n"));
    if (ok) {
      setCopyNotice("Ringkasan analitik tersalin ke clipboard!");
      setTimeout(() => setCopyNotice(null), 2600);
    }
  }

  function handleReload() {
    setLoading(true);
    setErrorMsg(null);
    setRefreshTick((n) => n + 1);
  }

  return (
    <AuthGuard>
      <div className="kau-rep-page min-h-screen">
        <ControlNav />
        <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
          {/* Header */}
          <div className="kau-rep-header flex flex-col gap-3 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <span className="kau-rep-pill-badge inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold">
                Analitik Pro &amp; Evaluasi Produk
              </span>
              <h1 className="kau-rep-title text-2xl font-bold tracking-tight sm:text-3xl">
                Sumber Klik, Jam Ramai &amp; Evaluasi
              </h1>
              <p className="kau-rep-muted text-sm">
                Data terisolasi khusus akun Anda. Deteksi produk yang sudah disebar tapi belum memancing klik.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopySummary()}
                disabled={loading}
                className="kau-rep-btn-accent rounded-xl border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50"
              >
                Salin Ringkasan WA
              </button>
              <button
                type="button"
                onClick={handleReload}
                disabled={loading}
                className="kau-rep-btn-subtle rounded-xl border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50"
              >
                Muat Ulang
              </button>
              <Link
                href="/products"
                className="kau-rep-btn-subtle rounded-xl border px-3.5 py-2 text-xs font-semibold transition"
              >
                Kembali ke Produk
              </Link>
            </div>
          </div>

          {/* Filter Periode (tombol pill ramah Android WebView) */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="kau-rep-muted text-xs font-semibold">Periode Log Klik:</span>
              {(
                [
                  { key: "7", label: "7 Hari" },
                  { key: "30", label: "30 Hari" },
                  { key: "all", label: "Semua Log" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setPeriod(opt.key)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    period === opt.key ? "kau-rep-chip-active" : "kau-rep-btn-subtle"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Link
              href="/ranking"
              className="kau-rep-link text-xs font-semibold underline-offset-4 hover:underline"
            >
              Lihat Ranking Komisi &rarr;
            </Link>
          </div>

          {copyNotice && (
            <div className="kau-rep-notice rounded-xl border px-4 py-2.5 text-xs font-semibold">
              {copyNotice}
            </div>
          )}
          {errorMsg && (
            <div className="kau-rep-error rounded-xl border px-4 py-3 text-sm">
              {errorMsg}
            </div>
          )}
          {clickWarning && (
            <div className="kau-rep-warn rounded-xl border px-4 py-3 text-xs">
              Catatan log klik: {clickWarning}. Total klik produk tetap ditampilkan dari ringkasan katalog.
            </div>
          )}

          {loading ? (
            <div className="kau-rep-card rounded-2xl border p-8 text-center text-sm">
              Memuat analitik akun Anda...
            </div>
          ) : (
            <>
              {/* Ringkasan KPI */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div className="kau-rep-card rounded-2xl border p-4">
                  <p className="kau-rep-muted text-xs font-semibold uppercase">
                    Total Klik Produk
                  </p>
                  <p className="mt-1 text-2xl font-bold text-emerald-500">
                    {totalProductClicks}
                  </p>
                  <p className="kau-rep-muted mt-1 text-[11px]">
                    Akumulasi seluruh katalog
                  </p>
                </div>

                <div className="kau-rep-card rounded-2xl border p-4">
                  <p className="kau-rep-muted text-xs font-semibold uppercase">
                    Total Sebar
                  </p>
                  <p className="mt-1 text-2xl font-bold text-sky-500">
                    {totalBotShares + totalManualShares}x
                  </p>
                  <p className="kau-rep-muted mt-1 text-[11px]">
                    {totalManualShares > 0 ? `DB: ${totalBotShares}x • Lokal: ${totalManualShares}x` : `Tersinkron DB: ${totalBotShares}x`}
                  </p>
                </div>

                <div className="kau-rep-card rounded-2xl border p-4">
                  <p className="kau-rep-muted text-xs font-semibold uppercase">
                    Log ({periodLabel})
                  </p>
                  <p className="kau-rep-title mt-1 text-2xl font-bold">
                    {filteredClicks.length}
                  </p>
                  <p className="kau-rep-muted mt-1 text-[11px]">
                    Sumber terbaik:{" "}
                    {analytics.bestSource
                      ? formatSourceLabel(analytics.bestSource.source)
                      : "Belum ada"}
                  </p>
                </div>

                <div className="kau-rep-eval-summary rounded-2xl border p-4">
                  <p className="text-xs font-semibold uppercase text-amber-600 dark:text-amber-300">
                    Perlu Evaluasi
                  </p>
                  <p className="mt-1 text-2xl font-bold text-amber-500">
                    {needEvaluation.length}
                  </p>
                  <p className="kau-rep-muted mt-1 text-[11px]">
                    Sebar &ge; {threshold}x namun 0 klik
                  </p>
                </div>
              </div>

              {/* Panel Unggulan VIP: Di-share >= X kali tapi 0 Klik */}
              <section className="kau-rep-eval-card space-y-4 rounded-2xl border p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="kau-rep-title text-base font-bold">
                      Perlu Evaluasi: Di-share &ge; {threshold}x tapi 0 Klik
                    </h2>
                    <p className="kau-rep-muted mt-0.5 text-xs">
                      Tersinkron lintas perangkat (Web, HP .apk, &amp; Bot Telegram)
                      {totalManualShares > 0
                        ? ` ditambah ${totalManualShares}x catatan lokal belum tersinkron.`
                        : "."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {([1, 3, 5] as const).map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => {
                          setThreshold(val);
                          setShowAllEval(false);
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          threshold === val ? "kau-rep-chip-warn" : "kau-rep-btn-subtle"
                        }`}
                      >
                        &ge; {val}x
                      </button>
                    ))}
                  </div>
                </div>

                {needEvaluation.length === 0 ? (
                  <p className="kau-rep-muted text-sm">
                    Bagus! Tidak ada produk dengan sebar &ge; {threshold}x dan 0 klik saat ini.
                  </p>
                ) : (
                  <>
                    <ul className="space-y-2.5">
                      {visibleEval.map((p) => (
                        <li
                          key={p.id}
                          className="kau-rep-subcard flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="kau-rep-title truncate text-sm font-semibold">
                              {p.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="kau-rep-badge-warn rounded-full border px-2 py-0.5 font-semibold">
                                {p.totalShares}x sebar &bull; 0 klik
                              </span>
                              <span className="kau-rep-muted">
                                {p.marketplace || "Shopee"}
                                {p.dbShares > 0 ? ` • DB ${p.dbShares}x` : ""}
                                {p.manualShares > 0
                                  ? ` • Lokal ${p.manualShares}x (${getChannelLabel(p.lastChannel)})`
                                  : ""}
                              </span>
                            </div>
                            <p className="kau-rep-muted text-[11px]">
                              Saran: cek foto OG link, ganti hook kalimat pertama, atau coba posting di jam ramai WIB.
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-wrap gap-2">
                            <Link
                              href={`/products/edit/${p.id}`}
                              className="kau-rep-btn-subtle rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
                            >
                              Edit Produk
                            </Link>
                            <Link
                              href="/ai-studio"
                              className="kau-rep-btn-accent rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
                            >
                              Ubah Hook AI
                            </Link>
                          </div>
                        </li>
                      ))}
                    </ul>

                    {needEvaluation.length > INITIAL_EVAL_LIMIT && (
                      <button
                        type="button"
                        onClick={() => setShowAllEval((v) => !v)}
                        className="kau-rep-btn-subtle rounded-xl border px-3.5 py-2 text-xs font-semibold transition"
                      >
                        {showAllEval
                          ? "Ringkas ke 20 produk"
                          : `Tampilkan Semua (${needEvaluation.length} produk)`}
                      </button>
                    )}
                  </>
                )}
              </section>

              {/* Rekap Sumber Klik & Jam Ramai WIB */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <section className="kau-rep-card rounded-2xl border p-5">
                  <div className="flex flex-col gap-2">
                    <h2 className="kau-rep-title text-base font-bold">
                      Peta Jam Ramai Klik (WIB)
                    </h2>
                    {analytics.bestSlot && (
                      <span className="kau-rep-badge-ok inline-flex w-fit rounded-full border px-2.5 py-0.5 text-[11px] font-semibold">
                        Waktu Terbaik: {analytics.bestSlot.label}
                      </span>
                    )}
                  </div>
                  {analytics.totalTimeClicks === 0 ? (
                    <p className="kau-rep-muted mt-3 text-sm">
                      Belum ada log jam klik pada periode {periodLabel}.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {analytics.timeSlots.map((slot) => {
                        const pct = Math.round(
                          (slot.count / analytics.totalTimeClicks) * 100
                        );
                        const isBest =
                          analytics.bestSlot?.key === slot.key && slot.count > 0;
                        return (
                          <div key={slot.key} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-medium">
                              <span
                                className={
                                  isBest
                                    ? "font-bold text-emerald-500"
                                    : "kau-rep-title"
                                }
                              >
                                {slot.label}
                              </span>
                              <span className="kau-rep-muted">
                                {slot.count} klik ({pct}%)
                              </span>
                            </div>
                            <div className="kau-rep-track h-2.5 w-full overflow-hidden rounded-full">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isBest ? "bg-emerald-500" : "bg-sky-500"
                                }`}
                                style={{
                                  width: `${Math.max(pct, slot.count > 0 ? 4 : 0)}%`,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="kau-rep-card rounded-2xl border p-5">
                  <h2 className="kau-rep-title text-base font-bold">
                    Distribusi Sumber Klik (?src=)
                  </h2>
                  {analytics.sourceStats.length === 0 ? (
                    <p className="kau-rep-muted mt-3 text-sm">
                      Belum ada log sumber klik pada periode {periodLabel}.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {analytics.sourceStats.map((item) => {
                        const pct =
                          filteredClicks.length > 0
                            ? Math.round((item.count / filteredClicks.length) * 100)
                            : 0;
                        return (
                          <div key={item.source} className="space-y-1">
                            <div className="flex items-center justify-between text-xs font-medium">
                              <span className="kau-rep-title">
                                {formatSourceLabel(item.source)}
                              </span>
                              <span className="kau-rep-muted">
                                {item.count} klik ({pct}%)
                              </span>
                            </div>
                            <div className="kau-rep-track h-2.5 w-full overflow-hidden rounded-full">
                              <div
                                className="h-full rounded-full bg-orange-500 transition-all"
                                style={{ width: `${Math.max(pct, 4)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>

              {/* Top Periode & Top Sepanjang Waktu */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <section className="kau-rep-card rounded-2xl border p-5">
                  <h2 className="kau-rep-title text-base font-bold">
                    Top Winning ({periodLabel})
                  </h2>
                  {analytics.topPeriodProducts.length === 0 ? (
                    <p className="kau-rep-muted mt-3 text-sm">
                      Belum ada produk dengan klik pada periode ini.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-slate-200/30 text-sm">
                      {analytics.topPeriodProducts.map((item, idx) => (
                        <li
                          key={item.productId}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <div className="min-w-0">
                            <span className="mr-2 font-semibold text-emerald-500">
                              #{idx + 1}
                            </span>
                            <span className="kau-rep-title font-medium">
                              {item.product?.name}
                            </span>
                          </div>
                          <span className="kau-rep-badge-ok shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold">
                            {item.periodClicks} klik
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="kau-rep-card rounded-2xl border p-5">
                  <h2 className="kau-rep-title text-base font-bold">
                    Top Performer (Sepanjang Waktu)
                  </h2>
                  {topAllTime.length === 0 ? (
                    <p className="kau-rep-muted mt-3 text-sm">
                      Belum ada produk yang menghasilkan klik.
                    </p>
                  ) : (
                    <ul className="mt-3 divide-y divide-slate-200/30 text-sm">
                      {topAllTime.map((p, idx) => (
                        <li
                          key={p.id}
                          className="flex items-center justify-between gap-2 py-2.5"
                        >
                          <div className="min-w-0">
                            <span className="kau-rep-muted mr-2 font-semibold">
                              #{idx + 1}
                            </span>
                            <span className="kau-rep-title font-medium">
                              {p.name}
                            </span>
                          </div>
                          <span className="kau-rep-badge-ok shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold">
                            {p.totalClicks} klik
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </>
          )}
        </main>
      </div>
    </AuthGuard>
  );
}