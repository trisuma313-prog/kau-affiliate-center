"use client";

import Link from "next/link";
import { useState } from "react";

type OnboardingChecklistProps = {
  productCount: number;
  hasTelegramConnected: boolean;
  bioUrl?: string;
};

export default function OnboardingChecklist({
  productCount,
  hasTelegramConnected,
  bioUrl = "/bio",
}: OnboardingChecklistProps) {
  const [hidden, setHidden] = useState(false);

  const step1Done = productCount >= 3;
  const step2Done = hasTelegramConnected;
  const step3Done = step1Done && step2Done;

  // Otomatis sembunyikan jika semua langkah sudah selesai atau ditutup user
  if (hidden || (step1Done && step2Done && productCount >= 5)) return null;

  const doneCount = [step1Done, step2Done, step3Done].filter(Boolean).length;
  const progressPct = Math.round((doneCount / 3) * 100);

  return (
    <section className="rounded-2xl border border-amber-500/30 bg-slate-900/90 p-5 text-slate-100 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
            🚀 Panduan Mulai Cepat • {doneCount}/3 Selesai
          </span>
          <h2 className="mt-1.5 text-base font-bold text-white">
            1 Menit Siap Pakai: Aktifkan Mesin Affiliate Anda
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setHidden(true)}
          className="text-xs text-slate-400 hover:text-slate-200"
        >
          Tutup ✕
        </button>
      </div>

      {/* Progress Bar */}
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* 3 Langkah Checklist */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {/* Langkah 1 */}
        <div
          className={`rounded-xl border p-3.5 text-xs ${
            step1Done
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-slate-800 bg-slate-950/70"
          }`}
        >
          <p className="font-bold text-white">
            {step1Done ? "✅" : "1."} Tambah 3 Produk Pertama
          </p>
          <p className="mt-1 text-slate-400">
            Saat ini: <strong className="text-slate-200">{productCount}</strong> produk di katalog Anda.
          </p>
          {!step1Done && (
            <Link
              href="/products/new"
              className="mt-2.5 inline-block rounded-lg bg-amber-400 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-300"
            >
              + Tambah Produk
            </Link>
          )}
        </div>

        {/* Langkah 2 */}
        <div
          className={`rounded-xl border p-3.5 text-xs ${
            step2Done
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-slate-800 bg-slate-950/70"
          }`}
        >
          <p className="font-bold text-white">
            {step2Done ? "✅" : "2."} Hubungkan Bot Telegram
          </p>
          <p className="mt-1 text-slate-400">
            Ketik <code className="text-amber-300">/myid</code> di bot lalu simpan Chat ID Anda untuk rekap &amp; notif klik.
          </p>
          {!step2Done && (
            <Link
              href="/products"
              className="mt-2.5 inline-block rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 font-semibold text-amber-300 hover:bg-amber-500/20"
            >
              Atur Telegram →
            </Link>
          )}
        </div>

        {/* Langkah 3 */}
        <div
          className={`rounded-xl border p-3.5 text-xs ${
            step3Done
              ? "border-emerald-500/40 bg-emerald-500/10"
              : "border-slate-800 bg-slate-950/70"
          }`}
        >
          <p className="font-bold text-white">
            {step3Done ? "✅" : "3."} Bagikan Link Bio / Katalog
          </p>
          <p className="mt-1 text-slate-400">
            Tempel link katalog di Bio TikTok, Status WA, atau Facebook Anda.
          </p>
          <Link
            href={bioUrl}
            target="_blank"
            className="mt-2.5 inline-block rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-semibold text-slate-200 hover:bg-slate-700"
          >
            Buka Bio Link →
          </Link>
        </div>
      </div>
    </section>
  );
}