"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import ControlNav from "../../src/components/ControlNav";
import AuthGuard from "../../src/components/AuthGuard";
import { supabase } from "../../src/lib/supabase";

interface ProductOption {
  id: number;
  name: string;
  price: number | null;
  commission_rate: number | null;
}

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

interface SaleSummaryItem {
  quantity: number;
  commission: number;
}

const SOURCES = [
  { key: "wa", label: "WhatsApp (wa)" },
  { key: "tiktok", label: "TikTok (tiktok)" },
  { key: "ig", label: "Instagram (ig)" },
  { key: "fb", label: "Facebook (fb)" },
  { key: "tg", label: "Telegram (tg)" },
  { key: "video", label: "Video / Reels (video)" },
  { key: "catalog", label: "Etalase (catalog)" },
];

const inputClass =
  "w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/70";
const labelClass =
  "block text-xs font-medium uppercase tracking-wider text-slate-400";

export default function SalesPage() {
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [sales, setSales] = useState<SaleLogItem[]>([]);
  const [allSalesSummary, setAllSalesSummary] = useState<SaleSummaryItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [productSearchQuery, setProductSearchQuery] = useState("");
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [source, setSource] = useState<string>("wa");
  const [quantity, setQuantity] = useState<string>("1");
  const [commission, setCommission] = useState<string>("");
  const [commissionTouched, setCommissionTouched] = useState(false);
  const [notes, setNotes] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    const [prodRes, saleRes, summaryRes] = await Promise.all([
      supabase
        .from("products")
        .select("id, name, price, commission_rate")
        .order("id", { ascending: false }),
      supabase
        .from("sales_logs")
        .select("*")
        .order("id", { ascending: false })
        .limit(50),
      supabase.from("sales_logs").select("quantity, commission"),
    ]);

    if (prodRes.error) {
      setErrorMsg(`Gagal memuat produk: ${prodRes.error.message}`);
    } else if (prodRes.data && prodRes.data.length > 0) {
      const list = prodRes.data as ProductOption[];
      setProducts(list);
      setSelectedProductId((prev) => prev || String(list[0].id));
    }

    if (saleRes.error) {
      setErrorMsg(
        `Gagal memuat riwayat penjualan: ${saleRes.error.message}. Pastikan kamu sudah login sebagai admin.`
      );
    } else if (saleRes.data) {
      setSales(saleRes.data as SaleLogItem[]);
    }

    if (summaryRes.data) {
      setAllSalesSummary(summaryRes.data as SaleSummaryItem[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  const chosen = useMemo(
    () => products.find((p) => String(p.id) === selectedProductId),
    [products, selectedProductId]
  );

  const qtyNum = Math.max(1, Math.floor(Number(quantity) || 1));

  // Perkiraan komisi = harga x persen x jumlah unit
  const estimate = useMemo(() => {
    if (!chosen?.price || !chosen?.commission_rate) return null;
    return Math.round((chosen.price * chosen.commission_rate * qtyNum) / 100);
  }, [chosen, qtyNum]);

  // Selama belum diketik manual, kolom komisi mengikuti perkiraan
  const commissionValue = commissionTouched
    ? commission
    : estimate !== null
    ? String(estimate)
    : "";

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    if (!chosen) {
      setErrorMsg("Pilih produk terlebih dahulu.");
      return;
    }

    const commNum = Math.max(0, Number(commissionValue) || 0);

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
    setCommissionTouched(false);
    setNotes("");
    setFeedback("Catatan penjualan & komisi berhasil disimpan.");
    await loadData();
  }

  async function handleDelete(item: SaleLogItem) {
    const ok = window.confirm(
      `Hapus catatan "${item.product_name}" (${item.quantity} unit)? Tindakan ini tidak bisa dibatalkan.`
    );
    if (!ok) return;

    setDeletingId(item.id);
    setErrorMsg(null);
    setFeedback(null);
    const { error } = await supabase
      .from("sales_logs")
      .delete()
      .eq("id", item.id);
    setDeletingId(null);

    if (error) {
      setErrorMsg(`Gagal menghapus catatan: ${error.message}`);
      return;
    }
    setFeedback("Catatan penjualan dihapus.");
    await loadData();
  }

  const totalTransactions = allSalesSummary.length;
  const totalQty = allSalesSummary.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );
  const totalCommission = allSalesSummary.reduce(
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
              <p className={labelClass}>Total Transaksi Tercatat</p>
              <p className="text-3xl font-bold text-white mt-1">
                {totalTransactions.toLocaleString("id-ID")}
              </p>
            </div>
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5">
              <p className={labelClass}>Total Unit Terjual</p>
              <p className="text-3xl font-bold text-amber-400 mt-1">
                {totalQty.toLocaleString("id-ID")}
              </p>
            </div>
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5">
              <p className={labelClass}>Total Komisi Tercatat</p>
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
                <label className={labelClass}>Produk Terjual *</label>
                <div className="relative space-y-1.5">
                  <div className="relative">
                    <input
                      type="text"
                      value={productSearchQuery}
                      onFocus={() => setShowProductDropdown(true)}
                      onBlur={() => setTimeout(() => setShowProductDropdown(false), 180)}
                      onChange={(e) => {
                        setProductSearchQuery(e.target.value);
                        setShowProductDropdown(true);
                      }}
                      placeholder="Ketik nama produk untuk mencari..."
                      className={inputClass}
                    />
                    {productSearchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setProductSearchQuery("");
                          setShowProductDropdown(true);
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-amber-400"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {(() => {
                    const activeProd = products.find((p) => String(p.id) === String(selectedProductId));
                    return activeProd ? (
                      <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs">
                        <span className="font-semibold text-amber-400">
                          Terpilih: {activeProd.name}
                        </span>
                      </div>
                    ) : null;
                  })()}

                  {showProductDropdown && (
                    <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 shadow-xl">
                      {(() => {
                        const q = productSearchQuery.trim().toLowerCase();
                        const filtered = q
                          ? products.filter((p) => p.name.toLowerCase().includes(q))
                          : products.slice(0, 6);
                        if (filtered.length === 0) {
                          return (
                            <div className="px-3.5 py-2.5 text-xs text-slate-400">
                              Produk &ldquo;{productSearchQuery}&rdquo; tidak ditemukan.
                            </div>
                          );
                        }
                        return filtered.map((prod) => {
                          const isSelected = String(prod.id) === String(selectedProductId);
                          return (
                            <button
                              key={prod.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setSelectedProductId(String(prod.id));
                                setProductSearchQuery(prod.name);
                                setCommissionTouched(false);
                                setShowProductDropdown(false);
                              }}
                              className={`flex w-full items-center justify-between border-b border-slate-800/70 px-3.5 py-2.5 text-left text-xs transition last:border-b-0 ${
                                isSelected
                                  ? "bg-amber-400/20 font-semibold text-amber-300"
                                  : "text-slate-100 hover:bg-slate-800"
                              }`}
                            >
                              <span className="truncate pr-2">{prod.name}</span>
                            </button>
                          );
                        });
                      })()}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className={labelClass}>Sumber Link</label>
                <div className="flex flex-wrap gap-2 pt-1">
                  {SOURCES.map((s) => {
                    const active = source === s.key;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setSource(s.key)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "border-amber-400 bg-amber-400 text-slate-950 shadow-sm"
                            : "border-slate-700 bg-slate-900/90 text-slate-100 hover:border-amber-400/50"
                        }`}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelClass}>Jumlah Unit</label>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    setCommissionTouched(false);
                  }}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelClass}>
                  Perkiraan / Nilai Komisi (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={commissionValue}
                  onChange={(e) => {
                    setCommission(e.target.value);
                    setCommissionTouched(true);
                  }}
                  placeholder="Contoh: 15000"
                  className={inputClass}
                />
                {estimate !== null ? (
                  <p className="text-xs text-slate-500">
                    Perkiraan otomatis: {chosen?.commission_rate}% × Rp{" "}
                    {Number(chosen?.price).toLocaleString("id-ID")} × {qtyNum}{" "}
                    unit = Rp {estimate.toLocaleString("id-ID")}.
                    {commissionTouched && (
                      <>
                        {" "}
                        <button
                          type="button"
                          onClick={() => setCommissionTouched(false)}
                          className="text-emerald-400 hover:underline"
                        >
                          Pakai perkiraan
                        </button>
                      </>
                    )}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    Produk ini belum punya harga dan komisi %. Isi lewat Edit
                    Produk agar terhitung otomatis, atau ketik manual.
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className={labelClass}>Catatan Singkat (Opsional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Order dari grup WA ibu-ibu / promo gajian"
                className={inputClass}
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
              Riwayat Penjualan Terbaru (50 Terakhir)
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
                    className="bg-slate-900/65 border border-slate-800/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white break-words">
                        {item.product_name}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          ({item.quantity} unit • via{" "}
                          {(item.source || "wa").toUpperCase()})
                        </span>
                      </p>
                      {item.notes && (
                        <p className="text-xs text-slate-400 mt-0.5 break-words">
                          {item.notes}
                        </p>
                      )}
                      {item.created_at && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          {new Date(item.created_at).toLocaleString("id-ID")}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-semibold text-emerald-400">
                        + Rp {Number(item.commission || 0).toLocaleString("id-ID")}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        disabled={deletingId === item.id}
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-rose-300 hover:bg-slate-800 disabled:opacity-50"
                      >
                        {deletingId === item.id ? "..." : "Hapus"}
                      </button>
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


