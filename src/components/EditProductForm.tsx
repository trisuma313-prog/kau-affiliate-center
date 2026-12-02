"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";

interface ProductRecord {
  id: number;
  name: string;
  category: string | null;
  marketplace: string | null;
  price: number | null;
  commission_rate: number | null;
  affiliate_url: string;
  image_url: string | null;
  description: string | null;
  is_active: boolean | null;
}

const fieldClass =
  "w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition focus:border-amber-400/60 focus:outline-none";
const labelClass =
  "block text-xs font-medium uppercase tracking-wider text-slate-400";
const cardClass =
  "space-y-4 rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/70 to-slate-950/80 p-5 shadow-xl shadow-black/20 sm:p-6";

function parseNumberOrNull(raw: string): number | null {
  const cleaned = raw.replace(/[^\d.,]/g, "").replace(",", ".");
  if (!cleaned.trim()) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export default function EditProductForm() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const productId = Number(params?.id);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [marketplace, setMarketplace] = useState("Shopee");
  const [priceInput, setPriceInput] = useState("");
  const [commissionInput, setCommissionInput] = useState("");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    let mounted = true;

    if (!Number.isFinite(productId) || productId <= 0) {
      setErrorMsg("ID produk tidak valid.");
      setLoading(false);
      return;
    }

    supabase
      .from("products")
      .select(
        "id, name, category, marketplace, price, commission_rate, affiliate_url, image_url, description, is_active"
      )
      .eq("id", productId)
      .single()
      .then(({ data, error }) => {
        if (!mounted) return;

        if (error || !data) {
          setErrorMsg(
            error?.message
              ? `Gagal memuat data produk: ${error.message}`
              : "Produk tidak ditemukan."
          );
          setLoading(false);
          return;
        }

        const item = data as ProductRecord;
        setName(item.name || "");
        setCategory(item.category || "");
        setMarketplace(item.marketplace || "Shopee");
        setPriceInput(
          item.price !== null && item.price > 0 ? String(item.price) : ""
        );
        setCommissionInput(
          item.commission_rate !== null && item.commission_rate > 0
            ? String(item.commission_rate)
            : ""
        );
        setAffiliateUrl(item.affiliate_url || "");
        setImageUrl(item.image_url || "");
        setDescription(item.description || "");
        setIsActive(item.is_active ?? true);
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [productId]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const cleanName = name.trim();
    const cleanUrl = affiliateUrl.trim();

    if (!cleanName) {
      setErrorMsg("Nama produk wajib diisi.");
      return;
    }

    if (!cleanUrl) {
      setErrorMsg("Tautan afiliasi produk wajib diisi.");
      return;
    }

    setSaving(true);

    const payload = {
      name: cleanName,
      category: category.trim() || null,
      marketplace: marketplace.trim() || "Shopee",
      price: parseNumberOrNull(priceInput) ?? 0,
      commission_rate: parseNumberOrNull(commissionInput),
      affiliate_url: cleanUrl,
      image_url: imageUrl.trim() || null,
      description: description.trim() || null,
      is_active: isActive,
    };

    const { error } = await supabase
      .from("products")
      .update(payload)
      .eq("id", productId);

    setSaving(false);

    if (error) {
      setErrorMsg(`Gagal menyimpan perubahan: ${error.message}`);
      return;
    }

    setSuccessMsg("✓ Perubahan produk berhasil disimpan ke database.");
    setTimeout(() => {
      router.push("/products");
      router.refresh();
    }, 600);
  }

  async function handleDelete() {
    if (!Number.isFinite(productId) || productId <= 0) return;

    const confirmed = window.confirm(
      `Yakin ingin menghapus produk "${name || `#${productId}`}"? Tindakan ini tidak bisa dibatalkan.`
    );
    if (!confirmed) return;

    setDeleting(true);
    setErrorMsg(null);

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", productId);

    setDeleting(false);

    if (error) {
      setErrorMsg(`Gagal menghapus produk: ${error.message}`);
      return;
    }

    router.push("/products");
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <span className="inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            Manajemen Katalog • ID #{Number.isFinite(productId) ? productId : "-"}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Edit Produk
          </h1>
          <p className="text-sm text-slate-400">
            Perbarui detail produk, harga, tautan afiliasi, dan gambar etalase.
          </p>
        </div>

        <Link
          href="/products"
          className="self-start rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-400/40 hover:bg-slate-800 sm:self-auto"
        >
          ← Kembali ke Daftar Produk
        </Link>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {successMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
          Memuat data produk...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={cardClass}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label className={labelClass} htmlFor="product-name">
                Nama Produk *
              </label>
              <input
                id="product-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Chopper Listrik Mini Serbaguna"
                className={fieldClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="product-category">
                Kategori
              </label>
              <input
                id="product-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Contoh: Perlengkapan Dapur"
                className={fieldClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="product-marketplace">
                Marketplace
              </label>
              <select
                id="product-marketplace"
                value={marketplace}
                onChange={(e) => setMarketplace(e.target.value)}
                className={fieldClass}
              >
                <option value="Shopee">Shopee</option>
                <option value="TikTok Shop">TikTok Shop</option>
                <option value="Tokopedia">Tokopedia</option>
                <option value="Lazada">Lazada</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="product-price">
                Harga (Rp)
              </label>
              <input
                id="product-price"
                type="text"
                inputMode="numeric"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="Contoh: 85000"
                className={fieldClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className={labelClass} htmlFor="product-commission">
                Estimasi Komisi (%)
              </label>
              <input
                id="product-commission"
                type="text"
                inputMode="decimal"
                value={commissionInput}
                onChange={(e) => setCommissionInput(e.target.value)}
                placeholder="Contoh: 10"
                className={fieldClass}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className={labelClass} htmlFor="product-affiliate-url">
                Tautan Afiliasi Tujuan *
              </label>
              <input
                id="product-affiliate-url"
                type="url"
                required
                value={affiliateUrl}
                onChange={(e) => setAffiliateUrl(e.target.value)}
                placeholder="https://s.shopee.co.id/..."
                className={fieldClass}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className={labelClass} htmlFor="product-image-url">
                URL Gambar Produk (Opsional)
              </label>
              <input
                id="product-image-url"
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://... atau data:image/jpeg;base64,..."
                className={fieldClass}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className={labelClass} htmlFor="product-description">
                Deskripsi / Keunggulan Produk
              </label>
              <textarea
                id="product-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tuliskan ringkasan fungsi, ukuran, atau keunggulan produk..."
                className={fieldClass}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-300">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              Tampilkan produk di etalase aktif
            </label>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={deleting || saving}
                onClick={handleDelete}
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
              >
                {deleting ? "Menghapus..." : "Hapus Produk"}
              </button>

              <button
                type="submit"
                disabled={saving || deleting}
                className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2.5 text-xs font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:opacity-95 disabled:opacity-50"
              >
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </div>
        </form>
      )}
    </main>
  );
}