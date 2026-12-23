import Link from "next/link";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

function getSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, key, { auth: { persistSession: false } });
}

function formatSourceLabel(src: string): string {
  const s = src.toLowerCase();
  if (s === "wa") return "Status / Chat WhatsApp";
  if (s === "catalog") return "Katalog Utama (/)";
  if (s === "bio") return "Bio Link (/bio)";
  if (s === "room") return "Room Marketplace (/room)";
  if (s === "fb") return "Facebook";
  return src.toUpperCase();
}

export default async function ReportsAnalyticsPage() {
  const supabase = getSupabaseServerClient();

  const [{ data: productsData }, { data: clicksData }] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, marketplace, click_count, share_count")
      .order("click_count", { ascending: false }),
    supabase
      .from("clicks")
      .select("product_id, source")
      .order("id", { ascending: false })
      .limit(1000),
  ]);

  const products = productsData || [];
  const clicks = clicksData || [];

  // Hitung distribusi sumber klik (src)
  const sourceMap = new Map<string, number>();
  clicks.forEach((c) => {
    const key = String(c.source || "direct").toLowerCase().trim();
    sourceMap.set(key, (sourceMap.get(key) || 0) + 1);
  });

  const sourceStats = Array.from(sourceMap.entries())
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count);

  const totalLoggedClicks = clicks.length;
  const totalProductClicks = products.reduce(
    (sum, p) => sum + Number(p.click_count || 0),
    0
  );
  const totalShares = products.reduce(
    (sum, p) => sum + Number(p.share_count || 0),
    0
  );

  // Produk bintang (punya klik terbanyak)
  const topProducts = products
    .filter((p) => Number(p.click_count || 0) > 0)
    .slice(0, 5);

  // Produk perlu evaluasi (sudah disebar >= 5x tapi masih 0 klik)
  const needEvaluation = products.filter(
    (p) => Number(p.share_count || 0) >= 5 && Number(p.click_count || 0) === 0
  );

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8 text-slate-900">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Analitik Sumber Klik &amp; Evaluasi
            </h1>
            <p className="text-sm text-slate-600">
              Pantau kanal paling menghasilkan klik &amp; produk yang perlu dioptimasi.
            </p>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            ← Kembali ke Produk
          </Link>
        </div>

        {/* Ringkasan Utama */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Total Klik Produk
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">
              {totalProductClicks}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Total Sebar Bot
            </p>
            <p className="mt-1 text-2xl font-bold text-blue-600">
              {totalShares}x
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase text-slate-500">
              Log Sumber Tercatat
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {totalLoggedClicks}
            </p>
          </div>
        </div>

        {/* Grafik Batang Sumber Klik */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Distribusi Sumber Traffic (?src=)
          </h2>
          {sourceStats.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              Belum ada log sumber klik yang tercatat.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {sourceStats.map((item) => {
                const pct =
                  totalLoggedClicks > 0
                    ? Math.round((item.count / totalLoggedClicks) * 100)
                    : 0;
                return (
                  <div key={item.source} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-slate-800">
                        {formatSourceLabel(item.source)}
                      </span>
                      <span className="text-slate-600">
                        {item.count} klik ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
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

        {/* Dua Kolom: Produk Bintang vs Perlu Evaluasi */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-emerald-700">
              Top Performer (Paling Banyak Klik)
            </h2>
            {topProducts.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Belum ada produk yang memiliki klik.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {topProducts.map((p, idx) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div className="min-w-0">
                      <span className="mr-2 font-semibold text-slate-400">
                        #{idx + 1}
                      </span>
                      <span className="font-medium text-slate-900">
                        {p.name}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      {p.click_count} klik
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-amber-200 bg-amber-50/40 p-5 shadow-sm">
            <h2 className="text-base font-bold text-amber-800">
              Perlu Evaluasi (Sebar ≥ 5×, 0 Klik)
            </h2>
            {needEvaluation.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">
                Semua produk yang sudah disebar ≥ 5× sudah menghasilkan klik atau belum mencapai 5× sebar.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-amber-200/60 text-sm">
                {needEvaluation.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <span className="truncate font-medium text-slate-900">
                      {p.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                      {p.share_count}x sebar • 0 klik
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}