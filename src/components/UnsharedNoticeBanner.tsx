"use client";

import { useMemo, useState } from "react";
import {
  formatShareTimeId,
  getChannelLabel,
  getShareSummary,
  type ShareFilterMode,
  type ShareMap,
  type ShareRecord,
  type TrackableProduct,
} from "../lib/share-tracker";

const MAX_VISIBLE_CHIPS = 8;

function getProductLabel(item: TrackableProduct): string {
  const raw = (item.title || item.name || "").trim();
  if (!raw) return `Produk #${String(item.id)}`;
  return raw.length > 36 ? `${raw.slice(0, 35).trimEnd()}\u2026` : raw;
}

export interface ShareStatusBadgeProps {
  record?: ShareRecord | null;
  compact?: boolean;
  onToggle?: () => void;
  className?: string;
}

export function ShareStatusBadge({
  record,
  compact = false,
  onToggle,
  className = "",
}: ShareStatusBadgeProps) {
  const shared = Boolean(record);
  const timeText = shared ? formatShareTimeId(record?.sharedAt) : "";
  const countText =
    shared && (record?.shareCount ?? 0) > 1 ? ` \u2022 ${record?.shareCount}x` : "";
  const channelText =
    shared && !compact && record?.lastChannel
      ? ` (${getChannelLabel(record.lastChannel)})`
      : "";

  const baseClass =
    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight transition select-none";
  const toneClass = shared
    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
    : "border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25";
  const dotClass = shared ? "bg-emerald-400" : "bg-amber-400 animate-pulse";

  const label = shared
    ? compact
      ? `Sudah${countText}`
      : `Sudah Di-share${timeText ? ` \u2022 ${timeText}` : ""}${countText}${channelText}`
    : compact
      ? "Belum"
      : "Belum Di-share";

  if (onToggle) {
    return (
      <button
        type="button"
        onClick={onToggle}
        title={
          shared
            ? "Sudah di-share. Klik untuk kembalikan ke Belum Di-share."
            : "Belum di-share. Klik untuk tandai Sudah Di-share."
        }
        className={`${baseClass} ${toneClass} cursor-pointer ${className}`}
      >
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
        <span className="truncate">{label}</span>
      </button>
    );
  }

  return (
    <span className={`${baseClass} ${toneClass} ${className}`}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
      <span className="truncate">{label}</span>
    </span>
  );
}

export interface UnsharedNoticeBannerProps<T extends TrackableProduct> {
  products: T[];
  shareMap: ShareMap;
  isHydrated?: boolean;
  filterMode?: ShareFilterMode;
  onFilterChange?: (mode: ShareFilterMode) => void;
  onSelectUnsharedProduct?: (product: T) => void;
  onQueueUnshared?: (items: T[]) => void;
  onResetAll?: () => void;
}

export function UnsharedNoticeBanner<T extends TrackableProduct>({
  products,
  shareMap,
  isHydrated = true,
  filterMode = "all",
  onFilterChange,
  onSelectUnsharedProduct,
  onQueueUnshared,
  onResetAll,
}: UnsharedNoticeBannerProps<T>) {
  const [showAllChips, setShowAllChips] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const summary = useMemo(
    () => getShareSummary(products, shareMap),
    [products, shareMap]
  );

  if (!isHydrated || products.length === 0) return null;

  const hasUnshared = summary.unsharedCount > 0;
  const visibleChips = showAllChips
    ? summary.unsharedItems
    : summary.unsharedItems.slice(0, MAX_VISIBLE_CHIPS);
  const hiddenCount = Math.max(0, summary.unsharedItems.length - MAX_VISIBLE_CHIPS);

  return (
    <section
      aria-label="Status share link produk"
      className={`rounded-2xl border p-4 shadow-lg backdrop-blur-md transition ${
        hasUnshared
          ? "border-amber-400/45 bg-slate-900/95 text-slate-100"
          : "border-emerald-400/45 bg-slate-900/95 text-slate-100"
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex h-2.5 w-2.5 shrink-0 rounded-full ${
                hasUnshared ? "bg-amber-400 animate-pulse" : "bg-emerald-400"
              }`}
            />
            <h3 className="text-sm font-bold tracking-tight text-white">
              {hasUnshared
                ? `Ada ${summary.unsharedCount} link produk belum di-share`
                : `Semua ${summary.total} link produk sudah di-share!`}
            </h3>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-slate-200">
              {summary.sharedCount}/{summary.total} ({summary.percentDone}%)
            </span>
          </div>

          <p className="text-xs text-slate-300">
            {hasUnshared
              ? "Tanda otomatis tersimpan tiap kali kamu salin atau kirim link produk."
              : "Target promosi putaran ini tuntas. Klik Reset Tanda jika ingin mulai siklus share baru."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasUnshared && onQueueUnshared && (
            <button
              type="button"
              onClick={() => onQueueUnshared(summary.unsharedItems)}
              className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 active:scale-[0.99]"
            >
              Antrekan Belum Di-share ({summary.unsharedCount})
            </button>
          )}

          {onResetAll && summary.sharedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                setConfirmReset(false);
                onResetAll();
              }}
              onBlur={() => setConfirmReset(false)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                confirmReset
                  ? "border-rose-400/70 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
                  : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
              }`}
            >
              {confirmReset ? "Yakin Reset Semua?" : "Reset Tanda"}
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            hasUnshared ? "bg-amber-400" : "bg-emerald-400"
          }`}
          style={{ width: `${summary.percentDone}%` }}
        />
      </div>

      {hasUnshared && (
        <div className="mt-3 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            Daftar belum di-share:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {visibleChips.map((item) => {
              const label = getProductLabel(item);
              if (onSelectUnsharedProduct) {
                return (
                  <button
                    key={String(item.id)}
                    type="button"
                    onClick={() => onSelectUnsharedProduct(item)}
                    className="max-w-full truncate rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-left text-[11px] font-medium text-amber-100 transition hover:border-amber-300 hover:bg-amber-500/20"
                  >
                    {label}
                  </button>
                );
              }
              return (
                <span
                  key={String(item.id)}
                  className="max-w-full truncate rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-100"
                >
                  {label}
                </span>
              );
            })}

            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAllChips((prev) => !prev)}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/10"
              >
                {showAllChips ? "Ringkas" : `+${hiddenCount} lainnya`}
              </button>
            )}
          </div>
        </div>
      )}

      {onFilterChange && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-3">
          {(
            [
              { id: "all", label: `Semua (${summary.total})` },
              { id: "unshared", label: `Belum Di-share (${summary.unsharedCount})` },
              { id: "shared", label: `Sudah Di-share (${summary.sharedCount})` },
            ] as const
          ).map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? tab.id === "unshared"
                      ? "bg-amber-400 text-slate-950"
                      : tab.id === "shared"
                        ? "bg-emerald-400 text-slate-950"
                        : "bg-white text-slate-950"
                    : "bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}