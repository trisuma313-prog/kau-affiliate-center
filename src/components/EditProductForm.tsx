"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { authorizedFetch } from "../lib/auth-fetch";
import { uploadProductImage } from "../lib/uploadProductImage";

interface ProductRecord {
  id: number;
  name: string;
  category: string | null;
  marketplace: string | null;
  price: number | null;
  commission_rate: number | null;
  affiliate_url: string;
  source_links?: Record<string, string> | null;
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
  const [uploadingImg, setUploadingImg] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [detectingCategoryAi, setDetectingCategoryAi] = useState(false);
  const [categoryHint, setCategoryHint] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [categoryOptions, setCategoryOptions] = useState<string[]>([
    "Kesehatan & Kecantikan",
    "Elektronik & Gadget",
    "Hobi & Otomotif",
    "Mainan & Edukasi Anak",
    "Fashion Wanita",
    "Fashion Pria",
    "Rumah Tangga & Dapur",
    "Makanan & Minuman",
    "Lainnya",
  ]);

  useEffect(() => {
    supabase
      .from("categories")
      .select("name")
      .order("sort_order", { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          const dbNames = data
            .map((d: { name?: string }) => (d.name || "").trim())
            .filter(Boolean);
          setCategoryOptions((prev) => Array.from(new Set([...dbNames, ...prev])));
        }
      });
  }, []);

  function autoDetectCategoryText(productName: string): string {
    const text = productName.trim().toLowerCase();
    if (!text) return "Lainnya";
    const map: { kw: string[]; target: string }[] = [
      { kw: ["jas hujan", "baju", "kaos", "kemeja", "celana", "gamis", "hijab", "sepatu", "sandal", "tas", "dompet", "jaket", "hoodie"], target: "Fashion" },
      { kw: ["powerbank", "charger", "kabel", "headset", "tws", "speaker", "lampu", "kipas", "hp", "holder", "tripod", "kamera", "smartwatch"], target: "Elektronik" },
      { kw: ["pel", "rak", "sapu", "dapur", "wajan", "panci", "botol", "tumbler", "sprei", "bantal", "selimut", "gorden", "handuk", "toples"], target: "Rumah Tangga" },
      { kw: ["serum", "sunscreen", "facial", "moisturizer", "toner", "lipstik", "parfum", "shampoo", "lotion", "skincare", "sabun"], target: "Kecantikan" },
      { kw: ["helm", "motor", "mobil", "oli", "spion", "karburator", "ban", "anti embun", "pengkilap"], target: "Otomotif" },
      { kw: ["e-book", "ebook", "printable", "buku", "paud", "tk", "anak", "mainan", "edukasi"], target: "Edukasi" },
      { kw: ["kopi", "teh", "madu", "susu", "snack", "keripik", "bumbu", "makanan", "minuman"], target: "Makanan" },
    ];
    for (const item of map) {
      if (item.kw.some((k) => text.includes(k))) {
        const hit = categoryOptions.find((c) => c.toLowerCase().includes(item.target.toLowerCase()));
        if (hit) return hit;
      }
    }
    return categoryOptions.find((c) => c.toLowerCase().includes("umum") || c.toLowerCase().includes("lainnya")) || categoryOptions[0] || "Lainnya";
  }

  async function handleDetectCategoryWithAi() {
    const targetName = name.trim();
    if (targetName.length < 3) {
      setErrorMsg("Isi nama produk minimal 3 karakter sebelum mendeteksi kategori.");
      return;
    }

    setDetectingCategoryAi(true);
    setErrorMsg(null);
    setCategoryHint(null);

    try {
      const res = await authorizedFetch("/api/ai/detect-category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: targetName, description }),
      });
      const data = await res.json();
      if (res.ok && data?.category) {
        const aiCat = String(data.category).trim();
        setCategory(aiCat);
        setCategoryHint(`✨ Terdeteksi otomatis oleh Gemini AI: ${aiCat}`);
      } else {
        const fallback = autoDetectCategoryText(targetName);
        setCategory(fallback);
        setCategoryHint(`Kategori lokal: ${fallback}`);
      }
    } catch {
      const fallback = autoDetectCategoryText(targetName);
      setCategory(fallback);
      setCategoryHint(`Kategori lokal: ${fallback}`);
    } finally {
      setDetectingCategoryAi(false);
    }
  }

  const [category, setCategory] = useState("");
  const [marketplace, setMarketplace] = useState("Shopee");
  const [priceInput, setPriceInput] = useState("");
  const [commissionInput, setCommissionInput] = useState("");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [sourceLinks, setSourceLinks] = useState<Record<string, string>>({});
  const [imageUrl, setImageUrl] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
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
        "id, name, category, marketplace, price, commission_rate, affiliate_url, source_links, image_url, description, is_active"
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
        setSourceLinks(
          item.source_links &&
            typeof item.source_links === "object" &&
            !Array.isArray(item.source_links)
            ? Object.fromEntries(
                Object.entries(item.source_links)
                  .filter(([, v]) => typeof v === "string" && v.trim().length > 0)
                  .map(([k, v]) => [k.trim().toLowerCase(), String(v).trim()])
              )
            : {}
        );
        setImageUrl(item.image_url || "");
        setDescription(item.description || "");
        setIsActive(item.is_active ?? true);
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [productId]);

  async function uploadPastedImageFile(file: File) {
    setErrorMsg(null);
    setSuccessMsg(null);
    setUploadingImg(true);
    try {
      const ext = (file.type.split("/")[1] || "png").replace(/[^a-z0-9]/gi, "");
      const namedFile = new File([file], `paste-${Date.now()}.${ext}`, {
        type: file.type || "image/png",
      });
      const publicUrl = await uploadProductImage(namedFile);
      setImageUrl(publicUrl);
      setSuccessMsg("Gambar dari clipboard berhasil ditempel & disimpan permanen ke katalog.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menempel gambar dari clipboard.");
    } finally {
      setUploadingImg(false);
    }
  }

  useEffect(() => {
    function onEditPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void uploadPastedImageFile(file);
            break;
          }
        }
      }
    }
    window.addEventListener("paste", onEditPaste);
    return () => window.removeEventListener("paste", onEditPaste);
  }, []);

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setUploadingImg(true);

    try {
      const publicUrl = await uploadProductImage(file);
      setImageUrl(publicUrl);
      setSuccessMsg("Foto dari perangkat berhasil diunggah permanen ke katalog.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengunggah gambar.");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  }

  function fillSuggestedPrompt() {
    const subject = name.trim() || "produk e-commerce";
    const cat = category.trim() ? `, kategori ${category.trim()}` : "";
    setAiPrompt(
      `Commercial studio product photography of ${subject}${cat}, centered main product, clean aesthetic table surface, bright soft lighting, high resolution e-commerce catalog photo, no text, no watermark`
    );
  }

  async function handleGenerateAiImage() {
    const promptText = aiPrompt.trim() || name.trim();
    if (!promptText) {
      setErrorMsg("Isi nama produk atau tulis prompt gambar AI terlebih dahulu.");
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setGeneratingAi(true);

    try {
      const encoded = encodeURIComponent(promptText);
      const seed = Math.floor(Math.random() * 999999);
      const generatedUrl = `https://image.pollinations.ai/prompt/${encoded}?width=800&height=800&nologo=true&seed=${seed}`;
      setImageUrl(generatedUrl);
      setSuccessMsg("Gambar AI dibuat sesuai prompt Anda. Klik Simpan Perubahan jika sudah sesuai.");
    } finally {
      setGeneratingAi(false);
    }
  }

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

    const cleanedSourceLinks: Record<string, string> = {};
    for (const [rawKey, rawVal] of Object.entries(sourceLinks)) {
      const key = rawKey.trim().toLowerCase();
      const val = rawVal.trim();
      if (!key || !val) continue;
      if (!/^https?:\/\//i.test(val)) {
        setErrorMsg(`Custom Link kanal ${key.toUpperCase()} harus diawali http:// atau https://.`);
        return;
      }
      cleanedSourceLinks[key] = val;
    }

    setSaving(true);

    const payload = {
      name: cleanName,
      category: category.trim() || null,
      marketplace: marketplace.trim() || "Shopee",
      price: parseNumberOrNull(priceInput) ?? 0,
      commission_rate: parseNumberOrNull(commissionInput),
      affiliate_url: cleanUrl,
      source_links: cleanedSourceLinks,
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

    setSuccessMsg("Perubahan produk berhasil disimpan ke database.");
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

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-400">
        Memuat data produk...
      </main>
    );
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
            Perbarui detail produk, kategori otomatis Gemini AI, tautan afiliasi asli, dan gambar etalase.
          </p>
        </div>

        <Link
          href="/products"
          className="self-start rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-amber-400/40 hover:bg-slate-800 sm:self-auto"
        >
          ← Kembali ke Katalog
        </Link>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-3 text-sm text-emerald-200">
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className={cardClass}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label className={labelClass}>Nama Produk *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={fieldClass}
                required
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className={labelClass}>Kategori (AI &amp; Editable)</label>
                <button
                  type="button"
                  disabled={detectingCategoryAi || name.trim().length < 3}
                  onClick={() => void handleDetectCategoryWithAi()}
                  className="rounded-md border border-indigo-400/40 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-50"
                >
                  {detectingCategoryAi ? "🤖..." : "✨ Deteksi AI"}
                </button>
              </div>
              <input
                type="text"
                list="kau-edit-category-suggestions"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setCategoryHint("Diedit manual");
                }}
                placeholder="Klik ✨ Deteksi AI atau ketik manual..."
                className={fieldClass}
              />
              <datalist id="kau-edit-category-suggestions">
                {categoryOptions.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
              {categoryHint && (
                <p className="text-[11px] text-indigo-300">{categoryHint}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className={labelClass}>Marketplace</label>
              <input
                type="text"
                value={marketplace}
                onChange={(e) => setMarketplace(e.target.value)}
                className={fieldClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className={labelClass}>Harga Produk (Rp)</label>
              <input
                type="text"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className={fieldClass}
              />
            </div>

            <div className="space-y-1.5">
              <label className={labelClass}>Estimasi Komisi (%)</label>
              <input
                type="text"
                value={commissionInput}
                onChange={(e) => setCommissionInput(e.target.value)}
                className={fieldClass}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label className={labelClass}>
                Link Affiliate Asli (Shopee / Marketplace) *
              </label>
              <input
                type="url"
                value={affiliateUrl}
                onChange={(e) => setAffiliateUrl(e.target.value)}
                className={fieldClass}
                placeholder="https://s.shopee.co.id/..."
                required
              />
              <p className="text-xs text-slate-400">
                Link ini disimpan sebagai tujuan asli dan otomatis dibungkus link pintar /go/[id] saat dibagikan agar foto produk &amp; pelacakan klik selalu aktif di WhatsApp.
              </p>
            </div>

            <details className="rounded-2xl border border-slate-800 bg-slate-950/50 p-3.5 sm:col-span-2">
              <summary className="cursor-pointer select-none text-xs font-semibold text-amber-300">
                Custom Link Resmi per Kanal (Opsional · Sub_id Shopee)
              </summary>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                Kosongkan jika memakai link utama di atas. Isi hanya dengan Custom Link resmi ber-Sub_id dari dashboard Shopee Affiliate — aplikasi tidak pernah mengubah URL marketplace.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {[
                  { key: "wa", label: "WhatsApp (src=wa)" },
                  { key: "fb", label: "Facebook (src=fb)" },
                  { key: "tt", label: "TikTok (src=tt)" },
                  { key: "bio", label: "Bio Link (src=bio)" },
                ].map((ch) => (
                  <div key={ch.key} className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate-400">
                      {ch.label}
                    </label>
                    <input
                      type="url"
                      value={sourceLinks[ch.key] || ""}
                      onChange={(e) =>
                        setSourceLinks((prev) => ({
                          ...prev,
                          [ch.key]: e.target.value,
                        }))
                      }
                      className={fieldClass}
                      placeholder="https://s.shopee.co.id/..."
                    />
                  </div>
                ))}
              </div>
            </details>
          </div>
        </section>

        <section className={cardClass}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Gambar Produk (Upload Perangkat atau Generator AI Editable)
              </h2>
              <p className="text-xs text-slate-400">
                Foto dari perangkat tidak akan pernah ditimpa AI. Prompt AI hanya jalan jika Anda mengklik tombol Generate.
              </p>
            </div>

            <label className="cursor-pointer rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400">
              {uploadingImg ? "Mengunggah..." : "📁 Pilih Foto dari Perangkat"}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                disabled={uploadingImg}
                className="hidden"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-[140px_1fr] items-start">
            <div className="h-36 w-36 overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 flex items-center justify-center">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt={name || "Preview"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-xs text-slate-500 text-center px-2">
                  Belum ada gambar
                </span>
              )}
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className={labelClass}>URL Gambar Aktif (Tersimpan)</label>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className={fieldClass}
                  placeholder="Otomatis terisi saat upload foto atau tempel URL gambar..."
                />
              </div>

              <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-slate-950/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <label className={labelClass}>
                    Prompt Gambar Studio AI (Opsional &amp; Bebas Diedit)
                  </label>
                  <button
                    type="button"
                    onClick={fillSuggestedPrompt}
                    className="text-[11px] font-medium text-amber-400 hover:underline"
                  >
                    Isi Saran Prompt dari Nama Produk
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  className={fieldClass}
                  placeholder="Tulis detail bentuk, warna, bahan, dan latar produk..."
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleGenerateAiImage}
                    disabled={generatingAi}
                    className="rounded-xl border border-indigo-500/40 bg-indigo-600/20 px-3.5 py-1.5 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-600/40 disabled:opacity-50"
                  >
                    {generatingAi ? "Membuat Gambar..." : "✨ Generate Gambar Sesuai Prompt"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className={labelClass}>Deskripsi / Keunggulan Produk</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={fieldClass}
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-amber-500"
            />
            Tampilkan produk ini di katalog aktif
          </label>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-900/60"
          >
            {deleting ? "Menghapus..." : "Hapus Produk"}
          </button>

          <button
            type="submit"
            disabled={saving || uploadingImg}
            className="rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </form>
    </main>
  );
}