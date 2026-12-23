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
  if (s === "tg") return "Telegram";
  if (s === "tiktok") return "TikTok";
  if (s === "ig") return "Instagram";
  return src.toUpperCase();
}

function getWibHour(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  // Konversi ke WIB (UTC+7)
  const wibHour = (d.getUTCHours() + 7) % 24;
  return wibHour;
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
      .select("product_id, source, created_at")
      .order("id", { ascending: false })
      .limit(1000),
  ]);

  const products = productsData || [];
  const clicks = clicksData || [];
  const productMap = new Map(products.map((p) => [p.id, p]));

  // 1. Hitung distribusi sumber klik (src)
  const sourceMap = new Map<string, number>();
  // 2. Hitung Peta Jam Ramai Klik (WIB)
  const slotCounts = {
    pagi: 0, // 05.00 - 10.59
    siang: 0, // 11.00 - 16.59
    malam: 0, // 17.00 - 23.59
    diniHari: 0, // 00.00 - 04.59
  };
  // 3. Hitung Top Produk 7 Hari Terakhir
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const weeklyProductClicks = new Map<number, number>();

  clicks.forEach((c) => {
    const key = String(c.source || "direct").toLowerCase().trim();
    sourceMap.set(key, (sourceMap.get(key) || 0) + 1);

    const wibHour = getWibHour(c.created_at);
    if (wibHour !== null) {
      if (wibHour >= 5 && wibHour <= 10) slotCounts.pagi += 1;
      else if (wibHour >= 11 && wibHour <= 16) slotCounts.siang += 1;
      else if (wibHour >= 17 && wibHour <= 23) slotCounts.malam += 1;
      else slotCounts.diniHari += 1;
    }

    if (c.created_at) {
      const ts = new Date(c.created_at).getTime();
      if (!Number.isNaN(ts) && ts >= sevenDaysAgo && c.product_id) {
        const pid = Number(c.product_id);
        weeklyProductClicks.set(pid, (weeklyProductClicks.get(pid) || 0) + 1);
      }
    }
  });

  const sourceStats = Array.from(sourceMap.entries())
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count);

  const timeSlots = [
    { key: "pagi", label: "🌅 Pagi (05.00–10.59 WIB)", count: slotCounts.pagi },
    { key: "siang", label: "☀️ Siang (11.00–16.59 WIB)", count: slotCounts.siang },
    { key: "malam", label: "🌙 Malam (17.00–23.59 WIB)", count: slotCounts.malam },
    { key: "diniHari", label: "🌌 Dini Hari (00.00–04.59 WIB)", count: slotCounts.diniHari },
  ];

  const totalTimeClicks = timeSlots.reduce((sum, s) => sum + s.count, 0);
  const bestSlot =
    totalTimeClicks > 0
      ? [...timeSlots].sort((a, b) => b.count - a.count)[0]
      : null;

  const topWeeklyProducts = Array.from(weeklyProductClicks.entries())
    .map(([productId, weeklyClicks]) => ({
      product: productMap.get(productId),
      productId,
      weeklyClicks,
    }))
    .filter((item) => Boolean(item.product))
    .sort((a, b) => b.weeklyClicks - a.weeklyClicks)
    .slice(0, 5);

  const totalLoggedClicks = clicks.length;
  const totalProductClicks = products.reduce(
    (sum, p) => sum + Number(p.click_count || 0),
    0
  );
  const totalShares = products.reduce(
    (sum, p) => sum + Number(p.share_count || 0),
    0
  );

  // Produk bintang sepanjang waktu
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
              Analitik Sumber Klik, Jam Ramai &amp; Evaluasi
            </h1>
            <p className="text-sm text-slate-600">
              Pantau kanal paling menghasilkan klik, waktu terbaik posting WA/FB, dan produk winning.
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

        {/* Peta Jam Ramai Klik (WIB) */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-bold text-slate-900">
              ⏰ Peta Jam Ramai Klik (WIB)
            </h2>
            {bestSlot && (
              <span className="inline-flex w-fit rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                Waktu Terbaik: {bestSlot.label}
              </span>
            )}
          </div>
          {totalTimeClicks === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              Data jam klik belum cukup. Bagikan link pantau ke WA/FB untuk mulai memetakan jam ramai.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {timeSlots.map((slot) => {
                const pct = Math.round((slot.count / totalTimeClicks) * 100);
                const isBest = bestSlot?.key === slot.key && slot.count > 0;
                return (
                  <div key={slot.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className={isBest ? "font-bold text-emerald-700" : "text-slate-800"}>
                        {slot.label}
                      </span>
                      <span className="text-slate-600">
                        {slot.count} klik ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isBest ? "bg-emerald-500" : "bg-sky-500"
                        }`}
                        style={{ width: `${Math.max(pct, slot.count > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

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

        {/* Top 5 Winning 7 Hari Terakhir */}
        {topWeeklyProducts.length > 0 && (
          <section className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm">
            <h2 className="text-base font-bold text-emerald-800">
              🔥 Top Winning (7 Hari Terakhir)
            </h2>
            <ul className="mt-3 divide-y divide-emerald-200/60 text-sm">
              {topWeeklyProducts.map((item, idx) => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0">
                    <span className="mr-2 font-semibold text-emerald-600">
                      #{idx + 1}
                    </span>
                    <span className="font-medium text-slate-900">
                      {item.product?.name}
                    </span>
                    <span className="ml-2 text-xs text-slate-500">
                      ({item.product?.marketplace || "Shopee"})
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                      {item.weeklyClicks} klik / 7 hr
                    </span>
                    <Link
                      href={`/products/edit/${item.productId}`}
                      className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Edit
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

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