"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../../../src/lib/supabase";
import AuthGuard from "../../../src/components/AuthGuard";
import ControlNav from "../../../src/components/ControlNav";

type Category = { id: number; name: string };

const SOURCES = [
  { key: "wa", label: "WhatsApp" },
  { key: "tiktok", label: "TikTok" },
  { key: "ig", label: "Instagram" },
  { key: "fb", label: "Facebook" },
  { key: "tg", label: "Telegram" },
];

const inputClass =
  "w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70 transition-colors";
const labelClass =
  "block text-xs font-medium uppercase tracking-wider text-slate-400";

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function buildCommissionNote(price: number, rate: number): string {
  const perItem = Math.round((price * rate) / 100);
  return `Komisi ${rate}% (~Rp ${perItem.toLocaleString("id-ID")}/item)`;
}

export default function NewProductPage() {
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [marketplace, setMarketplace] = useState("Shopee");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [sourceLinks, setSourceLinks] = useState<Record<string, string>>({});
  const [imageUrl, setImageUrl] = useState("");
  const [price, setPrice] = useState("");
  const [commissionRate, setCommissionRate] = useState("");
  const [commissionNote, setCommissionNote] = useState("");
  const [demandLevel, setDemandLevel] = useState("high");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("active");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fetchingImage, setFetchingImage] = useState(false);
  const [imageMsg, setImageMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    supabase
      .from("categories")
      .select("id, name")
      .order("sort_order", { ascending: true })
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setCategoriesError(
            "Kategori belum bisa dimuat. Pastikan SQL kategori sudah dijalankan."
          );
          return;
        }
        setCategories((data as Category[]) ?? []);
      });
    return () => {
      mounted = false;
    };
  }, []);

  function setSourceLink(key: string, link: string) {
    setSourceLinks((prev) => {
      const next = { ...prev };
      if (link.trim()) next[key] = link;
      else delete next[key];
      return next;
    });
  }

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 1800);
  }

  async function copyTag(key: string) {
    try {
      await navigator.clipboard.writeText(key);
      flash(`Tag "${key}" tersalin`);
    } catch {
      window.prompt("Salin tag ini:", key);
    }
  }

  async function pasteLink(key: string) {
    try {
      const text = await navigator.clipboard.readText();
      setSourceLink(key, text.trim());
    } catch {
      flash("Izin clipboard ditolak, tempel manual");
    }
  }

  async function autoFillImage() {
    setImageMsg(null);
    if (!affiliateUrl.trim()) {
      setImageMsg("Isi link affiliate dulu.");
      return;
    }
    setFetchingImage(true);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch("/api/product-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session?.access_token ?? ""}`,
        },
        body: JSON.stringify({ url: affiliateUrl.trim() }),
      });
      const json = await res.json();
      if (res.ok && json.image) {
        setImageUrl(json.image);
        setImageMsg("Gambar terisi otomatis.");
      } else {
        setImageMsg(json.error ?? "Gagal mengambil gambar.");
      }
    } catch {
      setImageMsg("Gagal menghubungi server.");
    } finally {
      setFetchingImage(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg("Nama produk wajib diisi.");
      return;
    }

    if (!affiliateUrl.trim()) {
      setErrorMsg("Link produk / affiliate wajib diisi.");
      return;
    }

    if (!isValidHttpUrl(affiliateUrl)) {
      setErrorMsg("Link utama harus diawali https://");
      return;
    }

    const cleanedLinks: Record<string, string> = {};
    for (const [key, value] of Object.entries(sourceLinks)) {
      const v = value.trim();
      if (!v) continue;
      if (!isValidHttpUrl(v)) {
        setErrorMsg(`Link untuk sumber "${key}" tidak valid. Harus diawali https://`);
        return;
      }
      cleanedLinks[key] = v;
    }

    const priceNum = price.trim() ? Number(price) : null;
    const rateNum = commissionRate.trim() ? Number(commissionRate) : null;

    if (priceNum !== null && (!Number.isFinite(priceNum) || priceNum < 0)) {
      setErrorMsg("Harga harus berupa angka positif.");
      return;
    }
    if (
      rateNum !== null &&
      (!Number.isFinite(rateNum) || rateNum < 0 || rateNum > 100)
    ) {
      setErrorMsg("Komisi % harus antara 0 dan 100.");
      return;
    }

    const autoNote =
      priceNum && rateNum ? buildCommissionNote(priceNum, rateNum) : null;

    const selected = categories.find((c) => String(c.id) === categoryId);

    setSaving(true);

    const { error } = await supabase.from("products").insert([
      {
        name: name.trim(),
        // kolom teks lama tetap diisi supaya halaman lain tidak rusak
        category: selected?.name ?? "Umum",
        category_id: selected?.id ?? null,
        marketplace: marketplace.trim() || "Marketplace",
        affiliate_url: affiliateUrl.trim(),
        source_links: cleanedLinks,
        image_url: imageUrl.trim() || null,
        commission_note: commissionNote.trim() || autoNote,
        price: priceNum,
        commission_rate: rateNum,
        demand_level: demandLevel,
        description: description.trim() || null,
        status,
        click_count: 0,
      },
    ]);

    setSaving(false);

    if (error) {
      setErrorMsg(`Gagal menyimpan produk: ${error.message}`);
      return;
    }

    router.push("/products");
    router.refresh();
  }

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#020617] text-slate-100">
        <ControlNav />
        <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="border-b border-slate-800/80 pb-5 space-y-1.5">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
              Riset & Manajemen Katalog
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Tambah Produk Baru
            </h1>
            <p className="text-sm text-slate-400">
              Catat detail produk, gambar referensi, potensi komisi, dan tingkat permintaan.
            </p>
          </div>

          {errorMsg && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl px-4 py-3 text-sm">
              {errorMsg}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg shadow-black/20"
          >
            <div className="space-y-1.5">
              <label className={labelClass}>Nama Produk *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Chopper Mini Elektrik 250ml"
                className={inputClass}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelClass}>Kategori</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Pilih kategori...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {categoriesError && (
                  <p className="text-xs text-amber-400">{categoriesError}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className={labelClass}>Marketplace / Platform</label>
                <select
                  value={marketplace}
                  onChange={(e) => setMarketplace(e.target.value)}
                  className={inputClass}
                >
                  <option value="Shopee">Shopee</option>
                  <option value="TikTok Shop">TikTok Shop</option>
                  <option value="Tokopedia">Tokopedia</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className={labelClass}>Link Tujuan / Affiliate URL *</label>
              <input
                type="url"
                value={affiliateUrl}
                onChange={(e) => setAffiliateUrl(e.target.value)}
                placeholder="https://s.shopee.co.id/..."
                className={inputClass}
              />
              <p className="text-xs text-slate-500">
                Link utama. Dipakai kalau sumber klik tidak punya link khusus di bawah.
              </p>
            </div>

            <details className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
              <summary className="cursor-pointer text-xs font-medium uppercase tracking-wider text-slate-300">
                Link per sumber (opsional)
              </summary>
              <div className="mt-4 space-y-3">
                <p className="text-xs text-slate-400">
                  Buat link di Shopee Affiliate dengan Tag ke 1 diisi sama dengan
                  tag sumber (wa, tiktok, ig, ...), lalu tempel di sini. Kosong = pakai link utama.
                </p>
                {SOURCES.map((s) => (
                  <div key={s.key} className="flex flex-wrap items-center gap-2">
                    <span className="w-20 shrink-0 text-xs text-slate-300">
                      {s.label}
                    </span>
                    <input
                      type="text"
                      value={sourceLinks[s.key] ?? ""}
                      onChange={(e) => setSourceLink(s.key, e.target.value)}
                      placeholder="https://s.shopee.co.id/..."
                      className="min-w-0 flex-1 rounded-lg px-3 py-1.5 bg-slate-950/90 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70"
                    />
                    <button
                      type="button"
                      onClick={() => copyTag(s.key)}
                      className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      Salin tag
                    </button>
                    <button
                      type="button"
                      onClick={() => pasteLink(s.key)}
                      className="rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                    >
                      Tempel
                    </button>
                  </div>
                ))}
                {notice && <p className="text-xs text-emerald-400">{notice}</p>}
              </div>
            </details>

            <div className="space-y-1.5">
              <label className={labelClass}>
                URL / Path Gambar Referensi (Opsional)
              </label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Contoh: /images/blender-mini.jpg atau https://..."
                className={inputClass}
              />
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={autoFillImage}
                  disabled={fetchingImage}
                  className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {fetchingImage ? "Mengambil..." : "Ambil gambar otomatis"}
                </button>
                {imageMsg && (
                  <span className="text-xs text-slate-300">{imageMsg}</span>
                )}
              </div>
              {imageUrl.trim() && (
                <div className="pt-2">
                  <p className="text-xs text-slate-400 mb-1.5">Pratinjau Gambar:</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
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
                <label className={labelClass}>Harga Produk (Rp)</label>
                <input
                  type="number"
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="Contoh: 35000"
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label className={labelClass}>Komisi (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  placeholder="Contoh: 5.5"
                  className={inputClass}
                />
                {price && commissionRate && (
                  <p className="text-xs text-emerald-400">
                    Perkiraan:{" "}
                    {buildCommissionNote(Number(price), Number(commissionRate))}
                  </p>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className={labelClass}>Catatan Potensi Komisi</label>
                <input
                  type="text"
                  value={commissionNote}
                  onChange={(e) => setCommissionNote(e.target.value)}
                  placeholder="Kosongkan agar terisi otomatis dari harga & %"
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelClass}>Potensi Laris / Permintaan</label>
                <select
                  value={demandLevel}
                  onChange={(e) => setDemandLevel(e.target.value)}
                  className={inputClass}
                >
                  <option value="high">Tinggi (Produk Laris / Viral)</option>
                  <option value="medium">Sedang (Kebutuhan Harian Stabil)</option>
                  <option value="low">Riset Awal (Perlu Uji Pasar)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className={labelClass}>Deskripsi / Keunggulan Produk</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ringkasan fungsi, ukuran, atau keunggulan utama produk..."
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className={labelClass}>Status Produk</label>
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
                {saving ? "Menyimpan..." : "Simpan Produk"}
              </button>
            </div>
          </form>
        </main>
      </div>
    </AuthGuard>
  );
}