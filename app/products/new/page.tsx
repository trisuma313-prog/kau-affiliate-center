"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../../../src/lib/supabase";
import { uploadProductImage } from "../../../src/lib/uploadProductImage";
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
  const router = useRouter();

  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [name, setName] = useState("");
    const [categoryManuallySet, setCategoryManuallySet] = useState(false);
  const [categoryText, setCategoryText] = useState("");
  const [categoryHint, setCategoryHint] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState("");

  function stringSimilarity(a: string, b: string): number {
    const s1 = a.toLowerCase().trim();
    const s2 = b.toLowerCase().trim();
    if (!s1 || !s2) return 0;
    if (s1 === s2) return 1;
    if (s2.includes(s1) || s1.includes(s2)) return 0.88;

    const len1 = s1.length;
    const len2 = s2.length;
    const dp: number[][] = Array.from({ length: len1 + 1 }, () => Array(len2 + 1).fill(0));
    for (let i = 0; i <= len1; i++) dp[i][0] = i;
    for (let j = 0; j <= len2; j++) dp[0][j] = j;

    for (let i = 1; i <= len1; i++) {
      for (let j = 1; j <= len2; j++) {
        const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
      }
    }
    const maxLen = Math.max(len1, len2);
    return 1 - dp[len1][len2] / maxLen;
  }

  function resolveClosestDbCategory(rawInput: string, list: Category[]): Category | null {
    const clean = rawInput.trim().toLowerCase();
    if (!clean || list.length === 0) return null;

    // 1. Cocok persis (case-insensitive)
    const exact = list.find((c) => c.name.trim().toLowerCase() === clean);
    if (exact) return exact;

    // 2. Cocok sebagian kata atau kemiripan tinggi (koreksi typo seperti "elektrnik" -> "Elektronik")
    let bestCat: Category | null = null;
    let bestScore = 0;

    for (const c of list) {
      const target = c.name.trim().toLowerCase();
      let score = stringSimilarity(clean, target);

      // Cek juga kemiripan per kata (misal "rumah tanga" vs "Rumah Tangga & Dapur")
      const targetWords = target.split(/[\s&/,-]+/).filter(Boolean);
      for (const w of targetWords) {
        const wordScore = stringSimilarity(clean, w);
        if (wordScore > score) score = wordScore;
      }

      if (score > bestScore) {
        bestScore = score;
        bestCat = c;
      }
    }

    return bestScore >= 0.65 ? bestCat : null;
  }

  function detectCategoryFromProductName(productName: string, list: Category[]): Category | null {
    const text = productName.trim().toLowerCase();
    if (!text || list.length === 0) return null;

    const rules: { keywords: string[]; catHints: string[] }[] = [
      {
        keywords: ["jas hujan", "baju", "kaos", "kemeja", "celana", "gamis", "hijab", "jilbab", "sepatu", "sandal", "tas", "dompet", "jam tangan", "topi", "jaket", "hoodie", "kacamata"],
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
        keywords: ["helm", "motor", "mobil", "oli", "spion", "karburator", "ban", "lampu led motor", "kanebo", "pengkilap", "anti embun", "jok", "sarung tangan motor"],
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
      setCategoryHint(`Otomatis terdeteksi: ${detected.name}`);
    }
  }, [name, categories, categoryManuallySet]);

  function handleCategoryBlur() {
    const raw = categoryText.trim();
    if (!raw) {
      setCategoryManuallySet(false);
      const detected = detectCategoryFromProductName(name, categories);
      if (detected) {
        setCategoryText(detected.name);
        setCategoryId(String(detected.id));
        setCategoryHint(`Otomatis terdeteksi: ${detected.name}`);
      } else {
        setCategoryId("");
        setCategoryHint(null);
      }
      return;
    }

    const matched = resolveClosestDbCategory(raw, categories);
    if (matched) {
      if (matched.name.toLowerCase() !== raw.toLowerCase()) {
        setCategoryHint(`Dikoreksi otomatis ke kategori database: "${matched.name}"`);
      } else {
        setCategoryHint(`Cocok dengan kategori database: "${matched.name}"`);
      }
      setCategoryText(matched.name);
      setCategoryId(String(matched.id));
    } else {
      setCategoryId("");
      setCategoryHint(`Kategori baru "${raw}" akan disimpan.`);
    }
  }
  const [marketplace, setMarketplace] = useState("Shopee");
  const [affiliateUrl, setAffiliateUrl] = useState("");
  const [sourceLinks, setSourceLinks] = useState<Record<string, string>>({});
  const [imageUrl, setImageUrl] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [price, setPrice] = useState("");
  const [commissionRate, setCommissionRate] = useState("");
  const [commissionNote, setCommissionNote] = useState("");
  const [demandLevel, setDemandLevel] = useState("high");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("active");
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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
      setImageMsg("Gambar dari clipboard berhasil ditempel & disimpan permanen.");
    } catch (err) {
      setImageMsg(err instanceof Error ? err.message : "Gagal menempel gambar.");
    } finally {
      setUploadingImg(false);
    }
  }

  async function handlePasteFromClipboardButton() {
    try {
      if (navigator.clipboard && "read" in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith("image/"));
          if (imgType) {
            const blob = await item.getType(imgType);
            const file = new File([blob], `clipboard-${Date.now()}.png`, { type: imgType });
            await uploadPastedImageFile(file);
            return;
          }
        }
      }
      if (navigator.clipboard && navigator.clipboard.readText) {
        const txt = (await navigator.clipboard.readText()).trim();
        if (txt.startsWith("http://") || txt.startsWith("https://") || txt.startsWith("data:image/")) {
          setImageUrl(txt);
          setImageMsg("Link gambar dari clipboard berhasil ditempel.");
          return;
        }
      }
      setImageMsg("Clipboard tidak berisi gambar. Salin foto produk dulu atau tekan Ctrl+V.");
    } catch {
      setImageMsg("Klik di area form lalu tekan Ctrl+V untuk menempel gambar.");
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
      setImageMsg("Foto dari perangkat berhasil diunggah permanen.");
    } catch (err) {
      setImageMsg(err instanceof Error ? err.message : "Gagal unggah foto.");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  }

  function fillSuggestedPrompt() {
    const subject = name.trim() || "produk e-commerce";
    const selected = categories.find((c) => String(c.id) === categoryId);
    const cat = selected ? `, kategori ${selected.name}` : "";
    setAiPrompt(
      `Commercial studio product photography of ${subject}${cat}, centered main product, clean aesthetic table surface, bright soft lighting, high resolution e-commerce catalog photo, no text, no watermark`
    );
  }

  function handleGenerateAiImage() {
    const promptText = aiPrompt.trim() || name.trim();
    if (!promptText) {
      setImageMsg("Isi nama produk atau tulis prompt gambar AI dulu.");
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
        const file = new File([blob], `ai-${Date.now()}.jpg`, { type: blob.type || "image/jpeg" });
        return uploadProductImage(file);
      })
      .then((permanentUrl) => {
        setImageUrl(permanentUrl);
        setImageMsg("Gambar AI dibuat & disimpan permanen ke cloud.");
      })
      .catch(() => {
        setImageMsg("Gambar AI dibuat sesuai prompt Anda.");
      })
      .finally(() => setGeneratingAi(false));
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

    const { data: userData } = await supabase.auth.getUser();

    const { error } = await supabase.from("products").insert([
      {
        name: name.trim(),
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
        <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="border-b border-slate-800/80 pb-5 space-y-1.5">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
              Riset & Manajemen Katalog
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Tambah Produk Baru
            </h1>
            <p className="text-sm text-slate-400">
              Catat detail produk, upload foto dari perangkat atau generate AI dengan prompt yang bebas diedit.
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
                <div className="flex items-center justify-between gap-2">
                  <label className={labelClass}>Kategori</label>
                  {categoryManuallySet && (
                    <button
                      type="button"
                      onClick={() => {
                        setCategoryManuallySet(false);
                        const detected = detectCategoryFromProductName(name, categories);
                        setCategoryText(detected ? detected.name : "");
                        setCategoryId(detected ? String(detected.id) : "");
                        setCategoryHint(detected ? `Otomatis terdeteksi: ${detected.name}` : null);
                      }}
                      className="text-[11px] font-medium text-amber-500 hover:underline"
                    >
                      Deteksi Ulang Otomatis
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={categoryText}
                  onChange={(e) => {
                    setCategoryManuallySet(true);
                    setCategoryText(e.target.value);
                  }}
                  onBlur={handleCategoryBlur}
                  placeholder="Otomatis dari nama produk / ketik manual..."
                  className={inputClass}
                />
                {categoryHint && (
                  <p className="text-[11px] text-slate-400">{categoryHint}</p>
                )}
              </div>

                            <div className="space-y-1.5">
                <label className={labelClass}>Marketplace / Platform</label>
                <input
                  type="text"
                  value={marketplace}
                  onChange={(e) => setMarketplace(e.target.value)}
                  placeholder="Shopee / TikTok Shop / Tokopedia..."
                  className={inputClass}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className={labelClass}>Link Affiliate Asli (Shopee / Marketplace) *</label>
              <input
                type="url"
                value={affiliateUrl}
                onChange={(e) => setAffiliateUrl(e.target.value)}
                placeholder="https://s.shopee.co.id/..."
                className={inputClass}
              />
              <p className="text-xs text-slate-400">
                Link asli Shopee disimpan utuh, dan setelah disimpan Anda langsung mendapatkan Link Pantau Otomatis (/go/) lengkap dengan pratinjau gambar untuk WA & Sosmed.
              </p>
            </div>

            <details className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
              <summary className="cursor-pointer text-xs font-medium uppercase tracking-wider text-slate-300">
                Link per sumber (opsional)
              </summary>
              <div className="mt-4 space-y-3">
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

            <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className={labelClass}>Gambar Produk (Perangkat / AI Editable)</label>
                <label className="cursor-pointer rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400">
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

              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="URL gambar tersimpan otomatis saat upload atau tempel link gambar..."
                className={inputClass}
              />

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-400">
                    Prompt Gambar AI (Opsional & Bebas Diedit)
                  </span>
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
                  placeholder="Tulis detail bentuk, warna, bahan, dan latar produk..."
                  className={inputClass}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {imageMsg && (
                    <span className="text-xs text-emerald-400">{imageMsg}</span>
                  )}
                  <button
                    type="button"
                    onClick={handleGenerateAiImage}
                    disabled={generatingAi}
                    className="ml-auto rounded-lg border border-indigo-500/40 bg-indigo-600/20 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-600/40"
                  >
                    {generatingAi ? "Membuat..." : "✨ Generate Gambar Sesuai Prompt"}
                  </button>
                </div>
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
                  placeholder="Kosongkan agar terisi otomatis"
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label className={labelClass}>Potensi Laris / Permintaan</label>
                <select style={{ colorScheme: "dark" }}
                  value={demandLevel}
                  onChange={(e) => setDemandLevel(e.target.value)}
                  className={inputClass}
                >
                  <option className="bg-slate-900 text-slate-100" value="high">Tinggi (Produk Laris / Viral)</option>
                  <option className="bg-slate-900 text-slate-100" value="medium">Sedang (Kebutuhan Harian Stabil)</option>
                  <option className="bg-slate-900 text-slate-100" value="low">Riset Awal (Perlu Uji Pasar)</option>
                </select>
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

            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Status Produk</label>
              <select style={{ colorScheme: "dark" }}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full sm:w-56 rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70 transition-colors"
              >
                <option className="bg-slate-900 text-slate-100" value="active">active (Tampil di Etalase)</option>
                <option className="bg-slate-900 text-slate-100" value="inactive">inactive (Disembunyikan)</option>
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
                disabled={saving || uploadingImg}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-6 py-2.5 rounded-xl text-sm disabled:opacity-50"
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

