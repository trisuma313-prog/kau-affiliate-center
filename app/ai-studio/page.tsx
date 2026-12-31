"use client";
import { MobileSelect } from "@/src/components/MobileSelect";

import { useEffect, useMemo, useRef, useState } from "react";
import ControlNav from "../../src/components/ControlNav";
import AuthGuard from "../../src/components/AuthGuard";
import { supabase } from "../../src/lib/supabase";
import { authorizedFetch } from "../../src/lib/auth-fetch";
import { uploadProductImage } from "../../src/lib/uploadProductImage";
import {
  useShareTracker,
  type ShareChannel,
  type ShareFilterMode,
} from "@/src/lib/share-tracker";
import {
  ShareStatusBadge,
  UnsharedNoticeBanner,
} from "@/src/components/UnsharedNoticeBanner";
import WaStatusQueueModal from "@/src/components/WaStatusQueueModal";
import {
  buildSingleProductWaStatus,
  WA_STATUS_HARD_LIMIT,
} from "@/src/lib/wa-status";

type PromoAngle =
  | "problem-solution"
  | "promo-urgency"
  | "honest-review"
  | "short-video";

type StudioWorkMode = "studio" | "multi";
type EditorMode = "edit" | "create";

type SingleShareAction =
  | "wa-status"
  | "wa-chat"
  | "fb-post"
  | "fb-sharer"
  | "ig"
  | "tiktok"
  | "tg"
  | "native";

type MultiShareAction =
  | "multi-wa"
  | "multi-fb"
  | "multi-ig"
  | "multi-tiktok"
  | "multi-tg"
  | "multi-native"
  | "multi-links";

interface StudioProduct {
  id: number;
  name: string;
  category: string | null;
  marketplace: string | null;
  description: string | null;
  image_url: string | null;
  price: number | null;
  affiliate_url: string | null;
  ai_hook: string | null;
  ai_description: string | null;
  ai_caption: string | null;
  ai_updated_at: string | null;
}

interface AiCopyResult {
  productKey: string;
  angle: PromoAngle;
  channel: string;
  hook: string;
  caption: string;
  visualPrompt: string;
}

const CHANNELS = [
  { key: "wa", label: "WhatsApp" },
  { key: "tiktok", label: "TikTok" },
  { key: "ig", label: "Instagram" },
  { key: "fb", label: "Facebook" },
  { key: "tg", label: "Telegram" },
  { key: "video", label: "Shopee Video" },
];

const SINGLE_SHARE_OPTIONS: { value: SingleShareAction; label: string }[] = [
  { value: "wa-status", label: "🟢 Status WA Polos" },
  { value: "wa-chat", label: "💬 Chat WA →" },
  { value: "fb-post", label: "📘 Post Facebook" },
  { value: "fb-sharer", label: "🔗 Share Kartu FB →" },
  { value: "ig", label: "📸 Instagram" },
  { value: "tiktok", label: "🎵 TikTok" },
  { value: "tg", label: "✈️ Telegram →" },
  { value: "native", label: "📱 Share HP" },
];

const MULTI_SHARE_OPTIONS: { value: MultiShareAction; label: string }[] = [
  { value: "multi-wa", label: "🟢 Sebar ke WhatsApp" },
  { value: "multi-fb", label: "📘 Sebar ke Facebook" },
  { value: "multi-ig", label: "📸 Sebar ke Instagram" },
  { value: "multi-tiktok", label: "🎵 Sebar ke TikTok" },
  { value: "multi-tg", label: "✈️ Sebar ke Telegram →" },
  { value: "multi-native", label: "📱 Share HP / Aplikasi" },
  { value: "multi-links", label: "🔗 Salin Daftar Link Saja" },
];

const MAX_REASONABLE_PRICE = 1_000_000_000;
const PUBLIC_ORIGIN = "https://kau-affiliate-center.vercel.app";

const fieldClass =
  "w-full rounded-xl border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition focus:border-amber-400/60 focus:outline-none";
const labelClass =
  "block text-[11px] font-semibold uppercase tracking-wider text-slate-400";
const cardClass =
  "space-y-4 rounded-3xl border border-slate-800/80 bg-slate-900/70 p-5 sm:p-6 shadow-xl shadow-black/20";
const copyBtn =
  "rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-amber-400/40 hover:bg-slate-900";

function resolveShareOrigin(raw?: string | null): string {
  const candidate = (raw || process.env.NEXT_PUBLIC_SITE_URL || "").trim();
  if (candidate && !/localhost|127\.0\.0\.1/i.test(candidate)) {
    return candidate.replace(/\/+$/, "");
  }
  if (
    typeof window !== "undefined" &&
    window.location.origin &&
    !/localhost|127\.0\.0\.1/i.test(window.location.origin)
  ) {
    return window.location.origin.replace(/\/+$/, "");
  }
  return PUBLIC_ORIGIN;
}

function cleanPlainUrl(raw: string): string {
  const trimmed = raw.trim();
  const mdPair = trimmed.match(/^\[[^\]]*\]\((https?:\/\/[^\s)]+)\)(.*)$/i);
  if (mdPair) return `${mdPair[1]}${mdPair[2]}`.replace(/\s+/g, "").trim();
  const parenMatch = trimmed.match(/\((https?:\/\/[^\s)]+)\)/i);
  if (parenMatch) return parenMatch[1].replace(/\s+/g, "").trim();
  return trimmed.replace(/^\[|\]$/g, "").replace(/\s+/g, "").trim();
}

function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return 0;
  const value = Number(digits);
  if (!Number.isSafeInteger(value) || value < 0 || value > MAX_REASONABLE_PRICE) {
    return 0;
  }
  return value;
}

function formatRupiahDigits(value: number): string {
  if (!value || value <= 0) return "";
  return value.toLocaleString("id-ID");
}

function slugifySegment(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function buildCatalogSlugUrl(params: {
  origin: string;
  productId: number;
  name: string;
  marketplace: string;
  source: string;
}): string {
  const base = resolveShareOrigin(params.origin);
  const nameSlug = slugifySegment(params.name) || "produk";
  const storeSlug = slugifySegment(params.marketplace || "shopee");
  const fullSlug =
    storeSlug && !nameSlug.endsWith(storeSlug)
      ? `${nameSlug}-${storeSlug}`
      : nameSlug;
  return `${base}/go/${params.productId}-${fullSlug}?src=${params.source}`;
}

function buildAutoBuyerDescription(params: {
  name: string;
  category: string;
  marketplace: string;
  price: number;
  existingDesc: string;
}): string {
  const clean = params.existingDesc.trim();
  if (clean.length >= 45) return clean;
  const pName = params.name.trim() || "Produk Pilihan";
  const pCat = params.category.trim() || "Kebutuhan Harian";
  const pStore = params.marketplace.trim() || "Shopee";
  const priceLine =
    params.price > 0
      ? `Estimasi harga mulai Rp ${params.price.toLocaleString("id-ID")} (harga & voucher promo dapat berubah sewaktu-waktu).`
      : `Tersedia promo & voucher diskon terbaru langsung di toko resmi ${pStore}.`;

  return [
    `${pName} — pilihan praktis kategori ${pCat} untuk kebutuhan harian.`,
    clean || `Kualitas terkurasi dengan ulasan pembeli positif dan pengiriman aman melalui ${pStore}.`,
    priceLine,
    `Klik tautan resmi untuk melihat detail spesifikasi lengkap, varian, serta ulasan pembeli asli.`,
  ].join(" ");
}

function stripDecorators(text: string): string {
  return text
    .replace(/[*_`~#]+/g, "")
    .replace(/[^\p{L}\p{N}\p{P}\p{Z}\n]/gu, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function compressImageToDataUrl(file: File, maxSize = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.min(1, maxSize / Math.max(img.width, img.height));
        const width = Math.round(img.width * ratio);
        const height = Math.round(img.height * ratio);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas tidak tersedia"));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => reject(new Error("Gagal membaca file gambar"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Gagal memuat file"));
    reader.readAsDataURL(file);
  });
}

function composeCopy(params: {
  name: string;
  category: string;
  marketplace: string;
  description: string;
  angle: PromoAngle;
  link: string;
  customNote: string;
  disclosure: boolean;
  price: number;
}) {
  const cleanLink = cleanPlainUrl(params.link);
  const name = params.name.trim() || "Produk Pilihan";
  const category = (params.category || "kebutuhan harian").trim();
  const catLower = category.toLowerCase();
  const store = (params.marketplace || "Shopee").trim();
  const desc =
    params.description.trim() ||
    `Pilihan praktis di kategori ${category} untuk dipakai sehari-hari.`;
  const extra = params.customNote.trim();
  const priceLine =
    params.price > 0
      ? `💰 Kisaran harga: Rp ${params.price.toLocaleString("id-ID")}`
      : null;
  const note = params.disclosure ? "_(Tautan afiliasi)_" : null;

  let hook = "";
  let caption = "";

  if (params.angle === "promo-urgency") {
    hook = `Lagi cari ${catLower}? Cek ${name} di ${store}, lihat harga dan promo terbarunya.`;
    caption = [
      `🔥 *Rekomendasi Hari Ini: ${name}*`,
      ``,
      desc,
      priceLine,
      extra || null,
      ``,
      "Harga dan promo bisa berubah sewaktu-waktu.",
      "Ada voucher promo di akunmu, segera klik dan dapatkan promonya!",
      `Link resmi ${store}:`,
      cleanLink,
      note,
    ]
      .filter((l) => l !== null)
      .join("\n");
  } else if (params.angle === "honest-review") {
    hook = `Cari ${catLower} yang praktis? ${name} bisa jadi pertimbangan.`;
    caption = [
      `✨ *Catatan Singkat: ${name}*`,
      ``,
      `Yang menarik dari produk ini: ${desc}`,
      priceLine,
      extra ? `Poin penting: ${extra}` : null,
      ``,
      `Cek detail & ulasan pembeli di ${store}:`,
      cleanLink,
      note,
    ]
      .filter((l) => l !== null)
      .join("\n");
  } else if (params.angle === "short-video") {
    hook = `Stop scroll dulu! Yang sering ribet soal ${catLower}, wajib lihat ${name} ini sampai habis.`;
    caption = [
      `🎬 *${name}*`,
      ``,
      `Kenapa banyak yang cari? ${desc}`,
      priceLine,
      extra ? `Catatan: ${extra}` : null,
      ``,
      "Ada voucher promo di akunmu, segera klik dan dapatkan promonya!",
      `Link resmi ${store}:`,
      cleanLink,
      note,
    ]
      .filter((l) => l !== null)
      .join("\n");
  } else {
    hook = `Urusan ${catLower} bikin repot? ${name} bisa jadi solusi ringkas untuk sehari-hari.`;
    caption = [
      `💡 *Solusi Praktis: ${name}*`,
      ``,
      desc,
      priceLine,
      extra || null,
      ``,
      "Ada voucher promo di akunmu, segera klik dan dapatkan promonya!",
      `Link resmi ${store}:`,
      cleanLink,
      note,
    ]
      .filter((l) => l !== null)
      .join("\n");
  }

  return { hook, caption };
}

function composeMultiProductCopy(params: {
  items: StudioProduct[];
  headline: string;
  origin: string;
  source: string;
  disclosure: boolean;
}) {
  const base = resolveShareOrigin(params.origin);
  const title = stripDecorators(
    params.headline.trim() ||
      `Rekomendasi ${params.items.length} Produk Pilihan Hari Ini`
  );

  const blocks = params.items.map((item, idx) => {
    const store = (item.marketplace || "Shopee").trim();
    const url = item.id
      ? buildCatalogSlugUrl({
          origin: base,
          productId: item.id,
          name: item.name,
          marketplace: store,
          source: params.source,
        })
      : cleanPlainUrl(item.affiliate_url || "");
    const pricePart =
      item.price && item.price > 0
        ? ` — Rp ${item.price.toLocaleString("id-ID")}`
        : "";
    return `${idx + 1}. ${stripDecorators(item.name)}${pricePart}\nLink ${store}: ${url}`;
  });

  const footer = params.disclosure
    ? "Tautan afiliasi • Harga & promo dapat berubah sewaktu-waktu."
    : null;

  return [title, "", ...blocks, footer ? "" : null, footer]
    .filter((line): line is string => line !== null)
    .join("\n");
}

export default function AiStudioPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const categoryManualRef = useRef(false);
  const lastDetectedNameRef = useRef("");

  const [workMode, setWorkMode] = useState<StudioWorkMode>("studio");
  const [editorMode, setEditorMode] = useState<EditorMode>("edit");

  const [products, setProducts] = useState<StudioProduct[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [productDropdownOpen, setProductDropdownOpen] = useState(false);

  // Unified Product Form State
  const [formName, setFormName] = useState("");
  const [formAffiliateUrl, setFormAffiliateUrl] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formMarketplace, setFormMarketplace] = useState("Shopee");
  const [formCategory, setFormCategory] = useState("Umum");
  const [formDescription, setFormDescription] = useState("");
  const [formImageUrl, setFormImageUrl] = useState("");

  const [extractingLink, setExtractingLink] = useState(false);
  const [detectingCategory, setDetectingCategory] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [studioNotice, setStudioNotice] = useState<string | null>(null);
  const [studioError, setStudioError] = useState<string | null>(null);

  // Multi-select state
  const [multiSelectedIds, setMultiSelectedIds] = useState<number[]>([]);
  const [multiHeadline, setMultiHeadline] = useState("");
  const [multiSearch, setMultiSearch] = useState("");
  const [multiShareAction, setMultiShareAction] =
    useState<MultiShareAction>("multi-wa");
  const [shareScopeKey, setShareScopeKey] = useState<string>("default");
  const [multiShareFilter, setMultiShareFilter] = useState<ShareFilterMode>("all");
  const [waQueueSession, setWaQueueSession] = useState<{
    sessionId: number;
    items: StudioProduct[];
  } | null>(null);

  const {
    shareMap,
    isHydrated: shareHydrated,
    getRecord: getShareRecord,
    markShared: markProductAsShared,
    markManyShared: markManyProductsAsShared,
    unmarkShared: unmarkProductAsShared,
    resetAll: resetAllShareMarks,
  } = useShareTracker(shareScopeKey);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      const uid = data.user?.id;
      if (active && uid) setShareScopeKey(uid);
    });
    return () => {
      active = false;
    };
  }, []);

  // Promo & Media state
  const [angle, setAngle] = useState<PromoAngle>("problem-solution");
  const [channel, setChannel] = useState("wa");
  const [customNote, setCustomNote] = useState("");
  const [disclosure, setDisclosure] = useState(true);
  const [origin, setOrigin] = useState<string>(PUBLIC_ORIGIN);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [singleShareAction, setSingleShareAction] =
    useState<SingleShareAction>("wa-status");

  // Gemini AI
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiResult, setAiResult] = useState<AiCopyResult | null>(null);

  // Media & Video Shopee
  const [mediaMode, setMediaMode] = useState<"image" | "video">("image");
  const [videoPromptTab, setVideoPromptTab] = useState<"gemini" | "figur" | "polos">("gemini");
  const [videoKeyword, setVideoKeyword] = useState("");
  const [videoRefUrl, setVideoRefUrl] = useState("");
  const [videoRefreshKey, setVideoRefreshKey] = useState(1);
  const [customVisualPrompt, setCustomVisualPrompt] = useState("");
  const [imageSeed, setImageSeed] = useState(303);
  const [imageBroken, setImageBroken] = useState(false);

  async function detectCategoryAuto(productName: string, productDesc = "") {
    const clean = productName.trim();
    if (clean.length < 4) return;
    if (lastDetectedNameRef.current === clean.toLowerCase()) return;

    lastDetectedNameRef.current = clean.toLowerCase();
    setDetectingCategory(true);
    try {
      const res = await authorizedFetch("/api/ai/detect-category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: clean,
          description: productDesc.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      const detected = data?.category || data?.kategori || data?.result;
      if (detected && !categoryManualRef.current) {
        setFormCategory(String(detected).trim());
      }
    } catch {
      // Abaikan error jaringan agar tidak mengganggu input manual
    } finally {
      setDetectingCategory(false);
    }
  }

  useEffect(() => {
    if (editorMode !== "create") return;
    const clean = formName.trim();
    if (clean.length < 4 || categoryManualRef.current) return;

    const timer = setTimeout(() => {
      void detectCategoryAuto(clean, formDescription);
    }, 700);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formName, editorMode]);

  function populateFormFromProduct(p: StudioProduct) {
    categoryManualRef.current = false;
    lastDetectedNameRef.current = p.name.trim().toLowerCase();
    setEditorMode("edit");
    setSelectedId(String(p.id));
    setProductQuery(p.name);
    setFormName(p.name);
    setFormAffiliateUrl(p.affiliate_url || "");
    setFormPrice(p.price && p.price > 0 ? formatRupiahDigits(p.price) : "");
    setFormMarketplace(p.marketplace || "Shopee");
    setFormCategory(p.category || "Umum");
    setFormDescription(p.description || "");
    setFormImageUrl(p.image_url || "");
    setImageBroken(false);
    setCustomVisualPrompt("");
  }

  function startNewProductInline() {
    categoryManualRef.current = false;
    lastDetectedNameRef.current = "";
    setEditorMode("create");
    setSelectedId("");
    setProductQuery("");
    setFormName("");
    setFormAffiliateUrl("");
    setFormPrice("");
    setFormMarketplace("Shopee");
    setFormCategory("Umum");
    setFormDescription("");
    setFormImageUrl("");
    setImageBroken(false);
    setCustomVisualPrompt("");
    setAiResult(null);
    setStudioError(null);
    setStudioNotice("Mode Tambah Produk Baru aktif — isi link & nama produk lalu klik Simpan.");
  }

  useEffect(() => {
    setOrigin(resolveShareOrigin(process.env.NEXT_PUBLIC_SITE_URL));
    let mounted = true;
    supabase
      .from("products")
      .select(
        "id, name, category, marketplace, description, image_url, price, affiliate_url, ai_hook, ai_description, ai_caption, ai_updated_at"
      )
      .order("id", { ascending: false })
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setStudioError(`Gagal memuat produk: ${error.message}`);
        } else if (data && data.length > 0) {
          const list = data as StudioProduct[];
          setProducts(list);
          populateFormFromProduct(list[0]);
          setMultiSelectedIds(
            list.slice(0, Math.min(3, list.length)).map((p) => p.id)
          );
        } else {
          startNewProductInline();
        }
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const shareBase = useMemo(() => resolveShareOrigin(origin), [origin]);
  const numericPrice = useMemo(() => parseRupiahInput(formPrice), [formPrice]);

  const filteredSingleProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const list = !q
      ? products
      : products.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.category || "").toLowerCase().includes(q) ||
            (p.marketplace || "").toLowerCase().includes(q)
        );
    return list.slice(0, 8);
  }, [products, productQuery]);

  const activeLink = useMemo(() => {
    const idNum = Number(selectedId);
    if (Number.isFinite(idNum) && idNum > 0) {
      return buildCatalogSlugUrl({
        origin: shareBase,
        productId: idNum,
        name: formName || "produk",
        marketplace: formMarketplace || "Shopee",
        source: channel,
      });
    }
    return cleanPlainUrl(formAffiliateUrl);
  }, [formAffiliateUrl, selectedId, shareBase, formName, formMarketplace, channel]);

  async function handleExtractLinkInfo(targetUrl: string) {
    const clean = cleanPlainUrl(targetUrl);
    if (!/^https?:\/\//i.test(clean)) return;
    setExtractingLink(true);
    setStudioError(null);
    setStudioNotice("🔍 Membaca info produk & foto dari link...");
    try {
      const res = await authorizedFetch("/api/extract-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: clean }),
      });
      const data = await res.json();
      if (data?.ok) {
        if (data.marketplace) setFormMarketplace(data.marketplace);
        if (data.name && !formName.trim()) {
          setFormName(data.name);
          if (!categoryManualRef.current) {
            void detectCategoryAuto(data.name, data.description || "");
          }
        }
        if (data.imageUrl && !formImageUrl.trim()) {
          setFormImageUrl(data.imageUrl);
          setImageBroken(false);
        }
        if (data.description && !formDescription.trim()) {
          setFormDescription(data.description);
        }
        setStudioNotice(
          data.name || data.imageUrl
            ? `✅ Info produk berhasil ditarik${data.name ? `: "${data.name}"` : ""}!`
            : "ℹ️ Link pendek dibatasi Shopee—silakan ketik nama produk & tempel/unggah foto di bawah."
        );
      } else {
        setStudioNotice(null);
      }
    } catch {
      setStudioNotice(null);
    } finally {
      setExtractingLink(false);
    }
  }

  async function handleSaveUnifiedProduct() {
    setStudioError(null);
    setStudioNotice(null);

    const cleanName = formName.trim();
    const cleanUrl = cleanPlainUrl(formAffiliateUrl);

    if (!cleanName) {
      setStudioError("Nama produk wajib diisi sebelum menyimpan.");
      return;
    }
    if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
      setStudioError("Link affiliate wajib diisi dan diawali https://");
      return;
    }

    const store = formMarketplace.trim() || "Shopee";
    const cat = formCategory.trim() || "Umum";
    const autoDesc = buildAutoBuyerDescription({
      name: cleanName,
      category: cat,
      marketplace: store,
      price: numericPrice,
      existingDesc: formDescription,
    });

    setFormDescription(autoDesc);
    setSavingProduct(true);

    if (editorMode === "create" || !selectedId) {
      const { data: userData } = await supabase.auth.getUser();
      const { data: inserted, error } = await supabase
        .from("products")
        .insert([
          {
            name: cleanName,
            category: cat,
            marketplace: store,
            affiliate_url: cleanUrl,
            image_url: formImageUrl.trim() || null,
            price: numericPrice > 0 ? numericPrice : null,
            demand_level: "high",
            description: autoDesc,
            status: "active",
            click_count: 0,
            user_id: userData.user?.id ?? null,
          },
        ])
        .select(
          "id, name, category, marketplace, description, image_url, price, affiliate_url, ai_hook, ai_description, ai_caption, ai_updated_at"
        )
        .single();

      setSavingProduct(false);
      if (error || !inserted) {
        setStudioError(`Gagal menambah produk: ${error?.message || "Error"}`);
        return;
      }

      const created = inserted as StudioProduct;
      setProducts((prev) => [created, ...prev]);
      populateFormFromProduct(created);
      setStudioNotice(
        `✅ Produk baru "${created.name}" tersimpan lengkap dengan deskripsi & siap disebar!`
      );
    } else {
      const targetId = Number(selectedId);
      const { error } = await supabase
        .from("products")
        .update({
          name: cleanName,
          category: cat,
          marketplace: store,
          affiliate_url: cleanUrl,
          image_url: formImageUrl.trim() || null,
          price: numericPrice > 0 ? numericPrice : null,
          description: autoDesc,
        })
        .eq("id", targetId);

      setSavingProduct(false);
      if (error) {
        setStudioError(`Gagal menyimpan perubahan: ${error.message}`);
        return;
      }

      const existing = products.find((item) => item.id === targetId);
      const updated: StudioProduct = {
        id: targetId,
        name: cleanName,
        category: cat,
        marketplace: store,
        affiliate_url: cleanUrl,
        image_url: formImageUrl.trim() || null,
        price: numericPrice > 0 ? numericPrice : null,
        description: autoDesc,
        ai_hook: existing?.ai_hook ?? null,
        ai_description: existing?.ai_description ?? null,
        ai_caption: existing?.ai_caption ?? null,
        ai_updated_at: existing?.ai_updated_at ?? null,
      };
      setProducts((prev) =>
        prev.map((item) => (item.id === targetId ? updated : item))
      );
      setProductQuery(cleanName);
      setStudioNotice(
        `✅ Perubahan "${cleanName}" & deskripsi produk berhasil diperbarui!`
      );
    }
  }

  async function handleGenerateWithGemini() {
    if (!formName.trim()) {
      setStudioError("Isi Nama Produk dulu agar Gemini AI bisa meracik deskripsi & promosi.");
      return;
    }
    setAiGenerating(true);
    setStudioError(null);

    const autoDesc = buildAutoBuyerDescription({
      name: formName.trim(),
      category: formCategory || "Umum",
      marketplace: formMarketplace || "Shopee",
      price: numericPrice,
      existingDesc: formDescription,
    });
    if (!formDescription.trim()) setFormDescription(autoDesc);

    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch("/api/ai-copy", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session?.access_token ?? ""}`,
        },
        body: JSON.stringify({
          name: formName.trim(),
          category: formCategory || "Umum",
          marketplace: formMarketplace || "Shopee",
          description: autoDesc,
          price: numericPrice,
          customNote,
          trackingLink: activeLink,
          disclosure,
          angle,
        }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.hook || !json?.caption) {
        setStudioError(json?.error || "Gagal meracik teks dengan Gemini AI.");
      } else {
        setAiResult({
          productKey: `${editorMode}-${selectedId}-${formName.trim()}`,
          angle,
          channel,
          hook: json.hook,
          caption: json.caption,
          visualPrompt: json.visualPrompt || "",
        });

        if (editorMode === "edit" && selectedId) {
          const targetId = Number(selectedId);
          const nowIso = new Date().toISOString();
          const { error: saveAiErr } = await supabase
            .from("products")
            .update({
              description: autoDesc,
              ai_hook: json.hook,
              ai_description: autoDesc,
              ai_caption: json.caption,
              ai_updated_at: nowIso,
            })
            .eq("id", targetId);

          if (!saveAiErr) {
            setProducts((prev) =>
              prev.map((item) =>
                item.id === targetId
                  ? {
                      ...item,
                      description: autoDesc,
                      ai_hook: json.hook,
                      ai_description: autoDesc,
                      ai_caption: json.caption,
                      ai_updated_at: nowIso,
                    }
                  : item
              )
            );
            setStudioNotice(
              "✨ Racikan Gemini (Hook, Deskripsi & Caption) otomatis TERSIMPAN ke produk!"
            );
          } else {
            setStudioNotice(
              "✨ Berhasil diracik, tapi gagal auto-save ke Supabase: " +
                saveAiErr.message
            );
          }
        } else {
          setStudioNotice(
            "✨ Berhasil diracik Gemini! Klik 'Simpan Produk Baru' untuk menyimpan ke katalog."
          );
        }
      }
    } catch {
      setStudioError("Koneksi terputus saat menghubungi Gemini AI.");
    } finally {
      setAiGenerating(false);
    }
  }

  const generated = useMemo(() => {
    const activeAi =
      aiResult &&
      aiResult.productKey === `${editorMode}-${selectedId}-${formName.trim()}` &&
      aiResult.angle === angle
        ? aiResult
        : null;

    const fallback = composeCopy({
      name: formName,
      category: formCategory,
      marketplace: formMarketplace,
      description: formDescription,
      angle,
      link: activeLink,
      customNote,
      disclosure,
      price: numericPrice,
    });

    const hook = activeAi?.hook || fallback.hook;
    const caption = activeAi?.caption || fallback.caption;

    const waStatusCopy = [
      stripDecorators(formName || "Produk Pilihan"),
      stripDecorators(hook),
      numericPrice > 0 ? `Harga sekitar Rp ${numericPrice.toLocaleString("id-ID")}` : null,
      customNote.trim() ? stripDecorators(customNote) : null,
      "Ada voucher promo di akunmu, segera klik dan dapatkan promonya!",
      `Link resmi ${stripDecorators(formMarketplace || "Shopee")}: ${activeLink}`,
      disclosure ? "Tautan afiliasi" : null,
    ]
      .filter((line): line is string => Boolean(line))
      .join("\n");

    const aiImageUrl = customVisualPrompt.trim()
      ? `https://image.pollinations.ai/prompt/${encodeURIComponent(
          customVisualPrompt.trim()
        )}?width=800&height=800&seed=${imageSeed}&model=flux&nologo=true`
      : "";

    const activeImageUrl = aiImageUrl || formImageUrl.trim();
    const activeVideoLink =
      videoRefUrl.trim() ||
      `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `${formName || "produk"} review demo`
      )}`;

    const trimSmart = (text: string, maxLen: number) => {
      const clean = text.replace(/\s+/g, " ").trim();
      if (clean.length <= maxLen) return clean;
      const cut = clean.slice(0, maxLen);
      const lastSpace = cut.lastIndexOf(" ");
      return (lastSpace > 20 ? cut.slice(0, lastSpace) : cut).replace(/[,.;:]+$/, "") + "...";
    };

    const pName = formName.trim() || "Produk Pilihan";
    const pCat = (formCategory || "produk harian").trim();
    const pStore = (formMarketplace || "Shopee").trim();
    const pDesc =
      (formDescription || "").trim() ||
      `Solusi praktis di kategori ${pCat} untuk dipakai sehari-hari.`;
    const pPrice =
      numericPrice > 0
        ? `Rp ${numericPrice.toLocaleString("id-ID")}`
        : "cek promo terbaru";
    const hookShort = trimSmart(stripDecorators(hook), 85);
    const descScene = trimSmart(pDesc, 95);
    const descVo = trimSmart(pDesc, 140);

    const videoPrompt = [
      `/video /commercialproduct /cinematiclighting /9x16`,
      `Buat video promosi vertikal (9:16, durasi 15 detik) menggunakan foto produk terlampir tanpa mengubah bentuk, warna, atau label asli produk "${pName}".`,
      ``,
      `[STORYBOARD 4 SCENE]`,
      `• Scene 1 (0–3 dtk) — HOOK: Close-up produk dengan efek zoom-in halus dan cahaya hangat. Teks layar: "${hookShort}".`,
      `• Scene 2 (3–7 dtk) — DETAIL: Kamera pan pelan menyorot tekstur dan keunggulan utama produk. Teks layar: "${pName}".`,
      `• Scene 3 (7–12 dtk) — MANFAAT: Transisi bersih menampilkan suasana pemakaian sehari-hari yang rapi & aesthetic. Teks layar: "${descScene}".`,
      `• Scene 4 (12–15 dtk) — CTA: Produk di tengah frame dengan badge harga "${pPrice}". Teks layar: "Cek promo resmi di ${pStore} — klik link di bio/caption!".`,
      ``,
      `[NASKAH VOICE-OVER (Bahasa Indonesia, ramah & natural)]`,
      `"${stripDecorators(hook)} Kenalin nih, ${pName}. ${descVo} Harganya cuma ${pPrice} di ${pStore}. Cek link-nya sekarang sebelum promonya habis!"`,
    ].join("\n");

    const videoFigurPrompt = [
      `Gunakan foto produk berfigur ini sebagai start frame (9:16) dan animasikan menjadi video iklan 10 detik yang hidup dan sinematik untuk "${pName}".`,
      `Pertahankan wajah, pakaian, dan detail asli produk tetap konsisten.`,
      `Aksi: Detik 0-3 kamera slow zoom-in lembut, figur tersenyum natural dan sedikit menggerakkan produk ke arah kamera.`,
      `Detik 3-7 fokus halus memperlihatkan detail produk (${descScene}).`,
      `Detik 7-10 figur mengangguk yakin dengan ekspresi ramah mengajak checkout. Pencahayaan cerah natural, gerakan realistis tanpa distorsi tangan atau wajah.`,
      ``,
      `[NASKAH VOICE-OVER 10 DETIK]`,
      `"${pName}! Asli ini ${descScene} Harganya cuma ${pPrice}. Langsung klik keranjang kuning di bawah sebelum promonya habis!"`,
    ].join("\n");

    const videoPolosPrompt = [
      `Buat storyboard 3 panel (9:16) untuk iklan produk "${pName}" (${pPrice}) di ${pStore} menggunakan foto produk polos terlampir:`,
      `• Panel 1: Close-up produk dengan pencahayaan studio hangat & teks hook "${hookShort}".`,
      `• Panel 2: Produk dipegang/dipakai dengan suasana rapi & natural, sorot keunggulan: ${descScene}.`,
      `• Panel 3: Produk di tengah frame dengan badge "${pPrice}" & ajakan "Cek keranjang kuning / link di bio!".`,
      `Setelah storyboard jadi, animasikan di Google Flow / Veo / Kling selama 10 detik dengan transisi halus.`,
    ].join("\n");

    return {
      hook,
      caption,
      waStatusCopy,
      videoPrompt,
      videoFigurPrompt,
      videoPolosPrompt,
      activeImageUrl,
      activeVideoLink,
      fullPackage: `[HOOK]\n${hook}\n\n[CAPTION]\n${caption}\n\n[STATUS WA]\n${waStatusCopy}\n\n[PROMPT VIDEO GEMINI]\n${videoPrompt}`,
      isAiPowered: Boolean(activeAi),
    };
  }, [
    aiResult,
    editorMode,
    selectedId,
    formName,
    formCategory,
    formMarketplace,
    formDescription,
    formImageUrl,
    angle,
    activeLink,
    customNote,
    disclosure,
    numericPrice,
    customVisualPrompt,
    imageSeed,
    videoRefUrl,
  ]);

  const resolvedVideoPlayer = useMemo(() => {
    const customUrl = videoRefUrl.trim();
    if (customUrl) {
      const lower = customUrl.toLowerCase();
      if (
        lower.startsWith("blob:") ||
        lower.startsWith("data:video/") ||
        /\.(mp4|webm|mov)(\?|$)/i.test(lower) ||
        lower.includes("/mms/") ||
        lower.includes("susercontent.com") ||
        lower.includes("shopee")
      ) {
        return { kind: "direct-video" as const, src: customUrl };
      }
      const ytMatch = customUrl.match(
        /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/i
      );
      if (ytMatch?.[1]) {
        return {
          kind: "iframe" as const,
          src: `https://www.youtube.com/embed/${ytMatch[1]}`,
        };
      }
    }
    const q = videoKeyword.trim()
      ? `${formName || "produk"} ${videoKeyword.trim()}`
      : `${formName || "produk"} review demo`;
    return {
      kind: "iframe" as const,
      src: `https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(
        q
      )}&v=${videoRefreshKey}`,
    };
  }, [videoRefUrl, videoKeyword, formName, videoRefreshKey]);

  async function applyImageFile(file: File) {
    setUploadingImage(true);
    setStudioError(null);
    try {
      const url = await uploadProductImage(file);
      setFormImageUrl(url);
      setImageBroken(false);
      setStudioNotice("✓ Foto produk berhasil diunggah & siap disimpan!");
    } catch {
      const dataUrl = await compressImageToDataUrl(file, 800);
      setFormImageUrl(dataUrl);
      setImageBroken(false);
    } finally {
      setUploadingImage(false);
    }
  }

  useEffect(() => {
    function onPasteImage(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const f = items[i].getAsFile();
          if (f) {
            e.preventDefault();
            void applyImageFile(f);
            break;
          }
        }
      }
    }
    window.addEventListener("paste", onPasteImage);
    return () => window.removeEventListener("paste", onPasteImage);
  }, []);

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      window.prompt("Salin teks:", value);
    }
  }

  const multiSelectedProducts = useMemo(() => {
    const idSet = new Set(multiSelectedIds);
    return products.filter((p) => idSet.has(p.id));
  }, [products, multiSelectedIds]);

  const filteredMultiProducts = useMemo(() => {
    const q = multiSearch.trim().toLowerCase();
    return products.filter((p) => {
      const matchText =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q);
      if (!matchText) return false;
      if (!shareHydrated || multiShareFilter === "all") return true;
      const isItemShared = Boolean(shareMap[String(p.id)]);
      return multiShareFilter === "shared" ? isItemShared : !isItemShared;
    });
  }, [products, multiSearch, shareHydrated, multiShareFilter, shareMap]);

  const multiGeneratedText = useMemo(() => {
    if (multiSelectedProducts.length === 0) return "";
    return composeMultiProductCopy({
      items: multiSelectedProducts,
      headline: multiHeadline,
      origin: shareBase,
      source: channel,
      disclosure,
    });
  }, [multiSelectedProducts, multiHeadline, shareBase, channel, disclosure]);

  async function executeSingleShare() {
    switch (singleShareAction) {
      case "wa-status": {
        const cleanedRaw = activeLink
          ? generated.waStatusCopy.split(activeLink).join("").trim()
          : generated.waStatusCopy.trim();
        const safeWaStatusText =
          generated.waStatusCopy.length <= WA_STATUS_HARD_LIMIT
            ? generated.waStatusCopy
            : buildSingleProductWaStatus({
                id: selectedId || "1",
                title: formName || "Produk Pilihan",
                shortDesc: cleanedRaw,
                goUrl: activeLink,
                marketplaceLabel: `${(formMarketplace || "Shopee").trim()} (Resmi)`,
              }).text;
        await copyText("share", safeWaStatusText);
        window.open(
          `https://wa.me/?text=${encodeURIComponent(safeWaStatusText)}`,
          "_blank",
          "noopener,noreferrer"
        );
        break;
      }
      case "wa-chat":
        await copyText("share", generated.caption);
        window.open(
          `https://wa.me/?text=${encodeURIComponent(generated.caption)}`,
          "_blank",
          "noopener,noreferrer"
        );
        break;
      case "fb-post":
        await copyText("share", generated.waStatusCopy);
        window.open("https://www.facebook.com/", "_blank", "noopener,noreferrer");
        break;
      case "fb-sharer":
        window.open(
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
            activeLink
          )}`,
          "_blank",
          "noopener,noreferrer"
        );
        break;
      case "ig":
        await copyText("share", `${generated.caption}\n${activeLink}`);
        window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
        break;
      case "tiktok":
        await copyText("share", `${generated.caption}\n${activeLink}`);
        window.open("https://www.tiktok.com/", "_blank", "noopener,noreferrer");
        break;
      case "tg":
        window.open(
          `https://t.me/share/url?url=${encodeURIComponent(
            activeLink
          )}&text=${encodeURIComponent(generated.caption)}`,
          "_blank",
          "noopener,noreferrer"
        );
        break;
      case "native":
        if (navigator.share) {
          const imgUrl =
            typeof formImageUrl === "string" && formImageUrl.trim()
              ? formImageUrl.trim()
              : multiSelectedProducts?.[0]?.image_url || "";
          let sharePayload: ShareData = {
            title: formName || "Produk Pilihan",
            text: generated.waStatusCopy,
            url: activeLink,
          };

          if (imgUrl && typeof navigator.canShare === "function") {
            try {
              const resp = await fetch(imgUrl, { mode: "cors" });
              if (resp.ok) {
                const blob = await resp.blob();
                const ext = blob.type.includes("png") ? "png" : "jpg";
                const imgFile = new File([blob], `produk-kau.${ext}`, {
                  type: blob.type || "image/jpeg",
                });
                if (navigator.canShare({ files: [imgFile] })) {
                  sharePayload = { ...sharePayload, files: [imgFile] };
                }
              }
            } catch {
              // Fallback otomatis ke teks saja jika CORS menolak
            }
          }

          await navigator.share(sharePayload);
        } else {
          await copyText("share", generated.waStatusCopy);
        }
        break;
    }

    const singleChannelMap: Record<SingleShareAction, ShareChannel> = {
      "wa-status": "wa_status",
      "wa-chat": "wa_chat",
      "fb-post": "fb",
      "fb-sharer": "fb",
      ig: "ig",
      tiktok: "tiktok",
      tg: "tg",
      native: "copy_link",
    };
    const activeIdNum = Number(selectedId);
    if (Number.isFinite(activeIdNum) && activeIdNum > 0) {
      markProductAsShared(activeIdNum, singleChannelMap[singleShareAction]);
    }
  }

  async function executeMultiShare() {
    if (multiSelectedProducts.length === 0) return;
    if (multiShareAction === "multi-wa") {
      setWaQueueSession((prev) => ({
        sessionId: (prev?.sessionId ?? 0) + 1,
        items: multiSelectedProducts,
      }));
      return;
    }
    if (!multiGeneratedText) return;
    const selectedIdsOnly = multiSelectedProducts.map((p) => p.id);
    if (multiShareAction === "multi-links") {
      const links = multiSelectedProducts
        .map((p, i) => {
          const smartUrl = p.id
            ? buildCatalogSlugUrl({
                origin: shareBase,
                productId: p.id,
                name: p.name,
                marketplace: (p.marketplace || "Shopee").trim(),
                source: "wa",
              })
            : cleanPlainUrl(p.affiliate_url || "");
          return `${i + 1}. ${p.name}: ${smartUrl}`;
        })
        .join("\n");
      await copyText("multi", links);
      markManyProductsAsShared(selectedIdsOnly, "copy_link");
      return;
    }
    await copyText("multi", multiGeneratedText);
    const multiChannelMap: Record<Exclude<MultiShareAction, "multi-wa" | "multi-links">, ShareChannel> = {
      "multi-fb": "fb",
      "multi-ig": "ig",
      "multi-tiktok": "tiktok",
      "multi-tg": "tg",
      "multi-native": "queue",
    };
    markManyProductsAsShared(selectedIdsOnly, multiChannelMap[multiShareAction]);
    if (multiShareAction === "multi-fb") {
      window.open("https://www.facebook.com/", "_blank", "noopener,noreferrer");
    } else if (multiShareAction === "multi-ig") {
      window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
    } else if (multiShareAction === "multi-tiktok") {
      window.open("https://www.tiktok.com/", "_blank", "noopener,noreferrer");
    } else if (multiShareAction === "multi-tg") {
      window.open(
        `https://t.me/share/url?url=${encodeURIComponent(
          shareBase
        )}&text=${encodeURIComponent(multiGeneratedText)}`,
        "_blank",
        "noopener,noreferrer"
      );
    }
  }

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#05070f] text-slate-100">
        <ControlNav />
        <main className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:px-6">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-800/80 pb-5 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">
                AI Studio &amp; Editor Produk
              </h1>
              <p className="mt-0.5 text-xs text-slate-400">
                Tambah produk baru, edit produk tersimpan, lengkapi deskripsi otomatis, dan racik promosi dalam satu layar.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 self-start rounded-2xl border border-slate-800 bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setWorkMode("studio")}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  workMode === "studio"
                    ? "bg-amber-400 text-slate-950 shadow-sm"
                    : "text-slate-300 hover:bg-slate-900"
                }`}
              >
                🎯 Studio Produk
              </button>
              <button
                type="button"
                onClick={() => setWorkMode("multi")}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  workMode === "multi"
                    ? "bg-emerald-400 text-slate-950 shadow-sm"
                    : "text-slate-300 hover:bg-slate-900"
                }`}
              >
                ☑️ Multi-Select ({multiSelectedIds.length})
              </button>
            </div>
          </div>

          {studioError && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
              {studioError}
            </div>
          )}

          {studioNotice && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
              {studioNotice}
            </div>
          )}

          {loading ? (
            <div className="rounded-3xl border border-slate-800 bg-slate-900/50 p-10 text-center text-sm text-slate-400">
              Memuat Studio...
            </div>
          ) : workMode === "multi" ? (
            <section className={cardClass}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Sebar Koleksi Banyak Produk Sekaligus
                  </h2>
                  <p className="text-xs text-slate-400">
                    Pilih produk lalu kirim lewat Antrean Status WA 1-per-1 (aman ≤ 700 karakter) atau gabung jadi 1 caption FB/Chat.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setMultiSelectedIds(
                        products
                          .filter((p) => !shareMap[String(p.id)])
                          .map((p) => p.id)
                      )
                    }
                    className={copyBtn}
                  >
                    Pilih Belum Di-share
                  </button>
                  <button
                    type="button"
                    onClick={() => setMultiSelectedIds(products.map((p) => p.id))}
                    className={copyBtn}
                  >
                    Pilih Semua ({products.length})
                  </button>
                  <button
                    type="button"
                    disabled={multiSelectedIds.length === 0}
                    onClick={() => setMultiSelectedIds([])}
                    style={{ backgroundColor: "#e11d48", color: "#ffffff", borderColor: "#be123c" }} className="rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {`\u2715 Uncheck Semua (${multiSelectedIds.length})`}
                  </button>
                </div>
              </div>

              <UnsharedNoticeBanner
                products={products}
                shareMap={shareMap}
                isHydrated={shareHydrated}
                filterMode={multiShareFilter}
                onFilterChange={setMultiShareFilter}
                onSelectUnsharedProduct={(prod) =>
                  setWaQueueSession((prev) => ({
                    sessionId: (prev?.sessionId ?? 0) + 1,
                    items: [prod],
                  }))
                }
                onQueueUnshared={(list) =>
                  setWaQueueSession((prev) => ({
                    sessionId: (prev?.sessionId ?? 0) + 1,
                    items: list,
                  }))
                }
                onResetAll={resetAllShareMarks}
              />

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={multiHeadline}
                  onChange={(e) => setMultiHeadline(e.target.value)}
                  placeholder="Judul daftar (cth: 5 Rekomendasi Produk Terbaik Hari Ini)"
                  className={fieldClass}
                />
                <input
                  type="text"
                  value={multiSearch}
                  onChange={(e) => setMultiSearch(e.target.value)}
                  placeholder="Cari produk untuk dicentang..."
                  className={fieldClass}
                />
              </div>

              {multiSelectedProducts.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-300">
                      {`Terpilih (${multiSelectedProducts.length}) \u2014 klik \u2715 untuk uncheck 1-per-1:`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMultiSelectedIds([])}
                      style={{ backgroundColor: "#e11d48", color: "#ffffff", borderColor: "#be123c" }} className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold shadow-sm transition hover:brightness-110"
                    >
                      {`\u2715 Uncheck Semua (${multiSelectedIds.length})`}
                    </button>
                  </div>
                  <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                    {multiSelectedProducts.slice(0, 16).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setMultiSelectedIds((prev) =>
                            prev.filter((id) => id !== item.id)
                          )
                        }
                        title={`Uncheck ${item.name}`}
                        className="inline-flex max-w-[200px] items-center gap-1 rounded-lg border border-slate-300 bg-slate-950/80 px-2 py-1 text-[11px] font-medium text-slate-100 transition hover:border-rose-500 hover:bg-rose-500/15 hover:text-rose-600"
                      >
                        <span className="truncate">{item.name}</span>
                        <span style={{ color: "#e11d48" }} className="shrink-0 font-bold">{"\u2715"}</span>
                      </button>
                    ))}
                    {multiSelectedProducts.length > 16 && (
                      <span className="rounded-lg bg-white/10 px-2 py-1 text-[11px] text-slate-300">
                        {`+${multiSelectedProducts.length - 16} lainnya`}
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredMultiProducts.map((item) => {
                  const checked = multiSelectedIds.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 transition ${
                        checked
                          ? "border-emerald-400/50 bg-emerald-500/10"
                          : shareHydrated && !getShareRecord(item.id)
                            ? "border-amber-400/35 bg-slate-950/70 hover:border-amber-400/60"
                            : "border-slate-800 bg-slate-950/70 hover:border-slate-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setMultiSelectedIds((prev) =>
                            prev.includes(item.id)
                              ? prev.filter((x) => x !== item.id)
                              : [...prev, item.id]
                          )
                        }
                        className="h-4 w-4 accent-emerald-400"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="truncate text-xs font-semibold text-white">
                          {item.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-slate-400">
                            {item.marketplace || "Shopee"}
                            {item.price && item.price > 0
                              ? ` • Rp ${item.price.toLocaleString("id-ID")}`
                              : ""}
                          </span>
                          {shareHydrated && (
                            <span
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                              }}
                            >
                              <ShareStatusBadge
                                compact
                                record={getShareRecord(item.id)}
                                onToggle={() =>
                                  getShareRecord(item.id)
                                    ? unmarkProductAsShared(item.id)
                                    : markProductAsShared(item.id, "wa_status")
                                }
                              />
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              {multiGeneratedText && (
                <div className="space-y-3 border-t border-slate-800 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-3">
                    <div className="text-xs text-slate-200">
                      <p className="font-bold text-emerald-300">
                        Status WA 1-per-1 ({multiSelectedProducts.length} produk terpilih)
                      </p>
                      <p className="text-[11px] text-slate-300">
                        Kirim #1 lalu tandai terkirim & lanjut ke #2 agar link Shopee tidak terpotong batas 700 karakter.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setWaQueueSession((prev) => ({
                          sessionId: (prev?.sessionId ?? 0) + 1,
                          items: multiSelectedProducts,
                        }))
                      }
                      className="shrink-0 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-300"
                    >
                      {`🚀 Antre Status WA 1-per-1 (${multiSelectedProducts.length})`}
                    </button>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <MobileSelect
                      value={multiShareAction}
                      onChange={(v) => setMultiShareAction(v as MultiShareAction)}
                      placeholder="Pilih Tujuan Sebar"
                      options={MULTI_SHARE_OPTIONS}
                    />
                    <button
                      type="button"
                      onClick={() => void executeMultiShare()}
                      className="shrink-0 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                    >
                      {multiShareAction === "multi-wa"
                        ? `🚀 Buka Antrean WA (${multiSelectedProducts.length})`
                        : copiedKey === "multi"
                          ? "✓ Tersalin & Dibuka"
                          : "📤 Sebar Koleksi"}
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">
                      Pratinjau gabungan (untuk FB / Chat / Grup):
                    </span>
                    <span
                      className={
                        multiGeneratedText.length > WA_STATUS_HARD_LIMIT
                          ? "font-bold text-amber-300"
                          : "font-semibold text-emerald-300"
                      }
                    >
                      {`${multiGeneratedText.length}/${WA_STATUS_HARD_LIMIT} karakter`}
                    </span>
                  </div>

                  {multiGeneratedText.length > WA_STATUS_HARD_LIMIT && (
                    <p className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                      {"⚠️ Teks gabungan melebihi batas 700 karakter Status WA. Gunakan tombol Antre Status WA 1-per-1 di atas agar setiap link & deskripsi tampil utuh."}
                    </p>
                  )}

                  <pre className="whitespace-pre-wrap rounded-2xl border border-slate-800 bg-slate-950/90 p-4 font-sans text-xs leading-relaxed text-slate-200">
                    {multiGeneratedText}
                  </pre>
                </div>
              )}

              {waQueueSession && (
                <WaStatusQueueModal
                  key={waQueueSession.sessionId}
                  items={waQueueSession.items}
                  scopeKey={shareScopeKey}
                  defaultLinkMode="track"
                  onClose={() => setWaQueueSession(null)}
                />
              )}
            </section>
          ) : (
            <>
              <section className={cardClass}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                  <div className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (products.length > 0) {
                          const target =
                            products.find((p) => String(p.id) === selectedId) ||
                            products[0];
                          populateFormFromProduct(target);
                        }
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        editorMode === "edit"
                          ? "bg-slate-800 text-amber-300"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      ✏️ Edit Produk Tersimpan ({products.length})
                    </button>
                    <button
                      type="button"
                      onClick={startNewProductInline}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        editorMode === "create"
                          ? "bg-amber-400 text-slate-950"
                          : "text-amber-300 hover:bg-slate-900"
                      }`}
                    >
                      + Tambah Produk Baru
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={aiGenerating}
                      onClick={() => void handleGenerateWithGemini()}
                      className="rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 px-4 py-2 text-xs font-semibold text-white shadow hover:opacity-95 disabled:opacity-50"
                    >
                      {aiGenerating ? "⏳ Meracik..." : "✨ Racik Gemini AI"}
                    </button>
                    <button
                      type="button"
                      disabled={savingProduct}
                      onClick={() => void handleSaveUnifiedProduct()}
                      className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 shadow hover:bg-amber-300 disabled:opacity-50"
                    >
                      {savingProduct
                        ? "Menyimpan..."
                        : editorMode === "create"
                        ? "💾 Simpan Produk Baru"
                        : "💾 Simpan Perubahan"}
                    </button>
                  </div>
                </div>

                {editorMode === "edit" && products.length > 0 && (
                  <div className="relative">
                    <label className={labelClass}>Pilih Produk yang Diedit / Dipromosikan</label>
                    <div className="relative mt-1">
                      <input
                        type="text"
                        value={productDropdownOpen ? productQuery : formName}
                        onFocus={() => {
                          setProductQuery("");
                          setProductDropdownOpen(true);
                        }}
                        onChange={(e) => {
                          setProductQuery(e.target.value);
                          if (!productDropdownOpen) setProductDropdownOpen(true);
                        }}
                        placeholder="Ketik nama produk untuk mencari..."
                        className={`${fieldClass} pr-16 font-medium`}
                      />
                      <button
                        type="button"
                        onClick={() => setProductDropdownOpen((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-amber-300"
                      >
                        {productDropdownOpen ? "Tutup" : "Pilih"}
                      </button>
                    </div>

                    {productDropdownOpen && (
                      <div className="absolute left-0 right-0 z-30 mt-1 max-h-56 space-y-1 overflow-y-auto rounded-2xl border border-amber-400/40 bg-slate-950 p-2 shadow-2xl">
                        {filteredSingleProducts.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              populateFormFromProduct(p);
                              setProductDropdownOpen(false);
                            }}
                            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                              String(p.id) === selectedId
                                ? "bg-amber-400 font-bold text-slate-950"
                                : "text-slate-200 hover:bg-slate-900"
                            }`}
                          >
                            <span className="truncate pr-2">{p.name}</span>
                            <span className="shrink-0 text-[11px] opacity-80">
                              {p.price && p.price > 0
                                ? `Rp ${p.price.toLocaleString("id-ID")}`
                                : p.marketplace || "Shopee"}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-12">
                  <div className="space-y-1.5 sm:col-span-7">
                    <div className="flex items-center justify-between">
                      <label className={labelClass}>Link Affiliate Shopee / Marketplace *</label>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const t = cleanPlainUrl(await navigator.clipboard.readText());
                              if (t) {
                                setFormAffiliateUrl(t);
                                void handleExtractLinkInfo(t);
                              }
                            } catch {}
                          }}
                          className="text-[11px] font-semibold text-amber-300 hover:underline"
                        >
                          Tempel
                        </button>
                        <button
                          type="button"
                          disabled={extractingLink || !formAffiliateUrl.trim()}
                          onClick={() => void handleExtractLinkInfo(formAffiliateUrl)}
                          className="text-[11px] font-semibold text-sky-300 hover:underline disabled:opacity-40"
                        >
                          {extractingLink ? "Membaca..." : "• Tarik Info"}
                        </button>
                      </div>
                    </div>
                    <input
                      type="url"
                      value={formAffiliateUrl}
                      onChange={(e) => setFormAffiliateUrl(e.target.value)}
                      onPaste={(e) => {
                        const pasted = e.clipboardData.getData("text");
                        if (pasted) setTimeout(() => void handleExtractLinkInfo(pasted), 50);
                      }}
                      placeholder="https://s.shopee.co.id/..."
                      className={fieldClass}
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-3">
                    <label className={labelClass}>Harga (Rp)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      onBlur={() => {
                        if (numericPrice > 0) setFormPrice(formatRupiahDigits(numericPrice));
                      }}
                      placeholder="35.000"
                      className={fieldClass}
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label className={labelClass}>Toko</label>
                    <input
                      type="text"
                      value={formMarketplace}
                      onChange={(e) => setFormMarketplace(e.target.value)}
                      className={fieldClass}
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-8">
                    <label className={labelClass}>Nama Produk *</label>
                    <input
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Ketik nama produk..."
                      className={fieldClass}
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-4">
                    <div className="flex items-center justify-between">
                      <label className={labelClass}>Kategori</label>
                      {detectingCategory ? (
                        <span className="text-[10px] font-medium text-amber-300">
                          ⏳ mendeteksi...
                        </span>
                      ) : (
                        <span className="text-[10px] text-emerald-400/80">
                          ✨ otomatis
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={formCategory}
                      onChange={(e) => {
                        categoryManualRef.current = true;
                        setFormCategory(e.target.value);
                      }}
                      placeholder="Elektronik / Dapur / Fashion"
                      className={fieldClass}
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-12">
                    <div className="flex items-center justify-between">
                      <label className={labelClass}>
                        Deskripsi Produk untuk Pembeli (Auto-Terisi Lengkap Saat Simpan)
                      </label>
                      <button
                        type="button"
                        disabled={!formName.trim()}
                        onClick={() =>
                          setFormDescription(
                            buildAutoBuyerDescription({
                              name: formName,
                              category: formCategory,
                              marketplace: formMarketplace,
                              price: numericPrice,
                              existingDesc: formDescription,
                            })
                          )
                        }
                        className="text-[11px] font-semibold text-emerald-300 hover:underline disabled:opacity-40"
                      >
                        ✨ Lengkapi Deskripsi Otomatis
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      placeholder="Kosongkan untuk diisi otomatis saat simpan..."
                      className={fieldClass}
                    />
                  </div>
                </div>
              </section>

              <section className={cardClass}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className={labelClass}>Gaya Copywriting</label>
                    <MobileSelect
                      value={angle}
                      onChange={(v) => setAngle(v as PromoAngle)}
                      placeholder="Pilih Gaya Copywriting"
                      options={[
                        { value: "problem-solution", label: "Masalah & Solusi" },
                        { value: "promo-urgency", label: "Promo & Harga" },
                        { value: "honest-review", label: "Catatan Singkat" },
                        { value: "short-video", label: "Video / TikTok" },
                      ]}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className={labelClass}>Kanal Pelacakan &amp; Catatan</label>
                    <MobileSelect
                      value={channel}
                      onChange={setChannel}
                      placeholder="Pilih Kanal Pelacakan"
                      options={CHANNELS.map((c) => ({ value: c.key, label: c.label }))}
                    />
                    <input
                      type="text"
                      value={customNote}
                      onChange={(e) => setCustomNote(e.target.value)}
                      placeholder="Catatan tambahan (opsional: warna, ukuran, bonus)..."
                      className={`${fieldClass} mt-1.5`}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={disclosure}
                      onChange={(e) => setDisclosure(e.target.checked)}
                      className="h-4 w-4 accent-amber-400"
                    />
                    Sertakan label &quot;Tautan afiliasi&quot;
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    <MobileSelect
                      value={singleShareAction}
                      onChange={(v) => setSingleShareAction(v as SingleShareAction)}
                      placeholder="Pilih Sosmed"
                      options={SINGLE_SHARE_OPTIONS}
                    />
                    <button
                      type="button"
                      onClick={() => void executeSingleShare()}
                      className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
                    >
                      {copiedKey === "share" ? "✓ Disalin & Dibuka" : "📤 Bagikan"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText("all", generated.fullPackage)}
                      className={copyBtn}
                    >
                      {copiedKey === "all" ? "✓ Tersalin" : "Salin Semua"}
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase text-emerald-300">
                        Status WA Polos
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyText("wa", generated.waStatusCopy)}
                        className={copyBtn}
                      >
                        {copiedKey === "wa" ? "✓ Tersalin" : "Salin"}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-200">
                      {generated.waStatusCopy}
                    </pre>
                  </div>

                  <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase text-sky-300">
                        Caption Lengkap + Link
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyText("cap", generated.caption)}
                        className={copyBtn}
                      >
                        {copiedKey === "cap" ? "✓ Tersalin" : "Salin"}
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-200">
                      {generated.caption}
                    </pre>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-indigo-500/30 bg-indigo-950/25 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-indigo-500/20 bg-slate-950/80 p-1">
                      <button
                        type="button"
                        onClick={() => setVideoPromptTab("gemini")}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          videoPromptTab === "gemini"
                            ? "bg-indigo-500 text-white"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        🎬 Prompt Gemini
                      </button>
                      <button
                        type="button"
                        onClick={() => setVideoPromptTab("figur")}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          videoPromptTab === "figur"
                            ? "bg-amber-400 text-slate-950"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        ⚡ Video Figur 10d
                      </button>
                      <button
                        type="button"
                        onClick={() => setVideoPromptTab("polos")}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          videoPromptTab === "polos"
                            ? "bg-emerald-400 text-slate-950"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        🧩 Foto Polos
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const text =
                          videoPromptTab === "gemini"
                            ? generated.videoPrompt
                            : videoPromptTab === "figur"
                            ? generated.videoFigurPrompt
                            : generated.videoPolosPrompt;
                        void copyText("videoPrompt", text);
                      }}
                      className={copyBtn}
                    >
                      {copiedKey === "videoPrompt" ? "✓ Tersalin" : "Salin Prompt"}
                    </button>
                  </div>

                  <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-200">
                    {videoPromptTab === "gemini"
                      ? generated.videoPrompt
                      : videoPromptTab === "figur"
                      ? generated.videoFigurPrompt
                      : generated.videoPolosPrompt}
                  </pre>
                </div>
              </section>

              <section className={cardClass}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
                    <button
                      type="button"
                      onClick={() => setMediaMode("image")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        mediaMode === "image"
                          ? "bg-sky-500 text-slate-950"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      🖼️ Foto Produk
                    </button>
                    <button
                      type="button"
                      onClick={() => setMediaMode("video")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        mediaMode === "video"
                          ? "bg-amber-400 text-slate-950"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      🎬 Video Shopee / Review
                    </button>
                  </div>

                  {mediaMode === "image" && (
                    <div className="flex gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void applyImageFile(f);
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className={copyBtn}
                      >
                        {uploadingImage ? "Mengunggah..." : "📁 Upload Foto"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomVisualPrompt(
                            `Commercial studio product photography of ${
                              formName || "product"
                            }, clean white background, sharp focus, no text`
                          );
                          setImageSeed(Math.floor(Math.random() * 90000) + 1000);
                          setImageBroken(false);
                        }}
                        className={copyBtn}
                      >
                        ✨ Foto AI
                      </button>
                    </div>
                  )}
                </div>

                {mediaMode === "image" ? (
                  <div className="grid gap-4 sm:grid-cols-[200px_1fr] sm:items-center">
                    <div className="aspect-square w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 flex items-center justify-center">
                      {generated.activeImageUrl && !imageBroken ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={generated.activeImageUrl}
                          alt={formName || "Produk"}
                          onError={() => setImageBroken(true)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="p-4 text-center text-xs text-slate-400">
                          Tekan <strong className="text-sky-300">Ctrl+V</strong> untuk tempel foto atau klik Upload Foto
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div className="space-y-1">
                        <label className={labelClass}>URL Foto Produk (Tersimpan Bersama Produk)</label>
                        <input
                          type="url"
                          value={formImageUrl}
                          onChange={(e) => {
                            setFormImageUrl(e.target.value);
                            setCustomVisualPrompt("");
                            setImageBroken(false);
                          }}
                          placeholder="Tempel URL gambar atau tekan Ctrl+V..."
                          className={fieldClass}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={savingProduct}
                        onClick={() => void handleSaveUnifiedProduct()}
                        className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
                      >
                        💾 Simpan Foto &amp; Data Produk
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                      <input
                        type="url"
                        value={videoRefUrl}
                        onChange={(e) => setVideoRefUrl(e.target.value)}
                        placeholder="Tempel link video Shopee (.mp4) atau link YouTube..."
                        className={fieldClass}
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const t = (await navigator.clipboard.readText()).trim();
                            if (t) setVideoRefUrl(t);
                          } catch {}
                        }}
                        className={copyBtn}
                      >
                        Tempel
                      </button>
                      {videoRefUrl && (
                        <button
                          type="button"
                          onClick={() => setVideoRefUrl("")}
                          className={copyBtn}
                        >
                          Hapus
                        </button>
                      )}
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
                      {resolvedVideoPlayer.kind === "direct-video" ? (
                        <div className="space-y-2 p-2">
                          <video
                            key={resolvedVideoPlayer.src}
                            src={resolvedVideoPlayer.src}
                            controls
                            playsInline
                            preload="metadata"
                            className="aspect-video max-h-[380px] w-full rounded-xl bg-black object-contain"
                          />
                          <div className="flex items-center justify-between px-1 text-xs">
                            <span className="font-semibold text-emerald-300">
                              ✅ Video Shopee MP4 Siap Diputar
                            </span>
                            <a
                              href={resolvedVideoPlayer.src}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={`${(formName || "video-produk")
                                .toLowerCase()
                                .replace(/\s+/g, "-")}.mp4`}
                              className="rounded-lg bg-emerald-500 px-3 py-1 font-bold text-slate-950 hover:bg-emerald-400"
                            >
                              ⬇️ Unduh MP4
                            </a>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex gap-2 p-2 pb-0">
                            <input
                              type="text"
                              value={videoKeyword}
                              onChange={(e) => setVideoKeyword(e.target.value)}
                              placeholder="Kata kunci pencarian video YouTube..."
                              className={fieldClass}
                            />
                            <button
                              type="button"
                              onClick={() => setVideoRefreshKey((k) => k + 1)}
                              className={copyBtn}
                            >
                              🔄
                            </button>
                          </div>
                          <iframe
                            key={resolvedVideoPlayer.src}
                            title={`Video ${formName}`}
                            src={resolvedVideoPlayer.src}
                            className="aspect-video w-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>
            </>
          )}
        </main>
      </div>
    </AuthGuard>
  );
}