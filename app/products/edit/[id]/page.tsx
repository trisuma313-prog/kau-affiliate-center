"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../../../../src/lib/supabase";
import AuthGuard from "../../../../src/components/AuthGuard";
import ControlNav from "../../../../src/components/ControlNav";

function EditProductForm() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const productId = params?.id;

  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [marketplace, setMarketplace] = useState("Shopee");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [commissionNote, setCommissionNote] = useState("");
  const [demandLevel, setDemandLevel] = useState("medium");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("active");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!productId) return;

    async function fetchProduct() {
      setLoading(true);
      setErrorMsg(null);

      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("id", productId)
        .single();

      if (error || !data) {
        setErrorMsg("Data produk tidak ditemukan atau gagal dimuat.");
      } else {
        setName(data.name || "");
        setCategory(data.category || "");
        setMarketplace(data.marketplace || "Shopee");
        setAffiliateUrl(data.affiliate_url || "");
        setImageUrl(data.image_url || "");
        setCommissionNote(data.commission_note || "");
        setDemandLevel(data.demand_level || "medium");
        setDescription(data.description || "");
        setStatus(data.status || "active");
      }

      setLoading(false);
    }

    fetchProduct();
  }, [productId]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg("Nama produk wajib diisi.");
      return;
    }

    if (!affiliateUrl.trim()) {
      setErrorMsg("Link tujuan / affiliate URL wajib diisi.");
      return;
    }

    setSaving(true);

    const { error } = await supabase
      .from("products")
      .update({
        name: name.trim(),
        category: category.trim() || "Umum",
        marketplace: marketplace.trim() || "Marketplace",
        affiliate_url: affiliateUrl.trim(),
        image_url: imageUrl.trim() || null,
        commission_note: commissionNote.trim() || null,
        demand_level: demandLevel,
        description: description.trim() || null,
        status,
      })
      .eq("id", productId);

    setSaving(false);

    if (error) {
      setErrorMsg(`Gagal memperbarui produk: ${error.message}`);
      return;
    }

    router.push("/products");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#020617] text-slate-100">
      <ControlNav />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="border-b border-slate-800/80 pb-5 space-y-1.5">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
            Riset & Perbarui Katalog
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Edit Produk
          </h1>
          <p className="text-sm text-slate-400">
            Sesuaikan informasi, gambar referensi, potensi komisi, tingkat permintaan, atau status produk.
          </p>
        </div>

        {errorMsg && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl px-4 py-3 text-sm">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-6 text-sm text-slate-400">
            Memuat detail produk...
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg shadow-black/20"
          >
            <div className="space-y-1.5">
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                Nama Produk *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70 transition-colors"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Kategori
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70 transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Marketplace / Platform
                </label>
                <input
                  type="text"
                  value={marketplace}
                  onChange={(e) => setMarketplace(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                Link Tujuan / Affiliate URL *
              </label>
              <input
                type="url"
                value={affiliateUrl}
                onChange={(e) => setAffiliateUrl(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                URL / Path Gambar Referensi (Opsional)
              </label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Contoh: /images/blender-mini.jpg atau https://..."
                className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70 transition-colors"
              />
              {imageUrl.trim() && (
                <div className="pt-2">
                  <p className="text-xs text-slate-400 mb-1.5">Pratinjau Gambar:</p>
                  <img
                    src={imageUrl.trim()}
                    alt={name || "Pratinjau produk"}
                    className="h-28 w-28 object-cover rounded-xl border border-slate-800 bg-slate-950"
                  />
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Catatan Potensi Komisi
                </label>
                <input
                  type="text"
                  value={commissionNote}
                  onChange={(e) => setCommissionNote(e.target.value)}
                  placeholder="Contoh: Komisi 10% (~Rp 12.000/item)"
                  className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70 transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Potensi Laris / Permintaan
                </label>
                <select
                  value={demandLevel}
                  onChange={(e) => setDemandLevel(e.target.value)}
                  className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70 transition-colors"
                >
                  <option value="high">Tinggi (Produk Laris / Viral)</option>
                  <option value="medium">Sedang (Kebutuhan Harian Stabil)</option>
                  <option value="low">Riset Awal (Perlu Uji Pasar)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                Deskripsi / Keunggulan Produk
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70 transition-colors"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                Status Produk
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full sm:w-56 rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70 transition-colors"
              >
                <option value="active">active (Tampil di Etalase)</option>
                <option value="inactive">inactive (Disembunyikan)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-800/80">
              <Link
                href="/products"
                className="bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-200 transition-colors px-4 py-2.5 rounded-xl text-sm font-medium"
              >
                ← Kembali
              </Link>

              <button
                type="submit"
                disabled={saving}
                className="bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 transition-colors px-5 py-2.5 rounded-xl text-sm font-semibold"
              >
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

export default function EditProductPage() {
  return (
    <AuthGuard>
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#020617] text-slate-300 flex items-center justify-center p-6 text-sm">
            Memuat halaman edit produk...
          </div>
        }
      >
        <EditProductForm />
      </Suspense>
    </AuthGuard>
  );
}