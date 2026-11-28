"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../src/lib/supabase";
import type { Product } from "../src/types/product";

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCatalog() {
      setLoading(true);
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("status", "active")
        .order("id", { ascending: false });

      if (!error && data) {
        setProducts(data);
      }
      setLoading(false);
    }

    loadCatalog();
  }, []);

  return (
    <main className="min-h-screen bg-[#020617] text-slate-100 px-4 sm:px-6 py-10">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
          <div className="space-y-1.5">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
              Kurasi Produk Pilihan
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Etalase Rekomendasi
            </h1>
            <p className="text-sm text-slate-400 max-w-xl">
              Pilihan produk aktif yang terhubung langsung dengan sistem pelacak klik.
            </p>
          </div>

          <Link
            href="/products"
            className="self-start sm:self-auto bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-800 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors"
          >
            Control Center →
          </Link>
        </header>

        {loading ? (
          <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-6 text-sm text-slate-400">
            Memuat katalog produk...
          </div>
        ) : products.length === 0 ? (
          <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-6 text-sm text-slate-400">
            Belum ada produk aktif yang ditampilkan saat ini.
          </div>
        ) : (
          <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {products.map((item) => (
              <article
                key={item.id}
                className="group bg-slate-900/65 hover:bg-slate-900/90 border border-slate-800/80 hover:border-slate-700/80 rounded-2xl p-5 flex flex-col justify-between gap-5 transition-all"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-800/90 text-slate-300">
                      {item.category || "Umum"}
                    </span>
                    <span className="text-slate-400">
                      {item.marketplace || "Marketplace"}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-white group-hover:text-amber-300 transition-colors">
                    {item.name}
                  </h2>
                  {item.description && (
                    <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                      {item.description}
                    </p>
                  )}
                </div>

                <Link
                  href={`/go/${item.id}?src=catalog`}
                  className="inline-flex items-center justify-center w-full bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold"
                >
                  Buka Produk →
                </Link>
              </article>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}