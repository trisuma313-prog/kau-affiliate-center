"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Product } from "@/src/types/product";
import {
  buildSingleProductWaStatus,
  WA_STATUS_HARD_LIMIT,
} from "@/src/lib/wa-status";
import {
  useShareTracker,
  type ShareFilterMode,
} from "@/src/lib/share-tracker";
import {
  ShareStatusBadge,
  UnsharedNoticeBanner,
} from "@/src/components/UnsharedNoticeBanner";
import WaStatusQueueModal, {
  type WaQueueSourceItem,
} from "@/src/components/WaStatusQueueModal";

type ProductWithExtras = Product & {
  click_count?: number;
  marketplace?: string | null;
  price?: number | string | null;
};

function hasUrl(url?: string | null): boolean {
  return !!url && url.trim().length > 0;
}

function safeImage(url?: string | null): string | null {
  if (!url) return null;
  const t = url.trim();
  if (!t) return null;
  if (t.startsWith("/")) return t;
  if (/^https?:\/\//i.test(t)) return t;
  return `https://${t}`;
}

function directAffiliateLink(product: Product): string {
  return (product.affiliate_url || "").trim();
}

function getClickCount(product: Product): number {
  return Number((product as ProductWithExtras).click_count || 0);
}

function getSiteOrigin(): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  if (typeof window !== "undefined") return window.location.origin;
  return "https://kau-affiliate-center.vercel.app";
}

function toQueueItem(product: ProductWithExtras): WaQueueSourceItem {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    affiliate_url: product.affiliate_url,
    image_url: product.image_url,
    marketplace: product.marketplace,
    price: product.price,
  };
}

function buildWaStatusCaption(product: ProductWithExtras, link: string) {
  return buildSingleProductWaStatus({
    id: String(product.id),
    title: product.name,
    shortDesc: product.description || undefined,
    goUrl: link,
    marketplaceLabel: product.marketplace?.trim()
      ? `${product.marketplace.trim()} (Resmi)`
      : "Shopee (Resmi)",
  });
}

export default function AffiliateCatalog({
  products,
  scopeKey,
}: {
  products: Product[];
  scopeKey?: string | null;
}) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [shareFilter, setShareFilter] = useState<ShareFilterMode>("all");
  const [copiedState, setCopiedState] = useState<{
    id: string | number;
    type: "link" | "caption";
  } | null>(null);
  const [queueSession, setQueueSession] = useState<{
    sessionId: number;
    items: WaQueueSourceItem[];
  } | null>(null);

  const {
    shareMap,
    isHydrated,
    getRecord,
    markShared,
    unmarkShared,
    resetAll,
  } = useShareTracker(scopeKey);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((item) => {
      if (item.category && item.category.trim()) {
        set.add(item.category.trim());
      }
    });
    return ["ALL", ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((item) => {
      const matchesCategory =
        selectedCategory === "ALL" ||
        (item.category ?? "").trim().toLowerCase() ===
          selectedCategory.toLowerCase();

      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.category ?? "").toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q);

      const isItemShared = Boolean(shareMap[String(item.id)]);
      const matchesShare =
        !isHydrated ||
        shareFilter === "all" ||
        (shareFilter === "shared" ? isItemShared : !isItemShared);

      return matchesCategory && matchesSearch && matchesShare;
    });
  }, [products, search, selectedCategory, shareFilter, shareMap, isHydrated]);

  function openQueue(list: Product[]) {
    const queueable = list.map((item) => toQueueItem(item as ProductWithExtras));
    if (queueable.length === 0) return;
    setQueueSession((prev) => ({
      sessionId: (prev?.sessionId ?? 0) + 1,
      items: queueable,
    }));
  }

  async function copyText(
    id: string | number,
    type: "link" | "caption",
    text: string
  ) {
    try {
      await navigator.clipboard.writeText(text);
      markShared(id, "wa_status");
      setCopiedState({ id, type });
      setTimeout(() => setCopiedState(null), 2000);
    } catch {
      const fallback = window.prompt("Salin teks ini:", text);
      if (fallback !== null) {
        markShared(id, "wa_status");
      }
    }
  }

  return (
    <section className="space-y-5 rounded-xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">{"\u{1F6CD}\uFE0F Katalog Rekomendasi Affiliate"}</h2>
          <p className="mt-0.5 text-sm text-slate-400">
            Pantau link yang belum &amp; sudah di-share, salin Status WA aman {"\u2264"} {WA_STATUS_HARD_LIMIT} karakter, atau kirim lewat Antrean 1-per-1.
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg bg-slate-700 px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-slate-600"
          >
            {"\u{1F5A8}\uFE0F Cetak / PDF"}
          </button>
          <Link
            href="/products"
            className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-orange-600"
          >
            + Kelola Produk
          </Link>
        </div>
      </div>

      {/* Banner Notifikasi Link Belum Di-share */}
      <div className="print:hidden">
        <UnsharedNoticeBanner
          products={products}
          shareMap={shareMap}
          isHydrated={isHydrated}
          filterMode={shareFilter}
          onFilterChange={setShareFilter}
          onSelectUnsharedProduct={(prod) => openQueue([prod])}
          onQueueUnshared={(list) => openQueue(list)}
          onResetAll={resetAll}
        />
      </div>

      <div className="flex flex-col gap-3 md:flex-row print:hidden">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama produk atau deskripsi..."
          className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm focus:border-orange-500 focus:outline-none"
        />

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-orange-500 text-white"
                    : "border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {cat === "ALL" ? "Semua Kategori" : cat}
              </button>
            );
          })}
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-slate-800/50 py-10 text-center text-slate-400">
          <p className="mb-3">
            {shareFilter === "unshared"
              ? "Mantap! Tidak ada link produk yang belum di-share pada filter ini."
              : "Tidak ada produk yang cocok dengan pencarian atau filter saat ini."}
          </p>
          {shareFilter !== "all" ? (
            <button
              type="button"
              onClick={() => setShareFilter("all")}
              className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-600"
            >
              Tampilkan Semua Produk
            </button>
          ) : (
            products.length === 0 && (
              <Link
                href="/products/new"
                className="inline-block rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
              >
                {"\u2795 Tambah Produk Pertama"}
              </Link>
            )
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredProducts.map((product) => {
            const extras = product as ProductWithExtras;
            const available = hasUrl(product.affiliate_url);
            const directUrl = directAffiliateLink(product);
            const trackUrl = `${getSiteOrigin()}/go/${product.id}`;
            const waLink = `${trackUrl}${trackUrl.includes("?") ? "&" : "?"}src=wa&v=9`;
            const waDraft = buildWaStatusCaption(extras, waLink);
            const img = safeImage(product.image_url);
            const clicks = getClickCount(product);
            const isPopular = clicks >= 5;
            const record = isHydrated ? getRecord(product.id) : null;
            const isLinkCopied =
              copiedState?.id === product.id && copiedState.type === "link";
            const isCaptionCopied =
              copiedState?.id === product.id && copiedState.type === "caption";

            return (
              <article
                key={product.id}
                className={`flex flex-col justify-between gap-4 rounded-xl border bg-slate-800 p-4 transition ${
                  isHydrated && !record
                    ? "border-amber-400/40"
                    : "border-slate-700"
                }`}
              >
                <div className="space-y-3">
                  {/* Baris tanda wajib Belum / Sudah Di-share */}
                  {isHydrated && (
                    <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
                      <ShareStatusBadge
                        record={record}
                        onToggle={() =>
                          record
                            ? unmarkShared(product.id)
                            : markShared(product.id, "wa_status")
                        }
                      />
                      {available && (
                        <button
                          type="button"
                          onClick={() => openQueue([product])}
                          className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                        >
                          Kirim Status WA
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex gap-4">
                    {img ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={img}
                        alt={product.name}
                        className="h-24 w-24 shrink-0 rounded-lg border border-slate-700 bg-slate-900 object-cover"
                      />
                    ) : (
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-2xl">
                        {"\u{1F381}"}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-semibold leading-snug">
                          {product.name}
                        </h3>
                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                          {isPopular && (
                            <span className="inline-flex items-center rounded-full bg-gradient-to-r from-orange-500 to-rose-500 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
                              {"\u{1F525} Populer"}
                            </span>
                          )}
                          <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-400">
                            {product.status || "active"}
                          </span>
                        </div>
                      </div>

                      <p className="mt-1 text-xs text-slate-400">
                        Kategori: {product.category || "Umum"}
                      </p>

                      {product.description && (
                        <p className="mt-2 line-clamp-2 text-sm text-slate-300">
                          {product.description}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 print:hidden">
                  {available ? (
                    <>
                      <a
                        href={directUrl}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="min-w-[140px] flex-1 rounded-lg bg-orange-500 px-3 py-2.5 text-center text-sm font-semibold transition-colors hover:bg-orange-600"
                      >
                        {"\u{1F6D2} Buka Link Asli"}
                      </a>

                      <button
                        type="button"
                        onClick={() => copyText(product.id, "link", trackUrl)}
                        className="shrink-0 rounded-lg bg-slate-700 px-3 py-2.5 text-xs font-semibold transition-colors hover:bg-slate-600"
                      >
                        {isLinkCopied ? "\u2705 Link /go/" : "\u{1F4CB} Link /go/"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          copyText(product.id, "caption", waDraft.text)
                        }
                        className="shrink-0 rounded-lg bg-indigo-600 px-3 py-2.5 text-xs font-semibold transition-colors hover:bg-indigo-500"
                      >
                        {isCaptionCopied
                          ? "\u2705 Tersalin"
                          : `\u{1F4E2} WA (${waDraft.length}/${WA_STATUS_HARD_LIMIT})`}
                      </button>
                    </>
                  ) : (
                    <span className="w-full rounded-lg border border-slate-700/70 bg-slate-900/70 px-3 py-2.5 text-center text-xs text-slate-400">
                      Link affiliate belum diisi — klik Kelola Produk untuk menambahkan
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {queueSession && (
        <WaStatusQueueModal
          key={queueSession.sessionId}
          items={queueSession.items}
          scopeKey={scopeKey}
          defaultLinkMode="track"
          onClose={() => setQueueSession(null)}
        />
      )}
    </section>
  );
}