"use client";

import { useEffect, useState } from "react";

interface GoRedirectClientProps {
  productName: string;
  marketplace: string;
  imageUrl: string | null;
  price: number | null;
  targetUrl: string;
  redirectDelayMs?: number;
}

export default function GoRedirectClient({
  productName,
  marketplace,
  imageUrl,
  price,
  targetUrl,
  redirectDelayMs = 1000,
}: GoRedirectClientProps) {
  const [progress, setProgress] = useState(10);

  useEffect(() => {
    const t1 = setTimeout(() => setProgress(100), 50);
    const t2 = setTimeout(() => {
      window.location.replace(targetUrl);
    }, redirectDelayMs);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [targetUrl, redirectDelayMs]);

  return (
    <div
      style={{ backgroundColor: "#020617", color: "#f8fafc" }}
      className="flex min-h-screen flex-col items-center justify-center p-5"
    >
      <div
        style={{ backgroundColor: "#0f172a", borderColor: "#1e293b" }}
        className="w-full max-w-sm overflow-hidden rounded-3xl border p-5 text-center shadow-2xl"
      >
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
          <span>✅ Link Resmi {marketplace}</span>
        </div>

        <div className="mx-auto mb-4 aspect-square w-44 overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 shadow-inner">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={productName}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-4xl">
              🛍️
            </div>
          )}
        </div>

        <h1 className="line-clamp-2 text-base font-bold leading-snug text-white">
          {productName}
        </h1>

        {price && price > 0 ? (
          <p className="mt-1.5 text-sm font-bold text-emerald-400">
            Kisaran Rp {Number(price).toLocaleString("id-ID")}
          </p>
        ) : null}

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            style={{
              width: `${progress}%`,
              transition: `width ${redirectDelayMs}ms linear`,
              backgroundColor: "#f59e0b",
            }}
            className="h-full rounded-full"
          />
        </div>

        <p className="mt-2.5 text-xs text-slate-300">
          Mengalihkan ke {marketplace} & mengecek voucher promo...
        </p>

        <a
          href={targetUrl}
          style={{ backgroundColor: "#f59e0b", color: "#0f172a" }}
          className="mt-4 inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold shadow-md active:scale-95"
        >
          Lanjut ke {marketplace} Sekarang →
        </a>
      </div>
    </div>
  );
}