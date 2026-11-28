"use client";

import { useEffect, useState, type FormEvent } from "react";
import ControlNav from "../../src/components/ControlNav";
import AuthGuard from "../../src/components/AuthGuard";
import { supabase } from "../../src/lib/supabase";
import type { Product } from "../../src/types/product";

interface SaleLogItem {
  id: number;
  product_id: number | null;
  product_name: string;
  source: string | null;
  quantity: number;
  commission: number;
  notes: string | null;
  created_at?: string;
}

export default function SalesPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<SaleLogItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [source, setSource] = useState<string>("wa");
  const [quantity, setQuantity] = useState<string>("1");
  const [commission, setCommission] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    const [{ data: prodData }, { data: saleData, error: saleError }] =
      await Promise.all([
        supabase.from("products").select("*").order("id", { ascending: false }),
        supabase
          .from("sales_logs")
          .select("*")
          .order("id", { ascending: false })
          .limit(50),
      ]);

    if (prodData && prodData.length > 0) {
      setProducts(prodData);
      setSelectedProductId((prev) => prev || String(prodData[0].id));
    }

    if (saleError) {
      setErrorMsg(
        "Tabel sales_logs belum tersedia atau belum diizinkan. Jalankan skrip SQL terlebih dahulu."
      );
    } else if (saleData) {
      setSales(saleData);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    const chosen = products.find((p) => String(p.id) === selectedProductId);
    if (!chosen) {
      setErrorMsg("Pilih produk terlebih dahulu.");
      return;
    }

    const qtyNum = Math.max(1, Number(quantity) || 1);
    const commNum = Math.max(0, Number(commission) || 0);

    setSaving(true);
    const { error } = await supabase.from("sales_logs").insert([
      {
        product_id: Number(chosen.id),
        product_name: chosen.name,
        source,
        quantity: qtyNum,
        commission: commNum,
        notes: notes.trim() || null,
      },
    ]);
    setSaving(false);

    if (error) {
      setErrorMsg(`Gagal menyimpan catatan penjualan: ${error.message}`);
      return;
    }

    setQuantity("1");
    setCommission("");
    setNotes("");
    setFeedback("Catatan penjualan & komisi berhasil disimpan.");
    await loadData();
  }

  const totalQty = sales.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const totalCommission = sales.reduce(
    (sum, item) => sum + Number(item.commission || 0),
    0
  );

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#020617] text-slate-100">
        <ControlNav />
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-7">
          <div className="border-b border-slate-800/80 pb-5 space-y-1.5">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
              Pencatatan Konversi
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Catat Penjualan & Komisi
            </h1>
            <p className="text-sm text-slate-400">
              Input penjualan yang berhasil closing agar langsung ikut terangkum di laporan WhatsApp.
            </p>
          </div>

          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Total Transaksi Tercatat
              </p>
              <p className="text-3xl font-bold text-white mt-1">{sales.length}</p>
            </div>
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Total Unit Terjual
              </p>
              <p className="text-3xl font-bold text-amber-400 mt-1">{totalQty}</p>
            </div>
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Total Komisi Tercatat
              </p>
              <p className="text-3xl font-bold text-emerald-400 mt-1">
                Rp {totalCommission.toLocaleString("id-ID")}
              </p>
            </div>
          </section>

          {errorMsg && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl px-4 py-3 text-sm">
              {errorMsg}
            </div>
          )}

          {feedback && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-xl px-4 py-3 text-sm">
              {feedback}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg shadow-black/20"
          >
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Produk Terjual *
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-emerald-500/70"
                >
                  {products.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Sumber Link
                </label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-emerald-500/70"
                >
                  <option value="wa">WhatsApp (wa)</option>
                  <option value="fb">Facebook / IG (fb)</option>
                  <option value="video">Video / Reels (video)</option>
                  <option value="catalog">Etalase (catalog)</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Jumlah Unit
                </label>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-emerald-500/70"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Perkiraan / Nilai Komisi (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step="100"
                  value={commission}
                  onChange={(e) => setCommission(e.target.value)}
                  placeholder="Contoh: 15000"
                  className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/70"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                Catatan Singkat (Opsional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Order dari grup WA ibu-ibu / promo gajian"
                className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/70"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving || products.length === 0}
                className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold px-5 py-2.5 rounded-xl text-sm transition-colors"
              >
                {saving ? "Menyimpan..." : "Simpan Penjualan"}
              </button>
            </div>
          </form>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-white">
              Riwayat Penjualan Terbaru
            </h2>
            {loading ? (
              <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 text-sm text-slate-400">
                Memuat riwayat penjualan...
              </div>
            ) : sales.length === 0 ? (
              <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 text-sm text-slate-400">
                Belum ada catatan penjualan.
              </div>
            ) : (
              <div className="grid gap-3">
                {sales.map((item) => (
                  <div
                    key={item.id}
                    className="bg-slate-900/65 border border-slate-800/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">
                        {item.product_name}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          ({item.quantity} unit • via {(item.source || "wa").toUpperCase()})
                        </span>
                      </p>
                      {item.notes && (
                        <p className="text-xs text-slate-400 mt-0.5">{item.notes}</p>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-emerald-400 shrink-0">
                      + Rp {Number(item.commission || 0).toLocaleString("id-ID")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </AuthGuard>
  );
}