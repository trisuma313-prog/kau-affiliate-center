import Link from "next/link";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const ROOM_LIST = [
  { slug: "all", label: "Semua Room" },
  { slug: "shopee", label: "Shopee" },
  { slug: "tiktok", label: "TikTok Shop" },
  { slug: "tokopedia", label: "Tokopedia" },
  { slug: "lazada", label: "Lazada" },
  { slug: "lynk", label: "Lynk.id" },
];

function getRoomTheme(slug?: string | null) {
  const m = (slug || "").toLowerCase();
  if (m.includes("tokopedia")) {
    return {
      text: "text-emerald-600",
      tabActive: "bg-emerald-600 text-white shadow-sm",
      badge: "bg-emerald-600 text-white",
      link: "text-emerald-600 hover:underline",
    };
  }
  if (m.includes("tiktok")) {
    return {
      text: "text-slate-900",
      tabActive: "bg-slate-900 text-white shadow-sm",
      badge: "bg-slate-900 text-white",
      link: "text-slate-900 hover:underline",
    };
  }
  if (m.includes("lazada")) {
    return {
      text: "text-blue-600",
      tabActive: "bg-blue-600 text-white shadow-sm",
      badge: "bg-blue-600 text-white",
      link: "text-blue-600 hover:underline",
    };
  }
  if (m.includes("lynk")) {
    return {
      text: "text-indigo-600",
      tabActive: "bg-indigo-600 text-white shadow-sm",
      badge: "bg-indigo-600 text-white",
      link: "text-indigo-600 hover:underline",
    };
  }
  // Default: Shopee / All
  return {
    text: "text-orange-600",
    tabActive: "bg-orange-500 text-white shadow-sm",
    badge: "bg-orange-500 text-white",
    link: "text-orange-600 hover:underline",
  };
}

export const dynamic = "force-dynamic";

export default async function MarketplaceRoomPage({
  params,
}: {
  params: Promise<{ marketplace: string }>;
}) {
  const { marketplace } = await params;
  const activeSlug = marketplace.toLowerCase();
  const activeTheme = getRoomTheme(activeSlug);

  let query = supabase
    .from("products")
    .select(
      "id, name, marketplace, price, image_url, click_count, share_count, last_shared_at"
    )
    .order("last_shared_at", { ascending: true, nullsFirst: true });

  if (activeSlug !== "all") {
    query = query.ilike("marketplace", `%${activeSlug}%`);
  }

  const { data: products } = await query;
  const items = products || [];
  const totalClicks = items.reduce(
    (acc, p) => acc + Number(p.click_count || 0),
    0
  );
  const totalShares = items.reduce(
    (acc, p) => acc + Number(p.share_count || 0),
    0
  );

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8 text-slate-900">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Room Marketplace:{" "}
              <span className={`capitalize ${activeTheme.text}`}>
                {activeSlug}
              </span>
            </h1>
            <p className="text-sm text-slate-600">
              Antrean rotasi merata &amp; statistik klik khusus untuk room ini.
            </p>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            ← Kembali ke Produk
          </Link>
        </div>

        {/* Navigasi Tab Antar Room */}
        <div className="flex flex-wrap gap-2">
          {ROOM_LIST.map((room) => {
            const isActive = activeSlug === room.slug;
            const roomTheme = getRoomTheme(room.slug);
            return (
              <Link
                key={room.slug}
                href={`/room/${room.slug}`}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? roomTheme.tabActive
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                {room.label}
              </Link>
            );
          })}
        </div>

        {/* Ringkasan Statistik Room */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm">
            <p className="text-xs text-slate-500 uppercase font-semibold">
              Total Produk
            </p>
            <p className="text-2xl font-bold mt-1">{items.length}</p>
          </div>
          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm">
            <p className="text-xs text-slate-500 uppercase font-semibold">
              Total Klik
            </p>
            <p className="text-2xl font-bold mt-1 text-emerald-600">
              {totalClicks}
            </p>
          </div>
          <div className="rounded-xl bg-white p-4 border border-slate-200 shadow-sm">
            <p className="text-xs text-slate-500 uppercase font-semibold">
              Total Sebar
            </p>
            <p className={`text-2xl font-bold mt-1 ${activeTheme.text}`}>
              {totalShares}
            </p>
          </div>
        </div>

        {/* Daftar Antrean Produk */}
        <div className="rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          {items.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-sm">
              Belum ada produk di room{" "}
              <strong className="capitalize">{activeSlug}</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-3 font-semibold">Urutan</th>
                    <th className="p-3 font-semibold">Produk</th>
                    <th className="p-3 font-semibold">Toko</th>
                    <th className="p-3 font-semibold">Harga</th>
                    <th className="p-3 font-semibold">Klik</th>
                    <th className="p-3 font-semibold">Sebar</th>
                    <th className="p-3 font-semibold">Link /go</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((p, idx) => {
                    const rowTheme = getRoomTheme(p.marketplace);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="p-3 font-medium text-slate-500">
                          #{idx + 1}
                        </td>
                        <td className="p-3 font-medium text-slate-900">
                          {p.name}
                        </td>
                        <td className="p-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${rowTheme.badge}`}
                          >
                            {p.marketplace || "Shopee"}
                          </span>
                        </td>
                        <td className="p-3">
                          {p.price
                            ? `Rp${Number(p.price).toLocaleString("id-ID")}`
                            : "-"}
                        </td>
                        <td className="p-3 font-semibold text-emerald-600">
                          {p.click_count || 0}
                        </td>
                        <td className="p-3 text-slate-600">
                          {p.share_count || 0}x
                        </td>
                        <td className="p-3">
                          <Link prefetch={false}
                            href={`/go/${encodeURIComponent(p.id)}?src=room`}
                            target="_blank"
                            className={`font-medium ${rowTheme.link}`}
                          >
                            Buka →
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}