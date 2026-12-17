"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface GreetingData {
  greeting: string;
  dateLabel: string;
  temperatureC: number;
  windKmh: number;
  usdIdr: number;
}

export default function MorningGreetingBanner() {
  const [data, setData] = useState<GreetingData | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/daily-greeting")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json) setData(json);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (!data) return null;

  return (
    <div className="mb-5 rounded-2xl border border-amber-500/30 bg-gradient-to-r from-slate-900 via-slate-900/95 to-amber-950/30 p-4 shadow-lg">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-bold text-amber-300">{data.greeting}</p>
          <p className="mt-0.5 text-xs text-slate-300">
            {data.dateLabel} • Lumajang {data.temperatureC}°C (angin {data.windKmh} km/j) • Kurs $1 = Rp{" "}
            {data.usdIdr.toLocaleString("id-ID")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/autopilot"
            className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
          >
            Auto-Pilot Studio
          </Link>
          <Link
            href="/office"
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
          >
            KAU Tower 3D
          </Link>
        </div>
      </div>
    </div>
  );
}
