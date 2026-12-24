"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Product } from "@/src/types/product";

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
  return Number((product as Product & { click_count?: number }).click_count || 0);
}

function buildPromoCaption(product: Product, link: string): string {
  const lines = [`🔥 Rekomendasi: ${product.name}`];
  if (product.category?.trim()) {
    lines.push(`📂 Kategori: ${product.category.trim()}`);
  }
  if (product.description?.trim()) {
    lines.push(`\n${product.description.trim()}`);
  }
  lines.push(`\n🛒 Cek produk & promo di sini:\n${link}`);
  return lines.join("\n");
}

export default function AffiliateCatalog({ products }: { products: Product[] }) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [copiedState, setCopiedState] = useState<{
    id: string | number;
    type: "link" | "caption";
  } | null>(null);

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

      return matchesCategory && matchesSearch;
    });
  }, [products, search, selectedCategory]);

  async function copyText(
    id: string | number,
    type: "link" | "caption",
    text: string
  ) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedState({ id, type });
      setTimeout(() => setCopiedState(null), 2000);
    } catch {
      window.prompt("Salin teks ini:", text);
    }
  }

  return (
    <section className="bg-slate-900 rounded-xl p-6 border border-slate-800">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h2 className="text-2xl font-bold">🛍️ Katalog Rekomendasi Affiliate</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Salin link /go/ (Open Graph + lacak klik) untuk Status WA HP & chat agar pratinjau produk tampil rapi.
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="bg-slate-700 hover:bg-slate-600 transition-colors px-4 py-2.5 rounded-lg font-semibold text-sm"
          >
            🖨️ Cetak / PDF
          </button>
          <Link
            href="/products"
            className="bg-orange-500 hover:bg-orange-600 transition-colors px-4 py-2.5 rounded-lg font-semibold text-sm"
          >
            + Kelola Produk
          </Link>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-3 mb-6 print:hidden">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama produk atau deskripsi..."
          className="flex-1 rounded-lg px-4 py-2.5 bg-slate-800 border border-slate-700 text-sm focus:outline-none focus:border-orange-500"
        />

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  active
                    ? "bg-orange-500 text-white"
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700"
                }`}
              >
                {cat === "ALL" ? "Semua Kategori" : cat}
              </button>
            );
          })}
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="text-center py-10 text-slate-400 bg-slate-800/50 rounded-lg border border-slate-800">
          <p className="mb-3">
            Tidak ada produk yang cocok dengan pencarian atau filter saat ini.
          </p>
          {products.length === 0 && (
            <Link
              href="/products/new"
              className="inline-block bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg text-sm font-semibold"
            >
              ➕ Tambah Produk Pertama
            </Link>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filteredProducts.map((product) => {
            const available = hasUrl(product.affiliate_url);
            const directUrl = directAffiliateLink(product);
            const trackUrl = `https://kau-affiliate-center.vercel.app/go/${product.id}`;
            const img = safeImage(product.image_url);
            const clicks = getClickCount(product);
            const isPopular = clicks >= 5;
            const isLinkCopied =
              copiedState?.id === product.id && copiedState.type === "link";
            const isCaptionCopied =
              copiedState?.id === product.id && copiedState.type === "caption";

            return (
              <article
                key={product.id}
                className="bg-slate-800 rounded-xl p-4 border border-slate-700 flex flex-col justify-between gap-4"
              >
                <div className="flex gap-4">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={img}
                      alt={product.name}
                      className="w-24 h-24 object-cover rounded-lg border border-slate-700 shrink-0 bg-slate-900"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-lg border border-slate-700 bg-slate-900 flex items-center justify-center text-2xl shrink-0">
                      🎁
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-lg font-semibold leading-snug">
                        {product.name}
                      </h3>
                      <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                        {isPopular && (
                          <span className="inline-flex items-center rounded-full bg-gradient-to-r from-orange-500 to-rose-500 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
                            🔥 Populer
                          </span>
                        )}
                        <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                          {product.status || "active"}
                        </span>
                      </div>
                    </div>

                    <p className="text-slate-400 text-xs mt-1">
                      Kategori: {product.category || "Umum"}
                    </p>

                    {product.description && (
                      <p className="text-slate-300 text-sm mt-2 line-clamp-2">
                        {product.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 print:hidden">
                  {available ? (
                    <>
                      <a
                        href={directUrl}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="flex-1 min-w-[160px] text-center bg-orange-500 hover:bg-orange-600 transition-colors py-2.5 px-3 rounded-lg text-sm font-semibold"
                      >
                        🛒 Buka Link Asli
                      </a>

                      <button
                        type="button"
                        onClick={() =>
                          copyText(product.id, "link", trackUrl)
                        }
                        className="bg-slate-700 hover:bg-slate-600 transition-colors py-2.5 px-3 rounded-lg text-xs font-semibold shrink-0"
                      >
                        {isLinkCopied ? "✅ Link WA" : "📋 Link WA"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            product.id,
                            "caption",
                            buildPromoCaption(product, trackUrl)
                          )
                        }
                        className="bg-indigo-600 hover:bg-indigo-500 transition-colors py-2.5 px-3 rounded-lg text-xs font-semibold shrink-0"
                      >
                        {isCaptionCopied ? "✅ Caption" : "📢 Caption"}
                      </button>
                    </>
                  ) : (
                    <span className="w-full text-center text-xs text-slate-400 bg-slate-900/70 py-2.5 px-3 rounded-lg border border-slate-700/70">
                      Link affiliate belum diisi — klik Kelola Produk untuk menambahkan
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}