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
  onQueueUnshared,
  onResetAll,
}: UnsharedNoticeBannerProps<T>) {
  const [confirmReset, setConfirmReset] = useState(false);

  const summary = useMemo(
    () => getShareSummary(products, shareMap),
    [products, shareMap]
  );

  if (!isHydrated || products.length === 0) return null;

  const hasUnshared = summary.unsharedCount > 0;

  return (
    <section
      aria-label="Status share link produk"
      className={`kau-share-banner ${
        hasUnshared ? "kau-share-banner--unshared" : "kau-share-banner--done"
      } rounded-2xl border p-4 shadow-sm backdrop-blur-md transition`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex h-2.5 w-2.5 shrink-0 rounded-full ${
                hasUnshared ? "animate-pulse" : ""
              }`}
              style={{ backgroundColor: hasUnshared ? "#f59e0b" : "#10b981" }}
            />
            <h3 className="kau-share-title text-sm font-bold tracking-tight">
              {hasUnshared
                ? `Ada ${summary.unsharedCount} link produk belum di-share`
                : `Semua ${summary.total} link produk sudah di-share!`}
            </h3>
            <span className="kau-share-pill rounded-full border px-2 py-0.5 text-[11px] font-semibold">
              {summary.sharedCount}/{summary.total} ({summary.percentDone}%)
            </span>
          </div>

          <p className="kau-share-sub text-xs">
            {hasUnshared
              ? "Tanda otomatis tersimpan tiap kali kamu salin atau kirim link produk. Klik tab Belum Di-share di bawah untuk melihat daftarnya."
              : "Target promosi putaran ini tuntas. Klik Reset Tanda jika ingin mulai siklus share baru."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasUnshared && onQueueUnshared && (
            <button
              type="button"
              onClick={() => onQueueUnshared(summary.unsharedItems)}
              className="kau-share-btn-queue rounded-xl px-3.5 py-2 text-xs font-bold shadow-sm transition active:scale-[0.99]"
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
                  ? "kau-share-btn-reset--confirm"
                  : "kau-share-btn-reset"
              }`}
            >
              {confirmReset ? "Yakin Reset Semua?" : "Reset Tanda"}
            </button>
          )}
        </div>
      </div>

      <div className="kau-share-track mt-3 h-2 w-full overflow-hidden rounded-full">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${summary.percentDone}%`,
            backgroundColor: hasUnshared ? "#f59e0b" : "#10b981",
          }}
        />
      </div>

      {onFilterChange && (
        <div className="kau-share-tabs mt-3 flex flex-wrap items-center gap-1.5 pt-3">
          {(
            [
              { id: "all", label: `Semua (${summary.total})` },
              { id: "unshared", label: `Belum Di-share (${summary.unsharedCount})` },
              { id: "shared", label: `Sudah Di-share (${summary.sharedCount})` },
            ] as const
          ).map((tab) => {
            const active = filterMode === tab.id;
            const tabClass = active
              ? tab.id === "unshared"
                ? "kau-share-tab--unshared"
                : tab.id === "shared"
                  ? "kau-share-tab--shared"
                  : "kau-share-tab--all"
              : "kau-share-tab";
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={`${tabClass} rounded-lg border px-3 py-1.5 text-xs font-semibold transition`}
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