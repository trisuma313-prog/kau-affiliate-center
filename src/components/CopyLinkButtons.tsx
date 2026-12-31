"use client";

import { useState } from "react";
import {
  buildSingleProductWaStatus,
  WA_STATUS_HARD_LIMIT,
} from "../lib/wa-status";
import {
  formatShareTimeId,
  getChannelLabel,
  useShareTracker,
  type ShareChannel,
} from "../lib/share-tracker";

const SOURCES: Array<{
  key: "wa" | "tiktok" | "ig" | "fb" | "tg";
  label: string;
  channel: ShareChannel;
}> = [
  { key: "wa", label: "Status WA", channel: "wa_status" },
  { key: "tiktok", label: "TikTok", channel: "tiktok" },
  { key: "ig", label: "Instagram", channel: "ig" },
  { key: "fb", label: "Facebook", channel: "fb" },
  { key: "tg", label: "Telegram", channel: "tg" },
];

export default function CopyLinkButtons({
  productId,
  affiliateUrl,
  campaign = "default",
  title,
  price,
  description,
  marketplaceLabel,
  scopeKey,
  onShared,
}: {
  productId: number;
  affiliateUrl?: string;
  campaign?: string;
  title?: string;
  price?: string;
  description?: string;
  marketplaceLabel?: string;
  scopeKey?: string | null;
  onShared?: (channel: ShareChannel) => void;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const { isHydrated, getRecord, markShared, unmarkShared } =
    useShareTracker(scopeKey);

  const record = isHydrated ? getRecord(productId) : null;
  const isShared = Boolean(record);

  function resolveLink(src: string, bust = "9"): string {
    const cleanDirect = (affiliateUrl || "").trim();
    const rawBase =
      process.env.NEXT_PUBLIC_SITE_URL ||
      (typeof window !== "undefined"
        ? window.location.origin
        : "https://kau-affiliate-center.vercel.app");
    const base = rawBase.trim().replace(/\/+$/, "");
    if (Number.isFinite(productId) && productId > 0 && base) {
      return `${base}/go/${productId}?src=${encodeURIComponent(src)}&campaign=${encodeURIComponent(campaign)}&v=${encodeURIComponent(bust)}`;
    }
    return cleanDirect;
  }

  function getWaDraft(bust?: string) {
    if (!title || !title.trim()) return null;
    return buildSingleProductWaStatus({
      id: String(productId),
      title: title.trim(),
      price,
      shortDesc: description,
      goUrl: resolveLink("wa", bust),
      marketplaceLabel,
    });
  }

  async function copy(src: string, channel: ShareChannel) {
    const link = resolveLink(src, Date.now().toString(36).slice(-4));
    try {
      await navigator.clipboard.writeText(link);
      markShared(productId, channel);
      onShared?.(channel);
      setCopied(src);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      const fallback = window.prompt("Salin link ini:", link);
      if (fallback !== null) {
        markShared(productId, channel);
        onShared?.(channel);
      }
    }
  }

  async function copyWaCaption() {
    const draft = getWaDraft(Date.now().toString(36).slice(-4));
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft.text);
      markShared(productId, "wa_status");
      onShared?.("wa_status");
      setCopied("wa_caption");
      setTimeout(() => setCopied(null), 1500);
    } catch {
      const fallback = window.prompt(
        "Salin teks Status WA (<= 700 karakter):",
        draft.text
      );
      if (fallback !== null) {
        markShared(productId, "wa_status");
        onShared?.("wa_status");
      }
    }
  }

  const timeLabel = record ? formatShareTimeId(record.sharedAt) : "";
  const countLabel =
    record && record.shareCount > 1 ? ` \u2022 ${record.shareCount}x` : "";
  const channelLabel = record
    ? ` (${getChannelLabel(record.lastChannel)})`
    : "";
  const waPreview = isHydrated && title?.trim() ? getWaDraft() : null;

  return (
    <div className="space-y-2">
      {isHydrated && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              isShared
                ? unmarkShared(productId)
                : markShared(productId, "wa_status")
            }
            title={
              isShared
                ? "Sudah di-share. Klik untuk kembalikan ke Belum Di-share."
                : "Belum di-share. Klik untuk tandai Sudah Di-share."
            }
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
              isShared
                ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                : "border-amber-400/60 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                isShared ? "bg-emerald-400" : "bg-amber-400 animate-pulse"
              }`}
            />
            <span>
              {isShared
                ? `Sudah Di-share${timeLabel ? ` \u2022 ${timeLabel}` : ""}${countLabel}${channelLabel}`
                : "Belum Di-share"}
            </span>
          </button>

          {waPreview && (
            <button
              type="button"
              onClick={copyWaCaption}
              className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              {copied === "wa_caption"
                ? "Caption WA Tersalin \u2713"
                : `Salin Caption WA (${waPreview.length}/${WA_STATUS_HARD_LIMIT})`}
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {SOURCES.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => copy(s.key, s.channel)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            {copied === s.key ? "Tersalin \u2713" : `Salin ${s.label}`}
          </button>
        ))}
      </div>
    </div>
  );
}