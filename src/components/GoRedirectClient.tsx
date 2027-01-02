"use client";

import { useEffect, useRef, useState } from "react";

interface GoRedirectClientProps {
  productId?: number;
  clickSource?: string;
  productName: string;
  marketplace: string;
  imageUrl: string | null;
  videoUrl: string | null;
  price: number | null;
  targetUrl: string;
  redirectDelayMs?: number;
}

export default function GoRedirectClient({
  productId,
  clickSource,
  productName,
  marketplace,
  imageUrl,
  videoUrl,
  price,
  targetUrl,
  redirectDelayMs = 1000,
}: GoRedirectClientProps) {
  const hasVideo = Boolean(videoUrl && videoUrl.trim().length > 0);
  const [progress, setProgress] = useState(10);
  const [showManualHint, setShowManualHint] = useState(false);
  const trackedRef = useRef(false);

  useEffect(() => {
    if (!productId || !Number.isInteger(productId) || productId <= 0) return;
    if (trackedRef.current) return;

    const src = (clickSource || "wa").toLowerCase().slice(0, 30);
    const storageKey = `kau_click_${productId}_${src}`;

    const sendClick = () => {
      if (trackedRef.current) return;
      try {
        const lastRaw = window.sessionStorage.getItem(storageKey);
        if (lastRaw) {
          const elapsed = Date.now() - Number(lastRaw);
          if (Number.isFinite(elapsed) && elapsed >= 0 && elapsed < 30000) {
            trackedRef.current = true;
            return;
          }
        }
        window.sessionStorage.setItem(storageKey, String(Date.now()));
      } catch {
        // Abaikan jika sessionStorage dibatasi mode privat WebView
      }

      trackedRef.current = true;
      const payload = JSON.stringify({ productId, source: src });
      try {
        fetch("/api/track-click", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
          cache: "no-store",
        }).catch(() => {
          // Gagal log tidak boleh menghambat redirect ke marketplace
        });
      } catch {
        // Abaikan
      }
    };

    const doc = document as Document & { prerendering?: boolean };
    if (doc.prerendering) {
      const onActivate = () => sendClick();
      document.addEventListener("prerenderingchange", onActivate, { once: true });
      return () => {
        document.removeEventListener("prerenderingchange", onActivate);
      };
    }

    sendClick();
  }, [productId, clickSource]);

  useEffect(() => {
    // Jika produk punya video, JANGAN auto-redirect agar pengunjung bisa menonton
    if (hasVideo) return;

    const t1 = setTimeout(() => setProgress(100), 50);
    const t2 = setTimeout(() => {
      window.location.replace(targetUrl);
    }, redirectDelayMs);
    const t3 = setTimeout(() => {
      setShowManualHint(true);
    }, redirectDelayMs + 1500);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [hasVideo, targetUrl, redirectDelayMs]);

  return (
    <div
      style={{ backgroundColor: "#020617", color: "#f8fafc" }}
      className="flex min-h-screen flex-col items-center justify-center p-4"
    >
      <div
        style={{ backgroundColor: "#0f172a", borderColor: "#1e293b", color: "#f8fafc" }}
        className="w-full max-w-sm overflow-hidden rounded-3xl border p-5 text-center shadow-2xl"
      >
        <div
          style={{
            backgroundColor: "rgba(16, 185, 129, 0.14)",
            borderColor: "rgba(52, 211, 153, 0.35)",
            color: "#6ee7b7",
          }}
          className="mb-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider"
        >
          <span>
            {hasVideo
              ? `🎬 Video Produk • Resmi ${marketplace}`
              : `🔒 Terverifikasi • Resmi ${marketplace}`}
          </span>
        </div>

        {hasVideo ? (
          <div className="mx-auto mb-4 overflow-hidden rounded-2xl border border-slate-700/80 bg-black shadow-inner">
            <video
              src={videoUrl!}
              poster={imageUrl || undefined}
              controls
              playsInline
              autoPlay
              muted
              className="max-h-[52vh] w-full object-contain"
              onEnded={() => {
                window.location.replace(targetUrl);
              }}
            />
          </div>
        ) : (
          <div className="mx-auto mb-4 aspect-square w-44 overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 shadow-inner">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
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
        )}

        <h1
          style={{ color: "#ffffff" }}
          className="line-clamp-2 text-base font-bold leading-snug"
        >
          {productName}
        </h1>

        {price && price > 0 ? (
          <p style={{ color: "#34d399" }} className="mt-1.5 text-sm font-bold">
            Kisaran Rp {Number(price).toLocaleString("id-ID")}
          </p>
        ) : null}

        {hasVideo ? (
          <p style={{ color: "#cbd5e1" }} className="mt-2.5 text-xs">
            Tonton singkat video produknya, atau langsung lewati ke {marketplace}.
          </p>
        ) : (
          <>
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
            <p style={{ color: "#cbd5e1" }} className="mt-2.5 text-xs">
              Menuju toko resmi {marketplace} &amp; mengecek promo...
            </p>
          </>
        )}

        <a
          href={targetUrl}
          style={{ backgroundColor: "#f59e0b", color: "#0f172a" }}
          className="mt-4 inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold shadow-md active:scale-95"
        >
          {hasVideo
            ? `Lewati & Masuk ke ${marketplace} →`
            : `Buka ${marketplace} Sekarang →`}
        </a>

        {showManualHint && !hasVideo && (
          <p style={{ color: "#fcd34d" }} className="mt-2 text-[11px]">
            Halaman belum terbuka otomatis? Klik tombol kuning di atas.
          </p>
        )}

        <button
          type="button"
          onClick={() => window.history.back()}
          style={{ color: "#94a3b8", borderColor: "#334155" }}
          className="mt-2.5 inline-flex w-full items-center justify-center rounded-xl border px-4 py-2 text-xs font-semibold hover:bg-slate-800/60 active:scale-95"
        >
          ← Kembali ke Katalog
        </button>

        <p style={{ color: "#64748b" }} className="mt-3 text-[10px]">
          Koneksi aman ke halaman resmi {marketplace}. Tautan afiliasi.
        </p>
      </div>
    </div>
  );
}