"use client";

import { useState } from "react";

const SOURCES = [
  { key: "wa", label: "Status WA" },
  { key: "tiktok", label: "TikTok" },
  { key: "ig", label: "Instagram" },
  { key: "fb", label: "Facebook" },
  { key: "tg", label: "Telegram" },
];

export default function CopyLinkButtons({
  productId,
  affiliateUrl,
  campaign = "default",
}: {
  productId: number;
  affiliateUrl?: string;
  campaign?: string;
}) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(src: string) {
    const cleanDirect = (affiliateUrl || "").trim();
    const base =
      process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
    const link = cleanDirect || `${base}/go/${productId}?src=${src}&campaign=${campaign}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(src);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      window.prompt("Salin link ini:", link);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {SOURCES.map((s) => (
        <button
          key={s.key}
          type="button"
          onClick={() => copy(s.key)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
        >
          {copied === s.key ? "Tersalin ✓" : `Salin ${s.label}`}
        </button>
      ))}
    </div>
  );
}
