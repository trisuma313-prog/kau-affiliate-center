"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import ControlNav from "../../src/components/ControlNav";
import AuthGuard from "../../src/components/AuthGuard";
import { supabase } from "../../src/lib/supabase";
import { uploadProductImage } from "../../src/lib/uploadProductImage";

type PromoAngle =
  | "problem-solution"
  | "promo-urgency"
  | "honest-review"
  | "short-video";

type LinkTargetMode = "catalog" | "marketplace";
type StudioWorkMode = "single" | "multi" | "add";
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
}

interface AiCopyResult {
  productId: number;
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
  { key: "catalog", label: "Etalase" },
  { key: "share", label: "Bagikan umum" },
];

const SINGLE_SHARE_OPTIONS: { value: SingleShareAction; label: string }[] = [
  { value: "wa-status", label: "🟢 Status WA Polos (Salin & Buka)" },
  { value: "wa-chat", label: "💬 Chat WhatsApp Langsung →" },
  { value: "fb-post", label: "📘 Status / Post Facebook (Salin & Buka)" },
  { value: "fb-sharer", label: "🔗 Sharer Facebook (Preview Kartu) →" },
  { value: "ig", label: "📸 Instagram Story / Feed (Salin & Buka)" },
  { value: "tiktok", label: "🎵 TikTok (Salin & Buka)" },
  { value: "tg", label: "✈️ Telegram →" },
  { value: "native", label: "📱 Share HP / Aplikasi Lain" },
];

const MULTI_SHARE_OPTIONS: { value: MultiShareAction; label: string }[] = [
  { value: "multi-wa", label: "🟢 1-Klik Sebar ke WhatsApp (Status / Chat)" },
  { value: "multi-fb", label: "📘 1-Klik Sebar ke Facebook / Status FB" },
  { value: "multi-ig", label: "📸 1-Klik Sebar ke Instagram" },
  { value: "multi-tiktok", label: "🎵 1-Klik Sebar ke TikTok" },
  { value: "multi-tg", label: "✈️ Sebar ke Telegram →" },
  { value: "multi-native", label: "📱 Share HP / Aplikasi Lain" },
  { value: "multi-links", label: "🔗 Salin Daftar Link Saja" },
];

const MAX_REASONABLE_PRICE = 1_000_000_000;
const PUBLIC_ORIGIN = "https://kau-affiliate-center.vercel.app";

const fieldClass =
  "w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition focus:border-amber-400/60 focus:outline-none";
const labelClass =
  "block text-xs font-medium uppercase tracking-wider text-slate-400";
const cardClass =
  "space-y-3 rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/70 to-slate-950/80 p-5 shadow-xl shadow-black/20";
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
  if (mdPair) {
    return `${mdPair[1]}${mdPair[2]}`.replace(/\s+/g, "").trim();
  }
  const parenMatch = trimmed.match(/\((https?:\/\/[^\s)]+)\)/i);
  if (parenMatch) {
    return parenMatch[1].replace(/\s+/g, "").trim();
  }
  return trimmed.replace(/^\[|\]$/g, "").replace(/\s+/g, "").trim();
}

function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return 0;

  const value = Number(digits);
  if (
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > MAX_REASONABLE_PRICE
  ) {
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
  product: StudioProduct;
  source: string;
}): string {
  const base = resolveShareOrigin(params.origin);
  const nameSlug = slugifySegment(params.product.name) || "produk";
  const storeSlug = slugifySegment(params.product.marketplace || "shopee");
  const fullSlug =
    storeSlug && !nameSlug.endsWith(storeSlug)
      ? `${nameSlug}-${storeSlug}`
      : nameSlug;

  return `${base}/go/${params.product.id}-${fullSlug}?src=${params.source}`;
}

function resolveTargetLink(params: {
  linkTarget: LinkTargetMode;
  catalogLink: string;
  affiliateUrl: string | null | undefined;
}): string {
  if (params.linkTarget === "marketplace") {
    const cleanAffiliate = cleanPlainUrl(params.affiliateUrl || "");
    if (cleanAffiliate) return cleanAffiliate;
  }
  return cleanPlainUrl(params.catalogLink);
}

function sanitizeShareUrl(raw: string): string {
  const candidate = cleanPlainUrl(raw);
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    // Abaikan jika bukan URL valid
  }
  return "";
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

function composeFallbackCopy(params: {
  product: StudioProduct;
  angle: PromoAngle;
  link: string;
  linkTarget: LinkTargetMode;
  customNote: string;
  disclosure: boolean;
  price: number;
}) {
  const { product, angle, link, linkTarget, customNote, disclosure, price } =
    params;
  const cleanLink = cleanPlainUrl(link);
  const name = product.name;
  const category = (product.category || "kebutuhan harian").trim();
  const catLower = category.toLowerCase();
  const store = (product.marketplace || "Shopee").trim();
  const desc =
    product.description?.trim() ||
    `Pilihan praktis di kategori ${category} untuk dipakai sehari-hari.`;
  const extra = customNote.trim();
  const priceLine =
    price > 0 ? `💰 Kisaran harga: Rp ${price.toLocaleString("id-ID")}` : null;
  const note = disclosure ? "_(Tautan afiliasi)_" : null;
  const ctaLine =
    linkTarget === "catalog"
      ? `Link resmi ${store} (KAU Verified):`
      : `Link resmi ${store}:`;

  let hook = "";
  let caption = "";

  if (angle === "promo-urgency") {
    hook = `Lagi cari ${catLower}? Cek ${name} di ${store}, lihat harga dan promo terbarunya.`;
    caption = [
      `🔥 *Rekomendasi Hari Ini: ${name}*`,
      ``,
      desc,
      priceLine,
      extra ? extra : null,
      ``,
      `Harga dan promo bisa berubah sewaktu-waktu. ${ctaLine}`,
      cleanLink,
      note,
    ]
      .filter((l) => l !== null)
      .join("\n");
  } else if (angle === "honest-review") {
    hook = `Cari ${catLower} yang praktis? ${name} bisa jadi pertimbangan.`;
    caption = [
      `✨ *Catatan Singkat: ${name}*`,
      ``,
      `Yang menarik dari produk ini: ${desc}`,
      priceLine,
      extra ? `Poin penting: ${extra}` : null,
      ``,
      `Baca ulasan pembeli lain dan cek detailnya (${ctaLine})`,
      cleanLink,
      note,
    ]
      .filter((l) => l !== null)
      .join("\n");
  } else if (angle === "short-video") {
    hook = `Stop scroll dulu! Yang sering ribet soal ${catLower}, wajib lihat ${name} ini sampai habis.`;
    caption = [
      `🎬 *${name}*`,
      ``,
      `Kenapa banyak yang cari? ${desc}`,
      priceLine,
      extra ? `Catatan: ${extra}` : null,
      ``,
      `${ctaLine}`,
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
      extra ? extra : null,
      ``,
      `${ctaLine}`,
      cleanLink,
      note,
    ]
      .filter((l) => l !== null)
      .join("\n");
  }

  return { hook, caption };
}

function composeWaStatusCopy(params: {
  product: StudioProduct;
  link: string;
  linkTarget: LinkTargetMode;
  customNote: string;
  disclosure: boolean;
  price: number;
  hookOverride?: string;
}) {
  const {
    product,
    link,
    linkTarget,
    customNote,
    disclosure,
    price,
    hookOverride,
  } = params;

  const cleanLink = cleanPlainUrl(link);
  const store = stripDecorators(product.marketplace || "Shopee");
  const title = stripDecorators(product.name);
  const summary = stripDecorators(
    hookOverride ||
      product.description ||
      `Pilihan praktis di kategori ${product.category || "kebutuhan harian"}.`
  );
  const extra = stripDecorators(customNote);
  const priceText =
    price > 0 ? `Harga sekitar Rp ${price.toLocaleString("id-ID")}` : null;
  const linkLabel =
    linkTarget === "catalog"
      ? `Link resmi ${store}: ${cleanLink}`
      : `Link langsung ${store}: ${cleanLink}`;
  const disclosureText = disclosure ? "Tautan afiliasi" : null;

  return [title, summary, priceText, extra || null, linkLabel, disclosureText]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}

function composeMultiProductCopy(params: {
  items: StudioProduct[];
  headline: string;
  origin: string;
  source: string;
  linkTarget: LinkTargetMode;
  disclosure: boolean;
  plainMode: boolean;
}) {
  const {
    items,
    headline,
    origin,
    source,
    linkTarget,
    disclosure,
    plainMode,
  } = params;

  const base = resolveShareOrigin(origin);
  const rawTitle =
    headline.trim() || `Rekomendasi ${items.length} Produk Pilihan Hari Ini`;
  const title = plainMode
    ? stripDecorators(rawTitle)
    : `✨ *${rawTitle}*`;

  const blocks = items.map((item, idx) => {
    const store = (item.marketplace || "Shopee").trim();
    const catalogUrl = buildCatalogSlugUrl({
      origin: base,
      product: item,
      source,
    });
    const finalUrl = resolveTargetLink({
      linkTarget,
      catalogLink: catalogUrl,
      affiliateUrl: item.affiliate_url,
    });
    const cleanName = plainMode ? stripDecorators(item.name) : `*${item.name}*`;
    const pricePart =
      item.price && item.price > 0
        ? ` — Rp ${item.price.toLocaleString("id-ID")}`
        : "";
    const prefix =
      linkTarget === "catalog"
        ? `Link resmi ${store}: `
        : `Link langsung ${store}: `;

    return `${idx + 1}. ${cleanName}${pricePart}\n${prefix}${finalUrl}`;
  });

  const footer = disclosure
    ? plainMode
      ? "Tautan afiliasi • Harga & promo dapat berubah sewaktu-waktu."
      : "_(Tautan afiliasi • Harga & promo dapat berubah sewaktu-waktu)_"
    : null;

  return [title, "", ...blocks, footer ? "" : null, footer]
    .filter((line): line is string => line !== null)
    .join("\n");
}

export default function AiStudioPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [workMode, setWorkMode] = useState<StudioWorkMode>("single");
  const [newProdUrl, setNewProdUrl] = useState("");
  const [newProdName, setNewProdName] = useState("");
  const [newProdMarketplace, setNewProdMarketplace] = useState("Shopee");
  const [newProdCategory, setNewProdCategory] = useState("Umum");
  const [newProdImage, setNewProdImage] = useState("");
  const [newProdPrice, setNewProdPrice] = useState("");
  const [newProdDesc, setNewProdDesc] = useState("");
  const [newProdExtracting, setNewProdExtracting] = useState(false);
  const [newProdUploading, setNewProdUploading] = useState(false);
  const [newProdSaving, setNewProdSaving] = useState(false);
  const [newProdStatus, setNewProdStatus] = useState<string | null>(null);

  function buildSmartDescription(pName: string, pCat: string, pStore: string, pPrice: number, rawDesc: string) {
    const clean = rawDesc.trim();
    if (clean.length >= 45) return clean;
    const priceText = pPrice > 0
      ? `Estimasi harga mulai Rp ${pPrice.toLocaleString("id-ID")} (harga & voucher promo dapat berubah sewaktu-waktu).`
      : `Tersedia promo & voucher diskon terbaru langsung di toko resmi ${pStore}.`;
    return [
      `${pName.trim()} merupakan pilihan unggulan di kategori ${pCat} yang praktis untuk pemakaian sehari-hari.`,
      clean || `Kualitas terkurasi dengan ulasan pembeli positif dan pengiriman aman melalui ${pStore}.`,
      priceText,
      `Klik tautan resmi untuk melihat detail spesifikasi lengkap, varian, serta ulasan pembeli asli.`
    ].join(" ");
  }

  async function handleStudioExtractLink(urlVal: string) {
    const clean = urlVal.trim();
    if (!/^https?:\/\//i.test(clean)) return;
    setNewProdExtracting(true);
    setNewProdStatus("🔍 Membaca info produk & foto dari link...");
    try {
      const res = await fetch("/api/extract-product", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: clean }),
      });
      const data = await res.json();
      if (data?.ok) {
        if (data.marketplace) setNewProdMarketplace(data.marketplace);
        if (data.name && !newProdName.trim()) setNewProdName(data.name);
        if (data.imageUrl && !newProdImage.trim()) setNewProdImage(data.imageUrl);
        if (data.description && !newProdDesc.trim()) setNewProdDesc(data.description);
        setNewProdStatus(
          data.name || data.imageUrl
            ? `✅ Berhasil menarik info otomatis${data.name ? `: "${data.name}"` : ""}!`
            : "ℹ️ Link pendek dibatasi marketplace—ketik nama produk & unggah/tempel foto di bawah."
        );
      } else {
        setNewProdStatus(null);
      }
    } catch {
      setNewProdStatus(null);
    } finally {
      setNewProdExtracting(false);
    }
  }

  async function handleStudioNewImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setNewProdUploading(true);
    try {
      const url = await uploadProductImage(file);
      setNewProdImage(url);
      setNewProdStatus("✓ Foto produk berhasil diunggah permanen!");
    } catch (err) {
      setNewProdStatus(err instanceof Error ? err.message : "Gagal unggah foto.");
    } finally {
      setNewProdUploading(false);
      e.target.value = "";
    }
  }

  async function handleStudioSaveNewProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!/^https?:\/\//i.test(newProdUrl.trim()) || !newProdName.trim()) {
      setNewProdStatus("⚠️ Link affiliate (https://...) dan Nama Produk wajib diisi.");
      return;
    }
    setNewProdSaving(true);
    setNewProdStatus(null);
    const parsedPrice = parseRupiahInput(newProdPrice);
    const store = newProdMarketplace.trim() || "Shopee";
    const cat = newProdCategory.trim() || "Umum";
    const finalDesc = buildSmartDescription(newProdName, cat, store, parsedPrice, newProdDesc);

    const { data: userData } = await supabase.auth.getUser();
    const { data: inserted, error } = await supabase
      .from("products")
      .insert([
        {
          name: newProdName.trim(),
          category: cat,
          marketplace: store,
          affiliate_url: newProdUrl.trim(),
          image_url: newProdImage.trim() || null,
          price: parsedPrice > 0 ? parsedPrice : null,
          demand_level: "high",
          description: finalDesc,
          status: "active",
          click_count: 0,
          user_id: userData.user?.id ?? null,
        },
      ])
      .select("id, name, category, marketplace, description, image_url, price, affiliate_url")
      .single();

    setNewProdSaving(false);
    if (error || !inserted) {
      setNewProdStatus(`Gagal menyimpan: ${error?.message || "Kesalahan tidak diketahui"}`);
      return;
    }

    const created = inserted as StudioProduct;
    setProducts((prev) => [created, ...prev]);
    setSelectedId(String(created.id));
    setProductQuery(created.name);
    setPriceInput(created.price && created.price > 0 ? formatRupiahDigits(created.price) : "");
    setIsCustomLinkEdited(false);
    setNewProdUrl("");
    setNewProdName("");
    setNewProdImage("");
    setNewProdPrice("");
    setNewProdDesc("");
    setNewProdStatus(null);
    setWorkMode("single");
    setShareNotice(`✅ "${created.name}" tersimpan lengkap dengan deskripsi & langsung siap racik promosi di sini!`);
  }
  const [products, setProducts] = useState<StudioProduct[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [productDropdownOpen, setProductDropdownOpen] = useState(false);
  const [multiSelectedIds, setMultiSelectedIds] = useState<number[]>([]);
  const [multiHeadline, setMultiHeadline] = useState("");
  const [multiSearch, setMultiSearch] = useState("");

  const [angle, setAngle] = useState<PromoAngle>("problem-solution");
  const [channel, setChannel] = useState("wa");
  const [linkTarget] = useState<LinkTargetMode>("marketplace");
  const [customNote, setCustomNote] = useState("");
  const [disclosure, setDisclosure] = useState(true);
  const [origin, setOrigin] = useState<string>(PUBLIC_ORIGIN);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  // State Dropdown Bagikan Ringkas
  const [singleShareAction, setSingleShareAction] =
    useState<SingleShareAction>("wa-status");
  const [multiShareAction, setMultiShareAction] =
    useState<MultiShareAction>("multi-wa");

  // State Link Aktif Bisa Diedit & Disimpan
  const [editableLink, setEditableLink] = useState<string>("");
  const [isCustomLinkEdited, setIsCustomLinkEdited] = useState<boolean>(false);
  const [savingLink, setSavingLink] = useState<boolean>(false);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);

  // State Harga Cepat
  const [priceInput, setPriceInput] = useState<string>("");
  const [savingPrice, setSavingPrice] = useState<boolean>(false);
  const [priceNotice, setPriceNotice] = useState<string | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);

  // State Gemini AI
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AiCopyResult | null>(null);

  // State Media
  const [mediaMode, setMediaMode] = useState<"image" | "video">("image");
  const [videoKeyword, setVideoKeyword] = useState<string>("");
  const [videoRefUrl, setVideoRefUrl] = useState<string>("");
  const [videoRefreshKey, setVideoRefreshKey] = useState<number>(1);
  const [pastedImageUrl, setPastedImageUrl] = useState<string>("");
  const [customVisualPrompt, setCustomVisualPrompt] = useState<string>("");
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [imageSeed, setImageSeed] = useState<number>(303);
  const [imageLoading, setImageLoading] = useState<boolean>(false);
  const [imageBroken, setImageBroken] = useState<boolean>(false);
  const [savingImage, setSavingImage] = useState<boolean>(false);
  const [imageSavedMsg, setImageSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(resolveShareOrigin(process.env.NEXT_PUBLIC_SITE_URL));

    let mounted = true;
    supabase
      .from("products")
      .select(
        "id, name, category, marketplace, description, image_url, price, affiliate_url"
      )
      .order("id", { ascending: false })
      .then(({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setErrorMsg(
            `Gagal memuat produk: ${error.message}. Pastikan kamu sudah login sebagai admin.`
          );
        } else if (data && data.length > 0) {
          const list = data as StudioProduct[];
          setProducts(list);
          setSelectedId((prev) => prev || String(list[0].id));
          setMultiSelectedIds(
            list.slice(0, Math.min(3, list.length)).map((p) => p.id)
          );
          setPriceInput(
            list[0].price && list[0].price > 0
              ? formatRupiahDigits(list[0].price)
              : ""
          );
        }
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const shareBase = useMemo(() => resolveShareOrigin(origin), [origin]);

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

  const selected = useMemo(
    () => products.find((p) => String(p.id) === selectedId) || null,
    [products, selectedId]
  );

  const multiSelectedProducts = useMemo(() => {
    const idSet = new Set(multiSelectedIds);
    return products.filter((p) => idSet.has(p.id));
  }, [products, multiSelectedIds]);

  const filteredMultiProducts = useMemo(() => {
    const q = multiSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q) ||
        (p.marketplace || "").toLowerCase().includes(q)
    );
  }, [products, multiSearch]);

  const numericPrice = useMemo(() => parseRupiahInput(priceInput), [priceInput]);

  const catalogTrackingLink = useMemo(
    () =>
      selected
        ? buildCatalogSlugUrl({
            origin: shareBase,
            product: selected,
            source: channel,
          })
        : "",
    [selected, shareBase, channel]
  );

  const computedDefaultLink = useMemo(() => {
    if (!selected) return "";
    return resolveTargetLink({
      linkTarget,
      catalogLink: catalogTrackingLink,
      affiliateUrl: selected.affiliate_url,
    });
  }, [selected, linkTarget, catalogTrackingLink]);

  useEffect(() => {
    if (!isCustomLinkEdited) {
      setEditableLink(computedDefaultLink);
    }
  }, [computedDefaultLink, isCustomLinkEdited]);

  const hasDirectMarketplaceLink = Boolean(selected?.affiliate_url?.trim());

  const activeLink = useMemo(() => {
    const cleaned = cleanPlainUrl(editableLink);
    return cleaned || computedDefaultLink;
  }, [editableLink, computedDefaultLink]);

  const activeAi = useMemo(() => {
    if (!selected || !aiResult) return null;
    if (aiResult.productId !== selected.id || aiResult.angle !== angle) {
      return null;
    }
    return aiResult;
  }, [selected, angle, aiResult]);

  const multiGenerated = useMemo(() => {
    if (multiSelectedProducts.length === 0) return null;

    const plainWaCopy = composeMultiProductCopy({
      items: multiSelectedProducts,
      headline: multiHeadline,
      origin: shareBase,
      source: "wa",
      linkTarget,
      disclosure,
      plainMode: true,
    });

    const formattedCopy = composeMultiProductCopy({
      items: multiSelectedProducts,
      headline: multiHeadline,
      origin: shareBase,
      source: channel,
      linkTarget,
      disclosure,
      plainMode: false,
    });

    const linksOnly = multiSelectedProducts
      .map((item, idx) => {
        const catalogUrl = buildCatalogSlugUrl({
          origin: shareBase,
          product: item,
          source: channel,
        });
        const url = resolveTargetLink({
          linkTarget,
          catalogLink: catalogUrl,
          affiliateUrl: item.affiliate_url,
        });
        return `${idx + 1}. ${item.name}: ${url}`;
      })
      .join("\n");

    return {
      plainWaCopy,
      formattedCopy,
      linksOnly,
      waShareUrl: `https://wa.me/?text=${encodeURIComponent(plainWaCopy)}`,
      tgShareUrl: `https://t.me/share/url?url=${encodeURIComponent(
        shareBase
      )}&text=${encodeURIComponent(plainWaCopy)}`,
    };
  }, [
    multiSelectedProducts,
    multiHeadline,
    shareBase,
    channel,
    linkTarget,
    disclosure,
  ]);

  function toggleMultiProduct(id: number) {
    setMultiSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const videoSearchQuery = useMemo(() => {
    if (!selected) return "";
    const custom = videoKeyword.trim();
    if (custom) return `${selected.name} ${custom}`;
    return `${selected.name} review demo`;
  }, [selected, videoKeyword]);

  const videoEmbedUrl = useMemo(() => {
    if (!videoSearchQuery) return "";
    return `https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(
      videoSearchQuery
    )}&v=${videoRefreshKey}`;
  }, [videoSearchQuery, videoRefreshKey]);

  const youtubeSearchUrl = useMemo(() => {
    if (!videoSearchQuery) return "https://www.youtube.com";
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(
      videoSearchQuery
    )}`;
  }, [videoSearchQuery]);

  async function handlePasteLinkFromClipboard() {
    setLinkError(null);
    setLinkNotice(null);
    try {
      const text = await navigator.clipboard.readText();
      const cleaned = cleanPlainUrl(text);
      if (!cleaned) {
        setLinkError("Clipboard kosong atau tidak berisi link.");
        return;
      }
      setEditableLink(cleaned);
      setIsCustomLinkEdited(true);
      setLinkNotice(
        '✓ Link ditempel & dibersihkan. Klik "Simpan Link" untuk menyimpan.'
      );
    } catch {
      setLinkError(
        "Izin tempel otomatis ditolak browser—klik kolom link lalu tekan Ctrl+V / Tempel."
      );
    }
  }

  async function handleSaveEditedLink() {
    if (!selected) return;
    setSavingLink(true);
    setLinkError(null);
    setLinkNotice(null);

    const cleaned = cleanPlainUrl(editableLink);
    if (!cleaned || !/^https?:\/\//i.test(cleaned)) {
      setSavingLink(false);
      setLinkError(
        "Masukkan link yang valid diawali https:// atau http:// sebelum menyimpan."
      );
      return;
    }

    const { error } = await supabase
      .from("products")
      .update({ affiliate_url: cleaned })
      .eq("id", selected.id);

    setSavingLink(false);

    if (error) {
      setLinkError(`Gagal menyimpan link: ${error.message}`);
      return;
    }

    setEditableLink(cleaned);
    setIsCustomLinkEdited(true);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === selected.id ? { ...p, affiliate_url: cleaned } : p
      )
    );
    setLinkNotice("✓ Link tersimpan ke produk & siap disebar!");
    setTimeout(() => setLinkNotice(null), 3500);
  }

  async function handlePastePriceFromClipboard() {
    setPriceError(null);
    setPriceNotice(null);
    try {
      const text = await navigator.clipboard.readText();
      const parsed = parseRupiahInput(text);
      if (parsed <= 0) {
        setPriceError(
          "Tidak ditemukan angka harga yang valid di clipboard. Salin teks harga dari marketplace lalu coba lagi."
        );
        return;
      }
      setPriceInput(formatRupiahDigits(parsed));
      setPriceNotice(
        `✓ Terbaca Rp ${parsed.toLocaleString("id-ID")} — klik "Simpan Harga" untuk menyimpan.`
      );
    } catch {
      setPriceError(
        "Izin tempel otomatis ditolak browser—klik kolom harga lalu tekan Ctrl+V / Tempel."
      );
    }
  }

  async function handleSavePrice() {
    if (!selected) return;
    setSavingPrice(true);
    setPriceNotice(null);
    setPriceError(null);

    const hasDigits = /\d/.test(priceInput);
    if (hasDigits && numericPrice <= 0) {
      setSavingPrice(false);
      setPriceError(
        "Nominal harga tidak valid atau melebihi batas wajar. Periksa kembali angka yang ditempel."
      );
      return;
    }

    const { error } = await supabase
      .from("products")
      .update({ price: numericPrice })
      .eq("id", selected.id);

    setSavingPrice(false);

    if (error) {
      setPriceError(`Gagal menyimpan harga: ${error.message}`);
      return;
    }

    setPriceInput(numericPrice > 0 ? formatRupiahDigits(numericPrice) : "");
    setProducts((prev) =>
      prev.map((p) =>
        p.id === selected.id ? { ...p, price: numericPrice } : p
      )
    );
    setPriceNotice(
      numericPrice > 0
        ? `✓ Harga Rp ${numericPrice.toLocaleString("id-ID")} tersimpan ke etalase!`
        : "✓ Harga produk dikosongkan (Rp 0)."
    );
    setTimeout(() => setPriceNotice(null), 3500);
  }

  async function handleGenerateWithGemini() {
    if (!selected) return;
    setAiGenerating(true);
    setAiError(null);
    setImageSavedMsg(null);
    setUploadedPreview(null);
    setPastedImageUrl("");

    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch("/api/ai-copy", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session?.access_token ?? ""}`,
        },
        body: JSON.stringify({
          name: selected.name,
          category: selected.category,
          marketplace: selected.marketplace,
          description: selected.description,
          price: numericPrice,
          customNote,
          trackingLink: activeLink,
          disclosure,
          angle,
        }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.hook || !json?.caption) {
        setAiError(
          json?.error || "Gagal meracik teks dengan Gemini AI. Coba lagi."
        );
      } else {
        setAiResult({
          productId: selected.id,
          angle,
          channel,
          hook: json.hook,
          caption: json.caption,
          visualPrompt: json.visualPrompt || "",
        });
        setCustomVisualPrompt("");
        setImageSeed(Math.floor(Math.random() * 90000) + 1000);
        setImageBroken(false);
        setImageLoading(true);
      }
    } catch {
      setAiError("Koneksi terputus saat menghubungi Gemini AI.");
    } finally {
      setAiGenerating(false);
    }
  }

  const generated = useMemo(() => {
    if (!selected) return null;

    const extra = customNote.trim();

    const fallback = composeFallbackCopy({
      product: selected,
      angle,
      link: activeLink,
      linkTarget,
      customNote,
      disclosure,
      price: numericPrice,
    });

    let hook = fallback.hook;
    let caption = fallback.caption;
    let baseVisualPrompt = [
      `${selected.name}${extra ? `, ${extra}` : ""},`,
      `isolated empty product appliance on pure white studio background, commercial e-commerce product photo, sharp focus, no food, no liquid, no text`,
    ].join(" ");

    if (activeAi) {
      hook = activeAi.hook;
      caption = activeAi.caption;
      const prevLegacyLink = `${shareBase}/go/${selected.id}?src=${activeAi.channel}`;
      const prevSlugLink = buildCatalogSlugUrl({
        origin: shareBase,
        product: selected,
        source: activeAi.channel,
      });

      if (caption.includes(prevSlugLink)) {
        caption = caption.replaceAll(prevSlugLink, activeLink);
      } else if (caption.includes(prevLegacyLink)) {
        caption = caption.replaceAll(prevLegacyLink, activeLink);
      } else if (
        selected.affiliate_url?.trim() &&
        caption.includes(selected.affiliate_url.trim())
      ) {
        caption = caption.replaceAll(selected.affiliate_url.trim(), activeLink);
      }

      if (activeAi.visualPrompt) {
        baseVisualPrompt = activeAi.visualPrompt;
      }
    }

    const waStatusLink = isCustomLinkEdited
      ? activeLink
      : resolveTargetLink({
          linkTarget,
          catalogLink: buildCatalogSlugUrl({
            origin: shareBase,
            product: selected,
            source: "wa",
          }),
          affiliateUrl: selected.affiliate_url,
        });

    const waStatusCopy = composeWaStatusCopy({
      product: selected,
      link: waStatusLink,
      linkTarget,
      customNote,
      disclosure,
      price: numericPrice,
      hookOverride: activeAi?.hook,
    });

    const visualPrompt = customVisualPrompt;

    const aiImageUrl = customVisualPrompt.trim() ? `https://image.pollinations.ai/prompt/${encodeURIComponent(customVisualPrompt.trim())}?width=800&height=800&seed=${imageSeed}&model=flux&nologo=true` : "";

    const cleanPasted = pastedImageUrl.trim();
    const activeImageUrl = cleanPasted || uploadedPreview || aiImageUrl || (selected.image_url || "").trim();
    const activeVideoLink = videoRefUrl.trim() || youtubeSearchUrl;

    const fullPackage = [
      `[HOOK]`,
      hook,
      ``,
      `[CAPTION]`,
      caption,
      ``,
      `[STATUS WA POLOS]`,
      waStatusCopy,
      ``,
      `[LINK AKTIF (${linkTarget === "catalog" ? "SHOPEE + TERCATAT KAU" : "MENTAH MARKETPLACE"})]`,
      activeLink,
      ``,
      `[PROMPT VISUAL]`,
      visualPrompt,
      ``,
      `[LINK VIDEO PRODUK]`,
      activeVideoLink,
    ].join("\n");

    const swapSource = (targetSrc: string) => {
      if (isCustomLinkEdited) {
        const fb = composeFallbackCopy({
          product: selected,
          angle,
          link: activeLink,
          linkTarget,
          customNote,
          disclosure,
          price: numericPrice,
        });
        return { hook: fb.hook, caption: fb.caption, link: activeLink };
      }

      const targetCatalog = buildCatalogSlugUrl({
        origin: shareBase,
        product: selected,
        source: targetSrc,
      });
      const targetLink = resolveTargetLink({
        linkTarget,
        catalogLink: targetCatalog,
        affiliateUrl: selected.affiliate_url,
      });

      if (activeAi) {
        const prevLegacy = `${shareBase}/go/${selected.id}?src=${activeAi.channel}`;
        const prevSlug = buildCatalogSlugUrl({
          origin: shareBase,
          product: selected,
          source: activeAi.channel,
        });
        let swappedCaption = activeAi.caption;
        if (swappedCaption.includes(prevSlug)) {
          swappedCaption = swappedCaption.replaceAll(prevSlug, targetLink);
        } else if (swappedCaption.includes(prevLegacy)) {
          swappedCaption = swappedCaption.replaceAll(prevLegacy, targetLink);
        } else if (
          selected.affiliate_url?.trim() &&
          swappedCaption.includes(selected.affiliate_url.trim())
        ) {
          swappedCaption = swappedCaption.replaceAll(
            selected.affiliate_url.trim(),
            targetLink
          );
        } else {
          swappedCaption = `${swappedCaption}\n${targetLink}`;
        }
        return { hook: activeAi.hook, caption: swappedCaption, link: targetLink };
      }

      const fb = composeFallbackCopy({
        product: selected,
        angle,
        link: targetLink,
        linkTarget,
        customNote,
        disclosure,
        price: numericPrice,
      });
      return { hook: fb.hook, caption: fb.caption, link: targetLink };
    };

    const waPayload = swapSource("wa");
    const tgPayload = swapSource("tg");
    const fbPayload = swapSource("fb");
    const cleanFbUrl = sanitizeShareUrl(fbPayload.link);
    const cleanFbQuote = fbPayload.hook
      .replace(/[*_`~#]+/g, "")
      .slice(0, 240)
      .trim();

    const shareUrls = {
      whatsappChat: `https://wa.me/?text=${encodeURIComponent(waPayload.caption)}`,
      whatsappOpen: `https://wa.me/?text=${encodeURIComponent(waStatusCopy)}`,
      telegram: `https://t.me/share/url?url=${encodeURIComponent(
        tgPayload.link
      )}&text=${encodeURIComponent(tgPayload.caption)}`,
      facebook: cleanFbUrl
        ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
            cleanFbUrl
          )}&quote=${encodeURIComponent(cleanFbQuote)}`
        : "https://www.facebook.com/",
    };

    return {
      hook,
      caption,
      waStatusCopy,
      visualPrompt,
      activeImageUrl,
      activeVideoLink,
      fullPackage,
      shareUrls,
      isAiPowered: Boolean(activeAi),
    };
  }, [
    selected,
    angle,
    customNote,
    activeLink,
    isCustomLinkEdited,
    linkTarget,
    disclosure,
    shareBase,
    activeAi,
    imageSeed,
    customVisualPrompt,
    uploadedPreview,
    pastedImageUrl,
    numericPrice,
    youtubeSearchUrl,
    videoRefUrl,
  ]);

  function handlePastedUrlChange(val: string) {
    setMediaMode("image");
    setPastedImageUrl(val);
    setImageSavedMsg(null);
    setImageBroken(false);
    setImageLoading(Boolean(val.trim()));
  }

    async function applyPastedImageFileToStudio(file: File) {
    setMediaMode("image");
    setPastedImageUrl("");
    setImageSavedMsg(null);
    setImageBroken(false);
    setImageLoading(true);
    try {
      const compressed = await compressImageToDataUrl(file, 800);
      setUploadedPreview(compressed);
      setImageSavedMsg("Gambar berhasil ditempel! Klik 'Jadikan Foto Produk Ini' untuk menyimpan permanen.");
    } catch {
      setImageSavedMsg("Gagal memproses gambar yang ditempel.");
    } finally {
      setImageLoading(false);
    }
  }

  useEffect(() => {
    function onStudioWindowPaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void applyPastedImageFileToStudio(file);
            break;
          }
        }
      }
    }
    window.addEventListener("paste", onStudioWindowPaste);
    return () => window.removeEventListener("paste", onStudioWindowPaste);
  }, []);

  async function handlePasteFromClipboard() {
    try {
      if (navigator.clipboard && "read" in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith("image/"));
          if (imgType) {
            const blob = await item.getType(imgType);
            const file = new File([blob], `studio-paste-${Date.now()}.png`, { type: imgType });
            await applyPastedImageFileToStudio(file);
            return;
          }
        }
      }
      const text = await navigator.clipboard.readText();
      if (text) {
        handlePastedUrlChange(text.trim());
      }
    } catch {
      setImageSavedMsg("Klik kotak pratinjau di sebelah kiri lalu tekan Ctrl+V untuk menempel gambar.");
    }
  }

  async function handlePasteVideoUrlFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setVideoRefUrl(text.trim());
      }
    } catch {
      setImageSavedMsg(
        "Izin tempel otomatis ditolak browser—klik kolom Link Video lalu tekan Ctrl+V / Tempel."
      );
    }
  }

  function handleRegenerateImage() {
    setMediaMode("image");
    setPastedImageUrl("");
    setUploadedPreview(null);
    setImageSavedMsg(null);
    setImageBroken(false);
    setImageLoading(true);
    setImageSeed(Math.floor(Math.random() * 90000) + 1000);
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaMode("image");
    setPastedImageUrl("");
    setImageSavedMsg(null);
    setImageBroken(false);
    setImageLoading(true);

    try {
      const compressed = await compressImageToDataUrl(file, 800);
      setUploadedPreview(compressed);
      setImageLoading(false);
      setImageSavedMsg(
        'Foto lokal siap! Klik "Jadikan Foto Produk Ini" di bawah untuk menyimpannya ke etalase.'
      );
    } catch (err) {
      setImageLoading(false);
      setImageSavedMsg(
        `Gagal memproses gambar: ${(err as Error)?.message || "Format tidak didukung"}`
      );
    } finally {
      e.target.value = "";
    }
  }

  async function handleSaveImageToProduct() {
    if (!selected || !generated) return;
    setSavingImage(true);
    setImageSavedMsg(null);

    const { error } = await supabase
      .from("products")
      .update({ image_url: generated.activeImageUrl })
      .eq("id", selected.id);

    setSavingImage(false);

    if (error) {
      setImageSavedMsg(`Gagal menyimpan gambar: ${error.message}`);
      return;
    }

    setProducts((prev) =>
      prev.map((p) =>
        p.id === selected.id
          ? { ...p, image_url: generated.activeImageUrl }
          : p
      )
    );
    setImageSavedMsg(
      "✓ Berhasil! Gambar ini sekarang menjadi foto utama produk di etalase & katalog."
    );
  }

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      window.prompt("Salin teks ini:", value);
    }
  }

  async function handleWhatsAppStatusShare() {
    if (!generated) return;
    await copyText("wa-status", generated.waStatusCopy);
    setShareNotice(
      "Teks Status WA polos (tanpa asterisk) sudah disalin! Di WhatsApp, buka tab Pembaruan / Status lalu tempel pada Status Teks atau keterangan foto."
    );
    window.open(generated.shareUrls.whatsappOpen, "_blank", "noopener,noreferrer");
  }

  async function handleSocialAppShare(params: {
    key: "fb" | "ig" | "tiktok";
    appLabel: string;
    targetUrl: string;
    payloadText: string;
  }) {
    await copyText(params.key, params.payloadText);
    setShareNotice(
      `Paket teks & link sudah disalin untuk ${params.appLabel}! Silakan buat Story/Post/Status lalu tempel teks atau link ke kolom caption/stiker tautan.`
    );
    window.open(params.targetUrl, "_blank", "noopener,noreferrer");
  }

  async function handleMultiOneClickShare(params: {
    key: string;
    label: string;
    targetUrl: string;
    text: string;
  }) {
    await copyText(params.key, params.text);
    setShareNotice(
      `Daftar ${multiSelectedProducts.length} produk sudah disalin untuk ${params.label}! Tinggal tempel (Ctrl+V / Tempel) di status atau postingan.`
    );
    window.open(params.targetUrl, "_blank", "noopener,noreferrer");
  }

  async function handleNativeShare() {
    if (!selected || !generated) return;
    setShareNotice(null);

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: selected.name,
          text: generated.waStatusCopy,
          url: activeLink,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }

    await copyText("native-fallback", generated.waStatusCopy);
    setShareNotice(
      "Browser ini belum mendukung menu Share langsung—teks ringkas + link sudah disalin ke clipboard, tinggal tempel di medsos!"
    );
    setTimeout(() => setShareNotice(null), 4000);
  }

  async function handleMultiNativeShare() {
    if (!multiGenerated) return;
    setShareNotice(null);

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title:
            multiHeadline.trim() ||
            `Rekomendasi ${multiSelectedProducts.length} Produk Pilihan`,
          text: multiGenerated.plainWaCopy,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }

    await copyText("multi-native", multiGenerated.plainWaCopy);
    setShareNotice(
      "Daftar multi-produk sudah disalin ke clipboard—tinggal tempel di WhatsApp, Facebook, atau IG!"
    );
    setTimeout(() => setShareNotice(null), 4000);
  }

  async function executeSingleShareDropdown() {
    if (!generated) return;
    switch (singleShareAction) {
      case "wa-status":
        await handleWhatsAppStatusShare();
        break;
      case "wa-chat":
        await copyText("single-share", generated.caption);
        window.open(
          generated.shareUrls.whatsappChat,
          "_blank",
          "noopener,noreferrer"
        );
        break;
      case "fb-post":
        await handleSocialAppShare({
          key: "fb",
          appLabel: "Facebook / Status FB",
          targetUrl: "https://www.facebook.com/",
          payloadText: generated.waStatusCopy,
        });
        break;
      case "fb-sharer":
        window.open(
          generated.shareUrls.facebook,
          "_blank",
          "noopener,noreferrer"
        );
        break;
      case "ig":
        await handleSocialAppShare({
          key: "ig",
          appLabel: "Instagram (Story / Feed)",
          targetUrl: "https://www.instagram.com/",
          payloadText: `${generated.caption}\n${activeLink}`,
        });
        break;
      case "tiktok":
        await handleSocialAppShare({
          key: "tiktok",
          appLabel: "TikTok",
          targetUrl: "https://www.tiktok.com/",
          payloadText: `${generated.caption}\n${activeLink}`,
        });
        break;
      case "tg":
        window.open(
          generated.shareUrls.telegram,
          "_blank",
          "noopener,noreferrer"
        );
        break;
      case "native":
        await handleNativeShare();
        break;
    }
  }

  async function executeMultiShareDropdown() {
    if (!multiGenerated) return;
    switch (multiShareAction) {
      case "multi-wa":
        await handleMultiOneClickShare({
          key: "multi-share",
          label: "WhatsApp (Status / Chat)",
          targetUrl: multiGenerated.waShareUrl,
          text: multiGenerated.plainWaCopy,
        });
        break;
      case "multi-fb":
        await handleMultiOneClickShare({
          key: "multi-share",
          label: "Facebook / Status FB",
          targetUrl: "https://www.facebook.com/",
          text: multiGenerated.plainWaCopy,
        });
        break;
      case "multi-ig":
        await handleMultiOneClickShare({
          key: "multi-share",
          label: "Instagram",
          targetUrl: "https://www.instagram.com/",
          text: multiGenerated.plainWaCopy,
        });
        break;
      case "multi-tiktok":
        await handleMultiOneClickShare({
          key: "multi-share",
          label: "TikTok",
          targetUrl: "https://www.tiktok.com/",
          text: multiGenerated.plainWaCopy,
        });
        break;
      case "multi-tg":
        window.open(
          multiGenerated.tgShareUrl,
          "_blank",
          "noopener,noreferrer"
        );
        break;
      case "multi-native":
        await handleMultiNativeShare();
        break;
      case "multi-links":
        await copyText("multi-share", multiGenerated.linksOnly);
        setShareNotice("Daftar link produk saja sudah disalin ke clipboard!");
        break;
    }
  }

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#05070f] text-slate-100">
        <ControlNav />
        <main className="mx-auto max-w-5xl space-y-7 px-4 py-8 sm:px-6">
          <div className="flex flex-col justify-between gap-5 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <span className="inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                Studio Konten, Koleksi Multi-Link & Visual • Gemini AI
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                AI Studio Promosi
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-slate-400">
                Promosikan 1 produk secara mendalam atau centang banyak produk
                sekaligus untuk 1-klik sebar daftar rekomendasi ke WA, FB, IG,
                dan TikTok.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setWorkMode("add")}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  workMode === "add"
                    ? "bg-amber-400 text-slate-950 shadow"
                    : "border border-amber-400/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                }`}
              >
                ➕ Tambah Produk Baru
              </button>
              <button
                type="button"
                onClick={() => setWorkMode("single")}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  workMode === "single"
                    ? "bg-amber-400 text-slate-950"
                    : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                🎯 Mode 1 Produk
              </button>
              <button
                type="button"
                onClick={() => setWorkMode("multi")}
                className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  workMode === "multi"
                    ? "bg-emerald-400 text-slate-950"
                    : "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                ☑️ Multi-Select & 1-Klik Sebar ({multiSelectedIds.length})
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {errorMsg}
            </div>
          )}

          {aiError && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {aiError}
            </div>
          )}

          {loading ? (
            <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
              Memuat katalog produk...
            </div>
          ) : products.length === 0 && workMode !== "add" ? (
            <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-8 text-center text-sm text-slate-300">
              Belum ada produk. Tambahkan dulu di menu <strong>Produk</strong>.
            </div>
          ) : workMode === "add" ? (
            <section className={cardClass}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-4">
                <div>
                  <h2 className="text-base font-bold text-white">
                    ➕ Tambah Produk Baru Langsung di AI Studio
                  </h2>
                  <p className="text-xs text-slate-400">
                    Setelah disimpan, produk otomatis punya deskripsi lengkap &amp; langsung aktif di Mode 1 Produk tanpa pindah halaman.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWorkMode("single")}
                  className={copyBtn}
                >
                  ← Kembali ke Mode 1 Produk
                </button>
              </div>

              {newProdStatus && (
                <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
                  {newProdStatus}
                </p>
              )}

              <form onSubmit={handleStudioSaveNewProduct} className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className={labelClass}>1. Link Produk / Affiliate *</label>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const t = (await navigator.clipboard.readText()).trim();
                          if (t) {
                            setNewProdUrl(t);
                            void handleStudioExtractLink(t);
                          }
                        } catch {}
                      }}
                      className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
                    >
                      📋 Tempel Link
                    </button>
                  </div>
                  <input
                    type="url"
                    required
                    value={newProdUrl}
                    onChange={(e) => setNewProdUrl(e.target.value)}
                    onPaste={(e) => {
                      const p = e.clipboardData.getData("text");
                      if (p) setTimeout(() => void handleStudioExtractLink(p), 50);
                    }}
                    placeholder="https://s.shopee.co.id/... atau https://shopee.co.id/..."
                    className={fieldClass}
                  />
                  {newProdExtracting && (
                    <p className="text-xs text-amber-300">⏳ Sedang menarik info dari link...</p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className={labelClass}>2. Nama Produk *</label>
                    <input
                      type="text"
                      required
                      value={newProdName}
                      onChange={(e) => setNewProdName(e.target.value)}
                      placeholder="Ketik nama produk atau otomatis dari link..."
                      className={fieldClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className={labelClass}>Harga (Rp)</label>
                    <input
                      type="text"
                      value={newProdPrice}
                      onChange={(e) => setNewProdPrice(e.target.value)}
                      placeholder="Contoh: 35.000"
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className={labelClass}>Marketplace</label>
                    <input
                      type="text"
                      value={newProdMarketplace}
                      onChange={(e) => setNewProdMarketplace(e.target.value)}
                      className={fieldClass}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className={labelClass}>Kategori</label>
                    <input
                      type="text"
                      value={newProdCategory}
                      onChange={(e) => setNewProdCategory(e.target.value)}
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className={labelClass}>3. Foto Produk (Tampil Saat Link Disebar di WA)</label>
                    <label className="cursor-pointer rounded-lg bg-amber-400 px-3 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300">
                      {newProdUploading ? "Mengunggah..." : "📁 Unggah Foto"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleStudioNewImageUpload}
                        disabled={newProdUploading}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={newProdImage}
                    onChange={(e) => setNewProdImage(e.target.value)}
                    placeholder="Otomatis dari link atau klik Unggah Foto..."
                    className={fieldClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className={labelClass}>4. Deskripsi Jelas untuk Pembeli (Auto-Terisi Saat Simpan)</label>
                    <button
                      type="button"
                      disabled={!newProdName.trim()}
                      onClick={() =>
                        setNewProdDesc(
                          buildSmartDescription(
                            newProdName,
                            newProdCategory || "Umum",
                            newProdMarketplace || "Shopee",
                            parseRupiahInput(newProdPrice),
                            newProdDesc
                          )
                        )
                      }
                      className="text-[11px] font-bold text-indigo-300 hover:underline disabled:opacity-50"
                    >
                      ✨ Isi Deskripsi Otomatis Sekarang
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={newProdDesc}
                    onChange={(e) => setNewProdDesc(e.target.value)}
                    placeholder="Kosongkan untuk diisi otomatis saat simpan..."
                    className={fieldClass}
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={newProdSaving || newProdUploading}
                    className="rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg hover:from-amber-300 hover:to-amber-400 disabled:opacity-50"
                  >
                    {newProdSaving ? "Menyimpan..." : "✅ Simpan & Langsung Racik Promosi"}
                  </button>
                </div>
              </form>
            </section>
          ) : workMode === "multi" ? (
            <section className="space-y-5">
              <div className={cardClass}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Pilih Banyak Produk untuk 1-Klik Sebar
                    </h2>
                    <p className="text-xs text-slate-400">
                      Centang produk yang ingin digabungkan dalam satu daftar
                      rekomendasi siap tempel.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setMultiSelectedIds(products.map((p) => p.id))
                      }
                      className={copyBtn}
                    >
                      Pilih Semua ({products.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMultiSelectedIds([])}
                      className={copyBtn}
                    >
                      Kosongkan
                    </button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className={labelClass}>
                      Judul Koleksi / Hook Daftar
                    </label>
                    <input
                      type="text"
                      value={multiHeadline}
                      onChange={(e) => setMultiHeadline(e.target.value)}
                      placeholder="Contoh: 5 Perlengkapan Dapur Praktis di Bawah 50 Ribu"
                      className={fieldClass}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className={labelClass}>Status Link Daftar</label>
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-semibold text-emerald-300">
                      🔒 Menggunakan Link Asli Shopee / Marketplace Tersimpan
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={multiSearch}
                    onChange={(e) => setMultiSearch(e.target.value)}
                    placeholder="Cari nama produk atau kategori untuk dicentang..."
                    className={fieldClass}
                  />

                  <div className="grid max-h-80 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {filteredMultiProducts.map((item) => {
                      const checked = multiSelectedIds.includes(item.id);
                      const hasLink = Boolean(item.affiliate_url?.trim());
                      return (
                        <label
                          key={item.id}
                          className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition ${
                            checked
                              ? "border-emerald-400/50 bg-emerald-500/10"
                              : "border-slate-800 bg-slate-950/70 hover:border-slate-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleMultiProduct(item.id)}
                            className="mt-1 h-4 w-4 accent-emerald-400"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="truncate text-sm font-semibold text-slate-100">
                              {item.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                              <span>{item.marketplace || "Shopee"}</span>
                              {item.price && item.price > 0 ? (
                                <span className="font-semibold text-amber-300">
                                  Rp {item.price.toLocaleString("id-ID")}
                                </span>
                              ) : null}
                              {!hasLink && (
                                <span className="text-rose-300">
                                  (Link marketplace kosong)
                                </span>
                              )}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {multiGenerated ? (
                  <div className="space-y-3 border-t border-slate-800/80 pt-4">
                    <label className="block text-xs font-medium uppercase tracking-wider text-emerald-300">
                      Bagikan Koleksi ({multiSelectedProducts.length} Produk
                      Terpilih)
                    </label>
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                      <select
                        value={multiShareAction}
                        onChange={(e) =>
                          setMultiShareAction(
                            e.target.value as MultiShareAction
                          )
                        }
                        className={fieldClass}
                      >
                        {MULTI_SHARE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={executeMultiShareDropdown}
                        className="shrink-0 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-300"
                      >
                        {copiedKey === "multi-share"
                          ? "✓ Tersalin & Dibuka"
                          : "📤 Sebar Sekarang"}
                      </button>
                    </div>

                    {shareNotice && (
                      <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                        {shareNotice}
                      </p>
                    )}

                    <div className="space-y-2 pt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                          Pratinjau Daftar Siap Sebar (Polos Tanpa Asterisk)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            copyText("multi-preview", multiGenerated.plainWaCopy)
                          }
                          className={copyBtn}
                        >
                          {copiedKey === "multi-preview"
                            ? "✓ Tersalin"
                            : "Salin Teks Daftar"}
                        </button>
                      </div>
                      <pre className="whitespace-pre-wrap rounded-2xl border border-slate-800/80 bg-slate-950/80 p-4 font-sans text-xs leading-relaxed text-slate-200 sm:text-sm">
                        {multiGenerated.plainWaCopy}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <p className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-center text-xs text-slate-400">
                    Centang minimal 1 produk di atas untuk membuat paket sebar
                    otomatis.
                  </p>
                )}
              </div>
            </section>
          ) : !generated || !selected ? null : (
            <>
              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={!selected || aiGenerating}
                  onClick={handleGenerateWithGemini}
                  className="rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-amber-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:opacity-95 disabled:opacity-50"
                >
                  {aiGenerating
                    ? "⏳ Meracik dengan Gemini..."
                    : activeAi
                    ? "✨ Racik Ulang (Gemini AI)"
                    : "✨ Buat dengan Gemini AI"}
                </button>

                <button
                  type="button"
                  disabled={!generated}
                  onClick={() =>
                    generated && copyText("all", generated.fullPackage)
                  }
                  className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
                >
                  {copiedKey === "all" ? "✓ Paket Tersalin" : "Salin Paket"}
                </button>
              </div>

              <section className={cardClass}>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="relative space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className={labelClass}>Cari &amp; Pilih Produk ({products.length})</label>
                      {productDropdownOpen && (
                        <button
                          type="button"
                          onClick={() => setProductDropdownOpen(false)}
                          className="text-[11px] font-semibold text-amber-400 hover:underline"
                        >
                          Tutup
                        </button>
                      )}
                    </div>

                    <div className="relative">
                      <input
                        type="text"
                        value={productDropdownOpen ? productQuery : (selected?.name || productQuery)}
                        onFocus={() => {
                          setProductQuery("");
                          setProductDropdownOpen(true);
                        }}
                        onChange={(e) => {
                          setProductQuery(e.target.value);
                          if (!productDropdownOpen) setProductDropdownOpen(true);
                        }}
                        placeholder="Ketik nama produk untuk mencari..."
                        className={`${fieldClass} pr-16 font-semibold`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (productDropdownOpen) {
                            setProductDropdownOpen(false);
                          } else {
                            setProductQuery("");
                            setProductDropdownOpen(true);
                          }
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-slate-800"
                      >
                        {productDropdownOpen ? "✕" : "Cari"}
                      </button>
                    </div>

                    {productDropdownOpen && (
                      <div className="absolute left-0 right-0 z-30 mt-1 max-h-60 space-y-1 overflow-y-auto rounded-2xl border border-amber-400/40 bg-slate-950 p-2 shadow-2xl">
                        {filteredSingleProducts.length === 0 ? (
                          <p className="px-3 py-2.5 text-xs text-slate-400">
                            Produk &quot;{productQuery}&quot; tidak ditemukan.
                          </p>
                        ) : (
                          <>
                            {filteredSingleProducts.map((p) => {
                              const active = String(p.id) === selectedId;
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => {
                                    const nextId = String(p.id);
                                    setSelectedId(nextId);
                                    setProductQuery(p.name);
                                    setProductDropdownOpen(false);
                                    setIsCustomLinkEdited(false);
                                    setLinkNotice(null);
                                    setLinkError(null);
                                    setPriceInput(
                                      p.price && p.price > 0
                                        ? formatRupiahDigits(p.price)
                                        : ""
                                    );
                                    setPriceNotice(null);
                                    setPriceError(null);
                                    setPastedImageUrl("");
                                    setVideoRefUrl("");
                                    setCustomVisualPrompt("");
                                    setUploadedPreview(null);
                                    setAiError(null);
                                    setImageSavedMsg(null);
                                    setImageBroken(false);
                                    setImageLoading(true);
                                    setVideoRefreshKey((k) => k + 1);
                                  }}
                                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                                    active
                                      ? "bg-amber-400 text-slate-950"
                                      : "bg-slate-900/90 text-slate-100 hover:bg-slate-800"
                                  }`}
                                >
                                  <div className="min-w-0 pr-2">
                                    <p className="truncate">{p.name}</p>
                                    <p
                                      className={`text-[10px] font-normal ${
                                        active ? "text-slate-900" : "text-slate-400"
                                      }`}
                                    >
                                      {p.marketplace || "Shopee"}
                                      {p.price && p.price > 0
                                        ? ` • Rp ${p.price.toLocaleString("id-ID")}`
                                        : ""}
                                    </p>
                                  </div>
                                  {active && <span className="shrink-0">✓</span>}
                                </button>
                              );
                            })}
                            {products.length > 8 && (
                              <p className="px-2 pt-1 text-center text-[10px] text-slate-400">
                                Menampilkan maks. 8 hasil teratas — ketik kata kunci lebih spesifik untuk menyaring.
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className={labelClass}>Gaya Promosi</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "problem-solution", label: "Masalah & Solusi" },
                        { id: "promo-urgency", label: "Promo & Harga" },
                        { id: "honest-review", label: "Catatan Singkat" },
                        { id: "short-video", label: "Video / TikTok" },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setAngle(item.id as PromoAngle);
                            setCustomVisualPrompt("");
                            setAiError(null);
                          }}
                          className={`rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                            angle === item.id
                              ? "bg-amber-400 text-slate-950"
                              : "border border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className={labelClass}>Kanal Link Utama</label>
                    <div className="flex flex-wrap gap-1.5">
                      {CHANNELS.map((c) => (
                        <button
                          key={c.key}
                          type="button"
                          onClick={() => {
                            setChannel(c.key);
                            setIsCustomLinkEdited(false);
                          }}
                          className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                            channel === c.key
                              ? "bg-amber-400 text-slate-950"
                              : "border border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <span>🔒 Link Terkunci Asli Marketplace + Tercatat Otomatis di KAU</span>
                  </div>
                  {!hasDirectMarketplaceLink && (
                    <span className="text-[11px] font-medium text-amber-300">
                      ⚠️ Tempel link Shopee di kolom Link Aktif lalu klik Simpan Link
                    </span>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className={labelClass}>
                      Harga Produk Marketplace (Rp)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={priceInput}
                        onChange={(e) => {
                          setPriceInput(e.target.value);
                          setPriceError(null);
                        }}
                        onBlur={() => {
                          if (numericPrice > 0) {
                            setPriceInput(formatRupiahDigits(numericPrice));
                          }
                        }}
                        placeholder="Contoh: 45.079 atau Rp 45.079"
                        className={fieldClass}
                      />
                      <button
                        type="button"
                        onClick={handlePastePriceFromClipboard}
                        className="shrink-0 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-400/40 hover:bg-slate-800"
                      >
                        Tempel
                      </button>
                      <button
                        type="button"
                        disabled={savingPrice}
                        onClick={handleSavePrice}
                        className="shrink-0 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
                      >
                        {savingPrice ? "Menyimpan..." : "Simpan Harga"}
                      </button>
                    </div>
                    {numericPrice > 0 && (
                      <p className="text-[11px] text-slate-400">
                        Format tampil:{" "}
                        <span className="font-semibold text-amber-300">
                          Rp {numericPrice.toLocaleString("id-ID")}
                        </span>
                      </p>
                    )}
                    {priceError && (
                      <p className="text-xs text-rose-300">{priceError}</p>
                    )}
                    {priceNotice && (
                      <p className="text-xs text-emerald-300">{priceNotice}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className={labelClass}>
                      Catatan Tambahan / Fokus (Opsional)
                    </label>
                    <input
                      type="text"
                      value={customNote}
                      onChange={(e) => setCustomNote(e.target.value)}
                      placeholder="Contoh: warna putih, 6 mata pisau stainless, port USB-C"
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-300">
                    <input
                      type="checkbox"
                      checked={disclosure}
                      onChange={(e) => setDisclosure(e.target.checked)}
                      className="h-4 w-4 accent-amber-400"
                    />
                    Tambahkan keterangan &quot;Tautan afiliasi&quot; di caption
                  </label>

                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                      generated.isAiPowered
                        ? "border border-indigo-400/30 bg-indigo-500/15 text-indigo-200"
                        : "border border-slate-700 bg-slate-900 text-slate-400"
                    }`}
                  >
                    {generated.isAiPowered
                      ? "✨ Mode: Racikan Gemini AI"
                      : "⚡ Mode: Template Cepat Bawaan"}
                  </span>
                </div>

                {/* Kolom Link Aktif Bisa Diedit & Disimpan Sebelum Disebar */}
                <div className="space-y-2 border-t border-slate-800/80 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                      Link Aktif (Bisa Diedit &amp; Disimpan Sebelum Disebar)
                    </label>
                    {isCustomLinkEdited && (
                      <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                        Link Kustom Aktif
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                    <input
                      type="url"
                      value={editableLink}
                      onChange={(e) => {
                        setEditableLink(e.target.value);
                        setIsCustomLinkEdited(true);
                        setLinkError(null);
                      }}
                      placeholder={`${shareBase}/go/5-blender-mini-shopee?src=${channel}`}
                      className={fieldClass}
                    />
                    <button
                      type="button"
                      onClick={handlePasteLinkFromClipboard}
                      className="shrink-0 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-400/40 hover:bg-slate-800"
                    >
                      Tempel
                    </button>
                    <button
                      type="button"
                      disabled={savingLink}
                      onClick={handleSaveEditedLink}
                      className="shrink-0 rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
                    >
                      {savingLink ? "Menyimpan..." : "💾 Simpan Link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText("link", activeLink)}
                      className="shrink-0 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
                    >
                      {copiedKey === "link" ? "✓ Tersalin" : "Salin Link"}
                    </button>
                    {isCustomLinkEdited && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomLinkEdited(false);
                          setEditableLink(computedDefaultLink);
                          setLinkNotice("↺ Dikembalikan ke link otomatis.");
                          setTimeout(() => setLinkNotice(null), 2500);
                        }}
                        className="shrink-0 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  {linkError && (
                    <p className="text-xs text-rose-300">{linkError}</p>
                  )}
                  {linkNotice && (
                    <p className="text-xs text-emerald-300">{linkNotice}</p>
                  )}
                </div>

                {/* Dropdown Bagikan Ringkas */}
                <div className="space-y-2.5 border-t border-slate-800/80 pt-4">
                  <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                    Bagikan ke Status WA, Kontak WA, FB, IG &amp; TikTok
                  </label>
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <div className="grid flex-1 grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {SINGLE_SHARE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setSingleShareAction(opt.value)}
                          className={`rounded-xl px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                            singleShareAction === opt.value
                              ? "bg-emerald-400 text-slate-950 shadow-sm"
                              : "border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={executeSingleShareDropdown}
                      className="shrink-0 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-300"
                    >
                      {copiedKey === "wa-status" ||
                      copiedKey === "fb" ||
                      copiedKey === "ig" ||
                      copiedKey === "tiktok" ||
                      copiedKey === "single-share"
                        ? "✓ Disalin & Dibuka"
                        : "📤 Bagikan Sekarang"}
                    </button>
                  </div>
                  {shareNotice && (
                    <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                      {shareNotice}
                    </p>
                  )}
                </div>
              </section>

              <section className="grid gap-4">
                <div className={cardClass}>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-300">
                      Hook Pembuka
                    </h2>
                    <button
                      type="button"
                      onClick={() => copyText("hook", generated.hook)}
                      className={copyBtn}
                    >
                      {copiedKey === "hook" ? "✓ Tersalin" : "Salin Hook"}
                    </button>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-200">
                    {generated.hook}
                  </p>
                </div>

                <div className={cardClass}>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
                      Teks Status WA Polos (Tanpa Asterisk)
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        copyText("wa-status-box", generated.waStatusCopy)
                      }
                      className={copyBtn}
                    >
                      {copiedKey === "wa-status-box"
                        ? "✓ Tersalin"
                        : "Salin Status WA"}
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-2xl border border-slate-800/80 bg-slate-950/80 p-4 font-sans text-xs leading-relaxed text-slate-200 sm:text-sm">
                    {generated.waStatusCopy}
                  </pre>
                </div>

                <div className={cardClass}>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-sky-300">
                      Caption Lengkap + Link Aktif
                    </h2>
                    <button
                      type="button"
                      onClick={() => copyText("caption", generated.caption)}
                      className={copyBtn}
                    >
                      {copiedKey === "caption" ? "✓ Tersalin" : "Salin Caption"}
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-2xl border border-slate-800/80 bg-slate-950/80 p-4 font-sans text-xs leading-relaxed text-slate-200 sm:text-sm">
                    {generated.caption}
                  </pre>
                </div>

                <div className={cardClass}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setWorkMode("add")}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  false
                    ? "bg-amber-400 text-slate-950 shadow"
                    : "border border-amber-400/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                }`}
              >
                ➕ Tambah Produk Baru
              </button>
                      <button
                        type="button"
                        onClick={() => setMediaMode("image")}
                        className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                          mediaMode === "image"
                            ? "bg-sky-500 text-slate-950"
                            : "border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-900"
                        }`}
                      >
                        🖼️ Foto Produk
                      </button>
                      <button
                        type="button"
                        onClick={() => setMediaMode("video")}
                        className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                          mediaMode === "video"
                            ? "bg-amber-400 text-slate-950"
                            : "border border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-900"
                        }`}
                      >
                        🎬 Video Produk Terkait
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                      >
                        📁 Upload File
                      </button>
                      <button
                        type="button"
                        onClick={handleRegenerateImage}
                        className={copyBtn}
                      >
                        🔄 Variasi AI
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText("prompt", generated.visualPrompt)}
                        className={copyBtn}
                      >
                        {copiedKey === "prompt" ? "✓ Tersalin" : "Salin Prompt"}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-2xl border border-amber-500/25 bg-amber-950/15 p-3.5">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300">
                      🎥 Sisipkan Link Video Produk (Shopee Video / TikTok / YouTube)
                    </label>
                    <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                      <input
                        type="url"
                        value={videoRefUrl}
                        onChange={(e) => setVideoRefUrl(e.target.value)}
                        placeholder="Tempel link video produk terkait di sini (opsional)..."
                        className={fieldClass}
                      />
                      <button
                        type="button"
                        onClick={handlePasteVideoUrlFromClipboard}
                        className="shrink-0 rounded-xl border border-amber-400/40 bg-amber-500/20 px-3.5 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/30"
                      >
                        Tempel
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          copyText("video-link", generated.activeVideoLink)
                        }
                        className={`${copyBtn} shrink-0`}
                      >
                        {copiedKey === "video-link"
                          ? "✓ Tersalin"
                          : "Salin Link Video"}
                      </button>
                      {videoRefUrl && (
                        <button
                          type="button"
                          onClick={() => setVideoRefUrl("")}
                          className="shrink-0 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>

                  {mediaMode === "image" ? (
                    <div className="grid gap-5 md:grid-cols-[260px_1fr] md:items-start">
                      <div className="space-y-2.5">
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => void handlePasteFromClipboard()}
                          onPaste={(e) => {
                            const items = e.clipboardData?.items;
                            if (!items) return;
                            for (let i = 0; i < items.length; i++) {
                              if (items[i].type.startsWith("image/")) {
                                const f = items[i].getAsFile();
                                if (f) {
                                  e.preventDefault();
                                  void applyPastedImageFileToStudio(f);
                                }
                                break;
                              }
                            }
                          }}
                          title="Klik kotak ini atau tekan Ctrl+V untuk menempel gambar langsung"
                          className="group relative aspect-square w-full cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed border-sky-500/50 bg-slate-950 transition hover:border-amber-400 focus:border-amber-400 focus:outline-none"
                        >
                          {imageLoading && !imageBroken && generated.activeImageUrl && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/85 p-4 text-center text-xs text-slate-400">
                              <span className="animate-pulse text-xl">🖼️</span>
                              <span>Memuat pratinjau gambar...</span>
                            </div>
                          )}
                          {generated.activeImageUrl && !imageBroken ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={generated.activeImageUrl}
                                alt={selected.name}
                                onLoad={() => setImageLoading(false)}
                                onError={() => {
                                  setImageLoading(false);
                                  setImageBroken(true);
                                }}
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute inset-x-0 bottom-0 bg-slate-950/85 py-1.5 text-center text-[11px] font-semibold text-sky-300 opacity-0 transition group-hover:opacity-100">
                                Klik / Ctrl+V untuk tempel gambar baru
                              </span>
                            </>
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-xs text-slate-400">
                              <span className="text-2xl">📋</span>
                              <span className="font-semibold text-sky-300">
                                Klik di sini atau tekan Ctrl+V untuk Tempel Gambar
                              </span>
                              <span className="text-[11px] text-slate-500">
                                Gambar otomatis siap dijadikan foto produk
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col gap-2">
                          <button
                            type="button"
                            disabled={savingImage || imageBroken}
                            onClick={handleSaveImageToProduct}
                            className="w-full rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
                          >
                            {savingImage
                              ? "Menyimpan..."
                              : "💾 Jadikan Foto Produk Ini"}
                          </button>
                          <a
                            href={generated.activeImageUrl}
                            download={`${selected.name
                              .toLowerCase()
                              .replace(/\s+/g, "-")}.jpg`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-center text-xs font-medium text-slate-200 transition hover:border-sky-400/40 hover:bg-slate-900"
                          >
                            Buka Gambar Asli ↗
                          </a>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="space-y-1.5 rounded-2xl border border-sky-500/25 bg-sky-950/20 p-3.5">
                          <label className="block text-xs font-semibold uppercase tracking-wider text-sky-300">
                            🔗 Tempel Alamat Gambar (Tanpa Download)
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="url"
                              value={pastedImageUrl}
                              onChange={(e) =>
                                handlePastedUrlChange(e.target.value)
                              }
                              placeholder="Klik kanan foto produk di Shopee/Google → Salin alamat gambar → Tempel di sini..."
                              className={fieldClass}
                            />
                            <button
                              type="button"
                              onClick={handlePasteFromClipboard}
                              className="shrink-0 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3.5 py-2 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/30"
                            >
                              Tempel
                            </button>
                            {pastedImageUrl && (
                              <button
                                type="button"
                                onClick={() => handlePastedUrlChange("")}
                                className="shrink-0 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        </div>

                        {imageSavedMsg && (
                          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
                            {imageSavedMsg}
                          </div>
                        )}

                        <div className="space-y-1.5">
                          <label className={labelClass}>
                            Prompt Visual AI (Opsional)
                          </label>
                          <textarea
                            rows={3}
                            value={customVisualPrompt}
                            onChange={(e) => {
                              setPastedImageUrl("");
                              setCustomVisualPrompt(e.target.value);
                            }}
                            className="w-full rounded-2xl border border-slate-800/80 bg-slate-950/80 p-3.5 font-mono text-xs leading-relaxed text-slate-200 focus:border-sky-400/60 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          value={videoKeyword}
                          onChange={(e) => setVideoKeyword(e.target.value)}
                          placeholder={`Kata kunci tambahan (default: "${selected.name} review demo")...`}
                          className={fieldClass}
                        />
                        <div className="flex shrink-0 gap-2">
                          <button
                            type="button"
                            onClick={() => setVideoRefreshKey((k) => k + 1)}
                            className={copyBtn}
                          >
                            🔄 Muat Ulang Video
                          </button>
                          <a
                            href={youtubeSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-300"
                          >
                            Buka di YouTube ↗
                          </a>
                        </div>
                      </div>

                      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
                        <iframe
                          key={videoEmbedUrl}
                          title={`Video produk ${selected.name}`}
                          src={videoEmbedUrl}
                          className="aspect-video w-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>

                      <p className="text-xs text-slate-400">
                        Gunakan video referensi di atas untuk melihat cara pakai
                        produk sebelum merekam konten Shopee Video / TikTok atau
                        menempelkan tautan videonya di kolom atas.
                      </p>
                    </div>
                  )}
                </div>
              </section>
            </>
          )}
        </main>
      </div>
    </AuthGuard>
  );
}




