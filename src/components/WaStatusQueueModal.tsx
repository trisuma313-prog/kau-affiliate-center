"use client";

import { cleanPlainShareUrl } from "../lib/sanitize-url";
import { OG_IMAGE_VERSION } from "../lib/og-config";
import { useMemo, useState } from "react";
import {
  buildLongCaptionForChatOrFb,
  buildWaStatusQueue,
  WA_STATUS_HARD_LIMIT,
  type WaProductItem,
} from "@/src/lib/wa-status";
import { useShareTracker } from "@/src/lib/share-tracker";

export interface WaQueueSourceItem {
  id: string | number;
  name: string;
  description?: string | null;
  affiliate_url?: string | null;
  image_url?: string | null;
  marketplace?: string | null;
  price?: number | string | null;
}

export type WaQueueLinkMode = "direct" | "track";

function getSiteOrigin(): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  if (typeof window !== "undefined") return window.location.origin;
  return "https://kau-affiliate-center.vercel.app";
}

function formatPriceIdr(raw?: number | string | null): string | undefined {
  if (raw === null || raw === undefined || raw === "") return undefined;
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw <= 0) return undefined;
    return "Rp" + new Intl.NumberFormat("id-ID").format(raw);
  }
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const digitsOnly = trimmed.replace(/[^\d]/g, "");
  if (!digitsOnly) return trimmed;
  const num = Number(digitsOnly);
  if (!Number.isFinite(num) || num <= 0) return trimmed;
  return "Rp" + new Intl.NumberFormat("id-ID").format(num);
}

function resolveMarketplaceLabel(mp?: string | null): string {
  const clean = (mp || "").trim();
  if (!clean) return "Shopee (Resmi)";
  if (/shopee/i.test(clean)) return "Shopee (Resmi)";
  if (/tiktok/i.test(clean)) return "TikTok Shop (Resmi)";
  if (/tokopedia/i.test(clean)) return "Tokopedia (Resmi)";
  if (/lazada/i.test(clean)) return "Lazada (Resmi)";
  return `${clean} (Resmi)`;
}

function safeImageUrl(url?: string | null): string | null {
  if (!url) return null;
  const t = url.trim();
  if (!t) return null;
  if (t.startsWith("/")) return t;
  if (/^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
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
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      textarea.style.top = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      if (ok) return true;
    } catch {
      // Lanjut ke prompt manual
    }
  }
  if (typeof window !== "undefined") {
    const manual = window.prompt("Salin teks ini untuk Status WA:", text);
    return manual !== null;
  }
  return false;
}

export interface WaStatusQueueModalProps {
  items: WaQueueSourceItem[];
  onClose: () => void;
  scopeKey?: string | null;
  defaultLinkMode?: WaQueueLinkMode;
  heading?: string;
}

export default function WaStatusQueueModal({
  items,
  onClose,
  scopeKey,
  defaultLinkMode = "track",
  heading = "Antrean Status WA (1 per 1)",
}: WaStatusQueueModalProps) {
  const { markShared, markManyShared } = useShareTracker(scopeKey);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sentIds, setSentIds] = useState<string[]>([]);
  const [includeCounterBadge, setIncludeCounterBadge] = useState(true);
  const [linkMode, setLinkMode] = useState<WaQueueLinkMode>(defaultLinkMode);
  const [feedback, setFeedback] = useState<string | null>(null);

  const origin = useMemo(() => getSiteOrigin(), []);

  const waInputs = useMemo<WaProductItem[]>(() => {
    return items.map((item) => {
      const direct = (item.affiliate_url || "").trim();
      const track = `${origin}/go/${item.id}?src=wa`;
      const chosenUrl =
        linkMode === "direct" ? direct || track : track;
      return {
        id: String(item.id),
        title: item.name,
        price: formatPriceIdr(item.price),
        shortDesc: item.description || undefined,
        goUrl: chosenUrl,
        marketplaceLabel: resolveMarketplaceLabel(item.marketplace),
      };
    });
  }, [items, linkMode, origin]);

  const queue = useMemo(
    () => buildWaStatusQueue(waInputs, { includeCounterBadge }),
    [waInputs, includeCounterBadge]
  );

  if (queue.length === 0) return null;

  const safeIndex = Math.min(currentIndex, queue.length - 1);
  const active = queue[safeIndex];
  const activeSource = items[safeIndex];
  const activeWaInput = waInputs[safeIndex];
  const activeImg = safeImageUrl(activeSource?.image_url);
  const sentSet = new Set(sentIds);
  const doneCount = queue.filter((q) => sentSet.has(q.id)).length;
  const percentDone = Math.round((doneCount / queue.length) * 100);
  const allDone = doneCount === queue.length;

  function showToast(msg: string) {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 2200);
  }

  function advanceToNextPending(justSentId: string) {
    const nextSent = sentSet.has(justSentId) ? sentIds : [...sentIds, justSentId];
    setSentIds(nextSent);
    const nextSentSet = new Set(nextSent);
    const nextAfter = queue.findIndex(
      (q, idx) => idx > safeIndex && !nextSentSet.has(q.id)
    );
    if (nextAfter !== -1) {
      setCurrentIndex(nextAfter);
      return;
    }
    const firstPending = queue.findIndex((q) => !nextSentSet.has(q.id));
    if (firstPending !== -1) {
      setCurrentIndex(firstPending);
    }
  }

  function handleMarkSentOnly() {
    markShared(active.id, "queue");
    advanceToNextPending(active.id);
    showToast(`#${active.order} ditandai terkirim \u2713`);
  }

  async function handleCopyOnly() {
    const ok = await copyTextSafely(active.text);
    if (ok) {
      markShared(active.id, "wa_status");
      showToast(`Teks #${active.order} tersalin (${active.length}/${WA_STATUS_HARD_LIMIT}) \u2713`);
    }
  }

  async function handleCopyAndOpenWa() {
    const ok = await copyTextSafely(active.text);
    markShared(active.id, "queue");
    const waUrl = `https://wa.me/?text=${encodeURIComponent(active.text)}`;
    if (typeof window !== "undefined") {
      window.open(waUrl, "_blank", "noopener,noreferrer");
    }
    advanceToNextPending(active.id);
    showToast(
      ok
        ? `#${active.order} tersalin & WA dibuka \u2713`
        : `WA dibuka untuk #${active.order} \u2713`
    );
  }

  async function handleCopyLongCaption() {
    const longText = buildLongCaptionForChatOrFb(activeWaInput);
    const ok = await copyTextSafely(longText);
    if (ok) {
      markShared(active.id, "fb");
      showToast(`Caption panjang #${active.order} (FB/Chat) tersalin \u2713`);
    }
  }

  function handleMarkAllSent() {
    const allIds = queue.map((q) => q.id);
    markManyShared(allIds, "queue");
    setSentIds(allIds);
    showToast(`Semua ${queue.length} produk ditandai Sudah Di-share \u2713`);
  }

  async function handleWebShareCard() {
    if (!active) return;
    const ogUrl = `${origin}/go/og/${active.id}.png?v=${OG_IMAGE_VERSION}`;
    const safeText = active.text || "";
    try {
      const res = await fetch(ogUrl);
      const blob = await res.blob();
      const file = new File([blob], `kartu-produk-${active.id}.png`, { type: "image/png" });
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          text: safeText,
        });
        return;
      }
    } catch {
      // Fallback ke salin teks + buka gambar jika Web Share API tidak tersedia / dibatalkan
    }
    try {
      await navigator.clipboard.writeText(safeText);
    } catch {
      // Abaikan jika izin clipboard ditolak
    }
    window.open(ogUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
    >
      <div className="kau-queue-shell flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="kau-queue-header flex items-start justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-white">{heading}</h2>
            <p className="mt-0.5 text-xs text-slate-300">
              {allDone
                ? `Selesai! Semua ${queue.length} status sudah terkirim.`
                : `Kirim 1 per 1 agar tidak terpotong batas 700 karakter WA (${doneCount}/${queue.length} terkirim).`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="kau-queue-btn-subtle shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition"
          >
            Tutup
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Progress */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="text-slate-300">Progres Antrean</span>
              <span className={allDone ? "text-emerald-300" : "text-amber-300"}>
                {doneCount}/{queue.length} ({percentDone}%)
              </span>
            </div>
            <div className="kau-queue-track h-2 w-full overflow-hidden rounded-full">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  allDone ? "bg-emerald-400" : "bg-amber-400"
                }`}
                style={{ width: `${percentDone}%` }}
              />
            </div>
          </div>

          {/* Numbered pill strip */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {queue.map((q, idx) => {
              const isSent = sentSet.has(q.id);
              const isCurrent = idx === safeIndex;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    isCurrent
                      ? "border-amber-400 bg-amber-400 text-slate-950"
                      : isSent
                        ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                        : "kau-queue-pill-idle"
                  }`}
                >
                  #{q.order} {isSent ? "\u2713" : ""}
                </button>
              );
            })}
          </div>

          {/* Controls */}
          <div className="kau-queue-controls flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLinkMode("track")}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  linkMode === "track"
                    ? "kau-queue-mode-track border"
                    : "kau-queue-pill-idle border"
                }`}
              >
                Link /go/ (Foto &amp; Klik)
              </button>
              <button
                type="button"
                onClick={() => setLinkMode("direct")}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  linkMode === "direct"
                    ? "kau-queue-mode-direct border"
                    : "kau-queue-pill-idle border"
                }`}
              >
                Link Asli Toko
              </button>
            </div>
            {linkMode === "direct" && (
              <p className="w-full text-[11px] text-amber-300">
                Link toko langsung tidak mencatat klik produk di laporan. Disarankan pakai Link /go/.
              </p>
            )}

            <button
              type="button"
              onClick={() => setIncludeCounterBadge((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                includeCounterBadge
                  ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                  : "kau-queue-pill-idle"
              }`}
            >
              {includeCounterBadge ? `Label ${active.order}/${active.total}: ON` : "Label Nomor: OFF"}
            </button>
          </div>

          {/* Active Card */}
          <div className="kau-queue-card space-y-3 rounded-2xl border p-4">
            <div className="flex items-center gap-3">
              {activeImg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeImg}
                  alt={active.title}
                  className="h-14 w-14 shrink-0 rounded-xl border border-white/10 bg-slate-900 object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-slate-900 text-xl">
                  {"\u{1F4E6}"}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="kau-queue-badge-meta rounded-md border px-2 py-0.5 text-[10px] font-bold">
                    Item {active.order} dari {active.total}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      active.isSafe
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    {active.length}/{WA_STATUS_HARD_LIMIT} karakter
                  </span>
                  <a
                    href={`${origin}/go/og/${active.id}.png?v=${OG_IMAGE_VERSION}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition hover:opacity-90 ${
                      activeImg
                        ? "bg-sky-500/20 text-sky-300"
                        : "bg-amber-500/20 text-amber-300"
                    }`}
                    title="Lihat gambar pratinjau WhatsApp untuk produk ini"
                  >
                    {activeImg ? "Kartu OG Siap ↗" : "Kartu Teks OG ↗"}
                  </a>
                  <a
                    href={`${origin}/go/og/${active.id}.png?v=${OG_IMAGE_VERSION}`}
                    download={`kartu-produk-${active.id}.png`}
                    className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 transition hover:bg-emerald-500/30"
                    title="Unduh gambar kartu OG v9 untuk diunggah langsung ke Status WA"
                  >
                    {"Unduh PNG \u2B07"}
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleWebShareCard()}
                    className="rounded-md bg-amber-500/25 px-2 py-0.5 text-[10px] font-bold text-amber-200 transition hover:bg-amber-500/35"
                    title="Bagikan langsung gambar kartu OG v9 + caption ke WhatsApp (optimal di HP)"
                  >
                    {"Bagikan Gambar + Link \u{1F4E4}"}
                  </button>
                  {sentSet.has(active.id) && (
                    <span className="rounded-md bg-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                      {"Terkirim \u2713"}
                    </span>
                  )}
                </div>
                <p className="mt-1 truncate text-sm font-bold text-white">
                  {active.title}
                </p>
              </div>
            </div>

            <textarea
              readOnly
              value={active.text}
              rows={7}
              aria-label={`Pratinjau Status WA #${active.order}`}
              className="kau-queue-textarea w-full resize-none rounded-xl border p-3 font-sans text-xs leading-relaxed focus:outline-none"
            />

            {active.isTruncated && (
              <p className="text-[11px] text-amber-300">
                Deskripsi panjang otomatis diringkas rapi agar link tetap utuh di bawah batas 700 karakter WA.
              </p>
            )}

            {feedback && (
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200">
                {feedback}
              </div>
            )}

            {/* Main actions */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void handleCopyAndOpenWa()}
                className="rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 active:scale-[0.99]"
              >
                {`Salin & Buka WA (#${active.order})`}
              </button>
              <button
                type="button"
                onClick={handleMarkSentOnly}
                className="rounded-xl border border-amber-400/60 bg-amber-500/15 px-4 py-3 text-sm font-bold text-amber-200 transition hover:bg-amber-500/25 active:scale-[0.99]"
              >
                {`Tandai Terkirim & Lanjut \u2192`}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopyOnly()}
                className="kau-queue-btn-subtle flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition"
              >
                Salin Teks Status WA
              </button>
              <button
                type="button"
                onClick={() => void handleCopyLongCaption()}
                className="kau-queue-btn-fb flex-1 rounded-xl border px-3 py-2 text-xs font-semibold transition"
              >
                Salin Lengkap (FB/Chat)
              </button>
            </div>
          </div>
        </div>

        {/* Footer nav */}
        <div className="kau-queue-footer flex flex-wrap items-center justify-between gap-2 px-5 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="kau-queue-btn-subtle rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40"
            >
              {`\u2190 Sebelumnya`}
            </button>
            <button
              type="button"
              disabled={safeIndex >= queue.length - 1}
              onClick={() =>
                setCurrentIndex((i) => Math.min(queue.length - 1, i + 1))
              }
              className="kau-queue-btn-subtle rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40"
            >
              {`Berikutnya \u2192`}
            </button>
          </div>

          {!allDone && queue.length > 1 && (
            <button
              type="button"
              onClick={handleMarkAllSent}
              className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
            >
              Tandai Semua Terkirim
            </button>
          )}
        </div>
      </div>
    </div>
  );
}