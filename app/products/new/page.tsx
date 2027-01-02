"use client";
import { MobileSelect } from "@/src/components/MobileSelect";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../../../src/lib/supabase";
import { authorizedFetch } from "../../../src/lib/auth-fetch";
import { uploadProductImage } from "../../../src/lib/uploadProductImage";
import AuthGuard from "../../../src/components/AuthGuard";
import ControlNav from "../../../src/components/ControlNav";

type Category = { id: number; name: string };

interface AiDraftPreview {
  hook: string;
  caption: string;
  visualPrompt: string;
}

const inputClass =
  "w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70 transition-colors";
const labelClass =
  "block text-xs font-semibold uppercase tracking-wider text-slate-400";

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

function buildAutoCompleteDescription(params: {
  name: string;
  category: string;
  marketplace: string;
  price: number | null;
  existingDesc: string;
}): string {
  const cleanExisting = params.existingDesc.trim();
  if (cleanExisting.length >= 45) return cleanExisting;

  const store = params.marketplace.trim() || "Shopee";
  const cat = params.category.trim() || "Kebutuhan Harian";
  const priceLine =
    params.price && params.price > 0
      ? `Estimasi harga mulai Rp ${params.price.toLocaleString("id-ID")} (harga & voucher promo dapat berubah sewaktu-waktu).`
      : `Tersedia promo & voucher diskon terbaru langsung di toko resmi ${store}.`;

  return [
    `${params.name.trim()} — pilihan praktis kategori ${cat} untuk kebutuhan harian.`,
    cleanExisting ? cleanExisting : `Kualitas terkurasi dengan ulasan pembeli positif dan pengiriman aman melalui ${store}.`,
    priceLine,
    `Klik tautan resmi untuk melihat detail spesifikasi lengkap, varian warna/ukuran, serta ulasan pembeli asli.`,
  ]
    .filter(Boolean)
    .join(" ");
}

export default function NewProductPage() {
  const router = useRouter();

  const [isPremiumUser, setIsPremiumUser] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    async function checkFreeProductCooldown() {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) return;
      const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();
      if (adminEmail && (user.email ?? "").toLowerCase() === adminEmail) {
        setIsPremiumUser(true);
        return;
      }
      const { data: access } = await supabase
        .from("user_access")
        .select("is_approved, expires_at, last_free_product_at")
        .eq("user_id", user.id)
        .maybeSingle();

      const validPaid =
        access?.is_approved &&
        (!access.expires_at || new Date(access.expires_at).getTime() > Date.now());

      if (validPaid) {
        setIsPremiumUser(true);
        return;
      }

      if (access?.last_free_product_at) {
        const elapsedSec = Math.floor(
          (Date.now() - new Date(access.last_free_product_at).getTime()) / 1000
        );
        const rem = 30 * 60 - elapsedSec;
        if (rem > 0) {
          setCooldownSeconds(rem);
          timer = setInterval(() => {
            setCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
          }, 1000);
        }
      }
    }
    checkFreeProductCooldown();
    return () => {
      if (timer) clearInterval(timer);
    };
  }, []);

  const [categories, setCategories] = useState<Category[]>([]);
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [extractingLink, setExtractingLink] = useState(false);
  const [extractStatus, setExtractStatus] = useState<string | null>(null);
  const [duplicateProduct, setDuplicateProduct] = useState<{
  id: number;
  name: string;
} | null>(null);

  const [name, setName] = useState("");
  const [categoryManuallySet, setCategoryManuallySet] = useState(false);
  const [categoryText, setCategoryText] = useState("");
  const [categoryHint, setCategoryHint] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [detectingCategoryAi, setDetectingCategoryAi] = useState(false);

  const [marketplace, setMarketplace] = useState("Shopee");
  const [sourceLinks, setSourceLinks] = useState<Record<string, string>>({});
  const [imageUrl, setImageUrl] = useState("");
  const [price, setPrice] = useState("");
  const [commissionRate, setCommissionRate] = useState("");
  const [commissionNote] = useState("");
  const [demandLevel, setDemandLevel] = useState("high");
  const [description, setDescription] = useState("");
  const [status] = useState("active");
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [completingAiSuite, setCompletingAiSuite] = useState(false);
  const [aiDraft, setAiDraft] = useState<AiDraftPreview | null>(null);
  const [copiedAiKey, setCopiedAiKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imageMsg, setImageMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    supabase
      .from("categories")
      .select("id, name")
      .order("sort_order", { ascending: true })
      .then(({ data }) => {
        if (mounted && data) setCategories(data as Category[]);
      });
    return () => {
      mounted = false;
    };
  }, []);

  function detectCategoryFromProductName(productName: string, list: Category[]): Category | null {
    const text = productName.trim().toLowerCase();
    if (!text || list.length === 0) return null;

    const rules: { keywords: string[]; catHints: string[] }[] = [
      {
        keywords: ["jas hujan", "baju", "kaos", "kemeja", "celana", "gamis", "hijab", "kerudung", "jilbab", "sepatu", "sandal", "tas", "dompet", "jam tangan", "topi", "jaket", "hoodie", "kacamata"],
        catHints: ["fashion", "pakaian", "busana", "aksesoris", "tas", "sepatu"],
      },
      {
        keywords: ["chopper", "blender", "mixer", "powerbank", "charger", "kabel", "headset", "earphone", "tws", "speaker", "lampu", "kipas", "hp", "handphone", "holder", "tripod", "mic", "kamera", "smartwatch", "mouse", "keyboard", "elektrik"],
        catHints: ["elektronik", "gadget", "aksesoris hp", "komputer", "teknologi"],
      },
      {
        keywords: ["pel", "rak", "sapu", "dapur", "wajan", "panci", "pisau", "botol", "tumbler", "sprei", "bantal", "selimut", "gorden", "handuk", "detergen", "sabun cuci", "container", "toples", "rice cooker"],
        catHints: ["rumah tangga", "dapur", "home", "living", "perabot"],
      },
      {
        keywords: ["serum", "sunscreen", "facial", "sabun muka", "moisturizer", "toner", "lipstik", "liptint", "bedak", "parfum", "deodoran", "shampoo", "hair", "body lotion", "skincare", "masker wajah"],
        catHints: ["kecantikan", "perawatan", "skincare", "kosmetik", "kesehatan"],
      },
      {
        keywords: ["helm", "motor", "mobil", "oli", "spion", "karburator", "ban", "pompa", "kanebo", "pengkilap", "anti embun", "jok", "sarung tangan motor"],
        catHints: ["otomotif", "kendaraan", "motor", "mobil"],
      },
      {
        keywords: ["e-book", "ebook", "printable", "buku", "paud", "tk", "anak", "mainan", "edukasi", "alat tulis", "pulpen", "pensil", "tas sekolah"],
        catHints: ["edukasi", "buku", "digital", "anak", "ibu & bayi", "hobi"],
      },
      {
        keywords: ["kopi", "teh", "madu", "susu", "snack", "keripik", "bumbu", "sambal", "makanan", "minuman", "kurma", "coklat"],
        catHints: ["makanan", "minuman", "kuliner", "sembako"],
      },
    ];

    for (const rule of rules) {
      if (rule.keywords.some((kw) => text.includes(kw))) {
        const matched = list.find((c) =>
          rule.catHints.some((hint) => c.name.toLowerCase().includes(hint))
        );
        if (matched) return matched;
      }
    }

    const directMatch = list.find((c) => text.includes(c.name.toLowerCase()));
    if (directMatch) return directMatch;

    return list.find((c) => c.name.toLowerCase().includes("umum")) || null;
  }

  // Fallback deteksi cepat lokal saat mengetik
  useEffect(() => {
    if (categoryManuallySet) return;
    if (!name.trim()) {
      setCategoryText("");
      setCategoryId("");
      setCategoryHint(null);
      return;
    }
    const detected = detectCategoryFromProductName(name, categories);
    if (detected) {
      setCategoryText(detected.name);
      setCategoryId(String(detected.id));
      setCategoryHint(`Kategori cepat: ${detected.name}`);
    }
  }, [name, categories, categoryManuallySet]);

  // Deteksi cerdas menggunakan Gemini AI (/api/ai/detect-category)
  async function handleDetectCategoryWithAi(customName?: string, force = false) {
    const targetName = (customName ?? name).trim();
    if (targetName.length < 3) return;
    if (!force && categoryManuallySet) return;

    setDetectingCategoryAi(true);
    try {
      const res = await authorizedFetch("/api/ai/detect-category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: targetName, description }),
      });
      const data = await res.json();
      if (res.ok && data?.category) {
        const aiCat = String(data.category).trim();
        setCategoryText(aiCat);
        setCategoryManuallySet(false);
        // Cocokkan dengan ID kategori DB jika tersedia
        const matched = categories.find(
          (c) =>
            c.name.toLowerCase() === aiCat.toLowerCase() ||
            aiCat.toLowerCase().includes(c.name.toLowerCase())
        );
        setCategoryId(matched ? String(matched.id) : "");
        setCategoryHint(`✨ Terdeteksi otomatis oleh Gemini AI: ${aiCat}`);
      }
    } catch {
      // Tetap gunakan fallback lokal tanpa mengganggu alur
    } finally {
      setDetectingCategoryAi(false);
    }
  }

  async function extractFromAffiliateLink(targetUrl: string) {
    const clean = targetUrl.trim();
    if (!isValidHttpUrl(clean)) return;

    setExtractingLink(true);
    setExtractStatus("🔍 Membaca nama produk, deskripsi & foto dari link...");
    setDuplicateProduct(null);
const { data: existing } = await supabase
  .from("products")
  .select("id, name")
  .eq("affiliate_url", clean)
  .maybeSingle();

if (existing) {
  setDuplicateProduct({ id: existing.id, name: existing.name });
  setExtractStatus(
    `⚠️ Link ini sudah pernah dimasukkan sebagai "${existing.name}".`
  );
}

    try {
      const res = await authorizedFetch("/api/extract-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: clean }),
      });
      const data = await res.json();
      if (data?.ok) {
        const detectedStore = data.marketplace || marketplace || "Shopee";
        if (data.marketplace) setMarketplace(data.marketplace);
        const resolvedName = (data.name || name).trim();
        if (data.name && !name.trim()) {
          setName(data.name);
        }
        if (resolvedName) {
          void handleDetectCategoryWithAi(resolvedName, false);
        }
        if (data.imageUrl && !imageUrl.trim()) {
          setImageUrl(data.imageUrl);
          setImageMsg("Foto utama produk otomatis ditarik dari link!");
        }
        if (data.description && !description.trim()) {
          setDescription(data.description);
        } else if (resolvedName && !description.trim()) {
          setDescription(
            buildAutoCompleteDescription({
              name: resolvedName,
              category: categoryText || "Umum",
              marketplace: detectedStore,
              price: price.trim() ? Number(price) : null,
              existingDesc: "",
            })
          );
        }

        if (data.name || data.imageUrl) {
          setExtractStatus(
            `✅ Berhasil menarik info & deskripsi otomatis${data.name ? `: "${data.name}"` : ""}!`
          );
        } else {
          setExtractStatus(
            "ℹ️ Link pendek dibatasi marketplace—ketik nama produk di bawah, lalu klik '✨ Auto-Lengkapi Deskripsi & Studio AI'."
          );
        }
      } else {
        setExtractStatus(null);
      }
    } catch {
      setExtractStatus(null);
    } finally {
      setExtractingLink(false);
    }
  }

  async function handlePasteMainLink() {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) {
        setAffiliateUrl(text);
        void extractFromAffiliateLink(text);
      }
    } catch {
      setExtractStatus("Tempel link dengan Ctrl+V di kotak Link Affiliate.");
    }
  }

  async function handleAutoCompleteWithStudioAi() {
    if (!name.trim()) {
      setErrorMsg("Isi Nama Produk terlebih dahulu agar Studio AI bisa meracik deskripsi & promosi lengkap.");
      return;
    }
    setErrorMsg(null);
    setCompletingAiSuite(true);

    // Sekalian pastikan kategori terdeteksi oleh Gemini AI jika belum diedit manual
    if (!categoryManuallySet) {
      await handleDetectCategoryWithAi(name.trim(), true);
    }

    const priceNum = price.trim() ? Number(price) : null;
    const catLabel = categoryText.trim() || "Umum";
    const storeLabel = marketplace.trim() || "Shopee";

    const enrichedDesc = buildAutoCompleteDescription({
      name: name.trim(),
      category: catLabel,
      marketplace: storeLabel,
      price: priceNum,
      existingDesc: description,
    });
    setDescription(enrichedDesc);

    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch("/api/ai-copy", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session?.access_token ?? ""}`,
        },
        body: JSON.stringify({
          name: name.trim(),
          category: catLabel,
          marketplace: storeLabel,
          description: enrichedDesc,
          price: priceNum || 0,
          customNote: "",
          trackingLink: affiliateUrl.trim() || "https://kau-affiliate-center.vercel.app",
          disclosure: true,
          angle: "problem-solution",
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.hook && json?.caption) {
        setAiDraft({
          hook: json.hook,
          caption: json.caption,
          visualPrompt: json.visualPrompt || "",
        });
        if (!description.trim() && json.hook) {
          setDescription(`${json.hook} ${enrichedDesc}`);
        }
      } else {
        setAiDraft({
          hook: `Rekomendasi ${catLabel}: ${name.trim()} — praktis & terpercaya di ${storeLabel}.`,
          caption: `✨ *${name.trim()}*\n\n${enrichedDesc}\n\nCek detail & promo terbaru:\n${affiliateUrl.trim() || "Link tersedia setelah disimpan"}`,
          visualPrompt: `Commercial studio product photography of ${name.trim()}, clean background, sharp focus`,
        });
      }
    } catch {
      setAiDraft({
        hook: `Rekomendasi ${catLabel}: ${name.trim()} — pilihan tepat untuk kebutuhan harian.`,
        caption: `✨ *${name.trim()}*\n\n${enrichedDesc}\n\n${affiliateUrl.trim() || ""}`,
        visualPrompt: `Commercial studio product photography of ${name.trim()}, clean background`,
      });
    } finally {
      setCompletingAiSuite(false);
    }
  }

  async function uploadPastedImageFile(file: File) {
    setImageMsg(null);
    setUploadingImg(true);
    try {
      const ext = (file.type.split("/")[1] || "png").replace(/[^a-z0-9]/gi, "");
      const namedFile = new File([file], `paste-${Date.now()}.${ext}`, {
        type: file.type || "image/png",
      });
      const publicUrl = await uploadProductImage(namedFile);
      setImageUrl(publicUrl);
      setImageMsg("Foto dari clipboard berhasil disimpan permanen!");
    } catch (err) {
      setImageMsg(err instanceof Error ? err.message : "Gagal menempel gambar.");
    } finally {
      setUploadingImg(false);
    }
  }

  useEffect(() => {
    function onWindowPaste(e: ClipboardEvent) {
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
    window.addEventListener("paste", onWindowPaste);
    return () => window.removeEventListener("paste", onWindowPaste);
  }, []);

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageMsg(null);
    setUploadingImg(true);
    try {
      const publicUrl = await uploadProductImage(file);
      setImageUrl(publicUrl);
      setImageMsg("Foto dari perangkat berhasil diunggah permanen!");
    } catch (err) {
      setImageMsg(err instanceof Error ? err.message : "Gagal unggah foto.");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  }

  function handleGenerateAiImage() {
    const promptText =
      aiDraft?.visualPrompt?.trim() ||
      (name.trim()
        ? `Commercial studio product photography of ${name.trim()}, centered main product, bright clean lighting, high resolution e-commerce catalog photo, no text`
        : "");
    if (!promptText) {
      setImageMsg("Isi nama produk dulu untuk membuat gambar AI.");
      return;
    }
    setGeneratingAi(true);
    const encoded = encodeURIComponent(promptText);
    const seed = Math.floor(Math.random() * 999999);
    const aiTempUrl = `https://image.pollinations.ai/prompt/${encoded}?width=800&height=800&nologo=true&seed=${seed}`;
    setImageUrl(aiTempUrl);
    fetch(aiTempUrl)
      .then((res) => res.blob())
      .then((blob) => {
        const file = new File([blob], `ai-${Date.now()}.jpg`, {
          type: blob.type || "image/jpeg",
        });
        return uploadProductImage(file);
      })
      .then((permanentUrl) => {
        setImageUrl(permanentUrl);
        setImageMsg("Gambar AI dibuat & disimpan permanen ke cloud!");
      })
      .catch(() => {
        setImageMsg("Gambar AI dibuat sesuai nama produk.");
      })
      .finally(() => setGeneratingAi(false));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);

    if (!isPremiumUser && cooldownSeconds > 0) {
      const mins = Math.ceil(cooldownSeconds / 60);
      setErrorMsg(
        `Mode Gratis: Tunggu ${mins} menit lagi untuk menambah produk berikutnya, atau aktifkan Paket Sewa / Kode VIP Keluarga.`
      );
      return;
    }

    if (!affiliateUrl.trim() || !isValidHttpUrl(affiliateUrl)) {
      setErrorMsg("Link affiliate utama wajib diisi dan diawali https://");
      return;
    }

    if (!name.trim()) {
      setErrorMsg("Nama produk wajib diisi.");
      return;
    }

    const priceNum = price.trim() ? Number(price) : null;
    const rateNum = commissionRate.trim() ? Number(commissionRate) : null;
    const autoNote =
      priceNum && rateNum ? buildCommissionNote(priceNum, rateNum) : null;

    const selected = categories.find((c) => String(c.id) === categoryId);
    const resolvedCategory = categoryText.trim() || selected?.name || "Umum";
    const resolvedMarketplace = marketplace.trim() || "Shopee";

    const finalDescription = buildAutoCompleteDescription({
      name: name.trim(),
      category: resolvedCategory,
      marketplace: resolvedMarketplace,
      price: priceNum,
      existingDesc: description,
    });

    for (const [rawKey, rawVal] of Object.entries(sourceLinks)) {
      const val = rawVal.trim();
      if (val && !/^https?:\/\//i.test(val)) {
        setErrorMsg(`Custom Link kanal ${rawKey.toUpperCase()} harus diawali http:// atau https://.`);
        return;
      }
    }

    setSaving(true);
    const { data: userData } = await supabase.auth.getUser();

    const { error } = await supabase.from("products").insert([
      {
        name: name.trim(),
        category: resolvedCategory,
        category_id: selected?.id ?? null,
        marketplace: resolvedMarketplace,
        affiliate_url: affiliateUrl.trim(),
        source_links: Object.fromEntries(
          Object.entries(sourceLinks)
            .map(([k, v]) => [k.trim().toLowerCase(), v.trim()])
            .filter(([k, v]) => Boolean(k) && /^https?:\/\//i.test(v))
        ),
        image_url: imageUrl.trim() || null,
        commission_note: commissionNote.trim() || autoNote,
        price: priceNum,
        commission_rate: rateNum,
        demand_level: demandLevel,
        description: finalDescription,
        status,
        click_count: 0,
        user_id: userData.user?.id ?? null,
      },
    ]);

    setSaving(false);

    if (error) {
      setErrorMsg(`Gagal menyimpan produk: ${error.message}`);
      return;
    }

    if (!isPremiumUser && userData.user?.id) {
      await supabase
        .from("user_access")
        .update({ last_free_product_at: new Date().toISOString() })
        .eq("user_id", userData.user.id);
    }

    router.push("/products");
    router.refresh();
  }

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#020617] text-slate-100">
        <ControlNav />
        <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-5">
            <div>
              <span className="inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                ⚡ Tambah Produk + Studio AI Terpadu
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Tambah Produk &amp; Auto-Deskripsi Pembeli
              </h1>
              <p className="text-xs sm:text-sm text-slate-400">
                Satu pintu lengkap: tempel link, auto-deteksi kategori Gemini AI, auto-lengkapi deskripsi jelas untuk pembeli, siapkan foto iklan WA &amp; caption promosi sekaligus.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/ai-studio"
                className="rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3.5 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25"
              >
                ✨ Studio Multi-Produk
              </Link>
              <Link
                href="/products"
                className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-900"
              >
                ← Kembali ke Daftar
              </Link>
            </div>
          </div>

          {!isPremiumUser && cooldownSeconds > 0 && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-2">
              <p className="font-bold">
                ⏳ Jeda Mode Gratis (1x Tambah Produk / 30 Menit)
              </p>
              <p>
                Sisa waktu tunggu:{" "}
                <strong>
                  {Math.floor(cooldownSeconds / 60)} menit {cooldownSeconds % 60} detik
                </strong>
                . Untuk menambah produk tanpa jeda, aktifkan Paket Sewa atau masukkan Kode VIP Keluarga.
              </p>
              <a
                href="/sewa"
                className="inline-block rounded-xl bg-amber-400 px-3.5 py-1.5 font-bold text-slate-950 hover:bg-amber-300"
              >
                👑 Buka Batas (Sewa / Kode VIP) →
              </a>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs sm:text-sm text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
            {/* KOLOM KIRI: FORM TERPADU */}
            <form
              onSubmit={handleSubmit}
              className="space-y-5 rounded-3xl border border-slate-800/80 bg-slate-900/65 p-5 sm:p-6 shadow-xl lg:col-span-8"
            >
              {/* STEP 1: TEMPEL LINK UTAMA */}
              <div className="space-y-2 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    1. Tempel Link Produk / Affiliate *
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handlePasteMainLink()}
                      className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
                    >
                      📋 Tempel Link
                    </button>
                    <button
                      type="button"
                      disabled={extractingLink || !affiliateUrl.trim()}
                      onClick={() => void extractFromAffiliateLink(affiliateUrl)}
                      className="rounded-lg border border-amber-400/40 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-slate-800 disabled:opacity-50"
                    >
                      {extractingLink ? "Membaca..." : "✨ Tarik Info"}
                    </button>
                  </div>
                </div>
                <input
                  type="url"
                  required
                  value={affiliateUrl}
                  onChange={(e) => setAffiliateUrl(e.target.value)}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData("text");
                    if (pasted) {
                      setTimeout(() => void extractFromAffiliateLink(pasted), 50);
                    }
                  }}
                  placeholder="https://s.shopee.co.id/... atau https://shopee.co.id/..."
                  className={inputClass}
                />
                {extractStatus && (
                  <p className="text-xs text-emerald-300">{extractStatus}</p>
                )}
                {duplicateProduct && (
  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
    <span>
      ⚠️ Produk duplikat terdeteksi: <strong>{duplicateProduct.name}</strong>
    </span>
    <Link
      href={`/products/edit/${duplicateProduct.id}`}
      className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
    >
      Edit Produk Itu →
    </Link>
  </div>
)}
              </div>

              {/* STEP 2: IDENTITAS PRODUK */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className={labelClass}>2. Nama Produk *</label>
                    <button
                      type="button"
                      disabled={completingAiSuite || !name.trim()}
                      onClick={() => void handleAutoCompleteWithStudioAi()}
                      className="rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 px-3 py-1 text-[11px] font-bold text-white shadow hover:opacity-95 disabled:opacity-50"
                    >
                      {completingAiSuite
                        ? "⏳ Melengkapi Deskripsi & AI..."
                        : "✨ Auto-Lengkapi Deskripsi & Studio AI"}
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={() => {
                      if (name.trim().length >= 3 && !categoryManuallySet) {
                        void handleDetectCategoryWithAi(name.trim(), false);
                      }
                    }}
                    placeholder="Terisi otomatis dari link atau ketik nama produk..."
                    className={inputClass}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className={labelClass}>Marketplace</label>
                    <input
                      type="text"
                      value={marketplace}
                      onChange={(e) => setMarketplace(e.target.value)}
                      placeholder="Shopee / TikTok Shop / Tokopedia"
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className={labelClass}>Kategori (AI &amp; Editable)</label>
                      <button
                        type="button"
                        disabled={detectingCategoryAi || name.trim().length < 3}
                        onClick={() => void handleDetectCategoryWithAi(name.trim(), true)}
                        className="rounded-md border border-indigo-400/40 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-50"
                      >
                        {detectingCategoryAi ? "🤖..." : "✨ Deteksi AI"}
                      </button>
                    </div>
                    <input
                      type="text"
                      list="kau-category-suggestions"
                      value={categoryText}
                      onChange={(e) => {
                        setCategoryManuallySet(true);
                        setCategoryText(e.target.value);
                        setCategoryHint("Diedit manual");
                      }}
                      placeholder="Otomatis dari Gemini AI atau ketik manual..."
                      className={inputClass}
                    />
                    <datalist id="kau-category-suggestions">
                      <option value="Kesehatan & Kecantikan" />
                      <option value="Elektronik & Gadget" />
                      <option value="Hobi & Otomotif" />
                      <option value="Mainan & Edukasi Anak" />
                      <option value="Fashion Wanita" />
                      <option value="Fashion Pria" />
                      <option value="Rumah Tangga & Dapur" />
                      <option value="Makanan & Minuman" />
                      <option value="Lainnya" />
                    </datalist>
                    {categoryHint && (
                      <p className="text-[11px] text-indigo-300">{categoryHint}</p>
                    )}
                  </div>
                </div>
              </div>

              <details className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                <summary className="cursor-pointer select-none text-xs font-semibold text-amber-300">
                  Custom Link Resmi per Kanal (Opsional · Sub_id Shopee)
                </summary>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                  Kosongkan jika memakai link utama. Isi hanya dengan Custom Link resmi ber-Sub_id dari dashboard Shopee Affiliate agar komisi per kanal tercatat rapi tanpa mengubah URL Shopee.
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
                        placeholder="https://s.shopee.co.id/..."
                        className={inputClass}
                      />
                    </div>
                  ))}
                </div>
              </details>

              {/* STEP 3: GAMBAR IKLAN WHATSAPP */}
              <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className={labelClass}>
                    3. Foto Iklan Produk (Tampil Saat Link Disebar di WA)
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="cursor-pointer rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-300">
                      {uploadingImg ? "Mengunggah..." : "📁 Unggah Foto"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        disabled={uploadingImg}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={generatingAi}
                      onClick={handleGenerateAiImage}
                      className="rounded-lg border border-indigo-500/40 bg-indigo-500/20 px-3 py-1.5 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/30"
                    >
                      {generatingAi ? "Membuat..." : "✨ Foto AI"}
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Terisi otomatis dari link, unggah foto, atau tekan Ctrl+V screenshot foto..."
                  className={inputClass}
                />
                {imageMsg && (
                  <p className="text-xs text-emerald-400">{imageMsg}</p>
                )}
              </div>

              {/* STEP 4: DESKRIPSI LENGKAP UNTUK PEMBELI & KOMISI */}
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className={labelClass}>
                      4. Deskripsi Produk Jelas untuk Pembeli (Auto-Terisi Saat Simpan)
                    </label>
                    <span className="text-[11px] text-emerald-400">
                      ✓ Otomatis lengkap jika dikosongkan
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Kosongkan untuk diisi otomatis saat simpan, atau klik '✨ Auto-Lengkapi Deskripsi & Studio AI' di atas..."
                    className={inputClass}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label className={labelClass}>Harga (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="35000"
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
                      placeholder="8.5"
                      className={inputClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className={labelClass}>Potensi Laris</label>
                    <MobileSelect
                      value={demandLevel}
                      onChange={setDemandLevel}
                      placeholder="Pilih Tingkat Laris"
                      options={[
                        { value: "high", label: "Laris Tinggi" },
                        { value: "medium", label: "Sedang" },
                        { value: "low", label: "Riset Awal" },
                      ]}
                    />
                  </div>
                </div>
              </div>

              {aiDraft && (
                <div className="space-y-2.5 rounded-2xl border border-indigo-500/35 bg-indigo-950/25 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-indigo-300">
                      ✨ Draft Copywriting Studio AI Siap Pakai
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(aiDraft.caption);
                        setCopiedAiKey("caption");
                        setTimeout(() => setCopiedAiKey(null), 1800);
                      }}
                      className="rounded-lg bg-indigo-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-400"
                    >
                      {copiedAiKey === "caption" ? "✓ Tersalin" : "Salin Caption"}
                    </button>
                  </div>
                  <p className="text-xs font-semibold text-amber-300">
                    Hook: {aiDraft.hook}
                  </p>
                  <pre className="whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950/80 p-3 font-sans text-xs text-slate-200">
                    {aiDraft.caption}
                  </pre>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
                <button
                  type="submit"
                  disabled={saving || uploadingImg || (!isPremiumUser && cooldownSeconds > 0)}
                  className="w-full sm:w-auto rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50"
                >
                  {saving
                    ? "Menyimpan & Melengkapi Deskripsi..."
                    : "✅ Simpan Produk Lengkap & Aktifkan Link"}
                </button>
              </div>
            </form>

            {/* KOLOM KANAN: PRATINJAU KARTU IKLAN WHATSAPP REAL-TIME */}
            <aside className="space-y-4 lg:col-span-4">
              <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
                <span className="inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300">
                  📱 Pratinjau Iklan WhatsApp &amp; Etalase
                </span>
                <p className="text-xs text-slate-400">
                  Begini tampilan kartu produk Anda saat link pantau ditempel di WhatsApp:
                </p>

                <div className="overflow-hidden rounded-2xl border border-slate-700 bg-[#0b141a] shadow-lg">
                  <div className="aspect-square w-full bg-slate-950 flex items-center justify-center overflow-hidden">
                    {imageUrl.trim() ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imageUrl.trim()}
                        alt={name || "Preview"}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="text-center p-4 space-y-1">
                        <span className="text-4xl">🖼️</span>
                        <p className="text-[11px] text-slate-400">
                          Unggah / tempel foto agar iklan WA tampil menarik
                        </p>
                      </div>
                    )}
                  </div>
                  <div className="p-3.5 space-y-1 bg-[#1f2c34]">
                    <p className="text-xs font-bold text-white line-clamp-2">
                      {name.trim() || "Nama Produk Anda"} ({marketplace || "Shopee"})
                    </p>
                    <p className="text-[11px] text-slate-300 line-clamp-3">
                      {description.trim() ||
                        (name.trim()
                          ? buildAutoCompleteDescription({
                              name: name.trim(),
                              category: categoryText || "Umum",
                              marketplace: marketplace || "Shopee",
                              price: price.trim() ? Number(price) : null,
                              existingDesc: "",
                            })
                          : `Cek detail, ulasan pembeli, dan harga promo produk pilihan di ${marketplace || "Shopee"}.`)}
                    </p>
                    <p className="text-[10px] text-slate-400 pt-0.5">
                      kau-affiliate-center.vercel.app
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </main>
      </div>
    </AuthGuard>
  );
}