"use client";

import { cleanPlainShareUrl } from "../../src/lib/sanitize-url";
import { OG_IMAGE_VERSION } from "../../src/lib/og-config";
import { MobileSelect } from "@/src/components/MobileSelect";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "../../src/lib/supabase";
import { authorizedFetch } from "../../src/lib/auth-fetch";
import AuthGuard from "../../src/components/AuthGuard";
import ControlNav from "../../src/components/ControlNav";
import OnboardingChecklist from "@/src/components/OnboardingChecklist";
import {
  useShareTracker,
  type ShareChannel,
  type ShareFilterMode,
} from "@/src/lib/share-tracker";
import {
  ShareStatusBadge,
  UnsharedNoticeBanner,
} from "@/src/components/UnsharedNoticeBanner";
import WaStatusQueueModal, {
  type WaQueueSourceItem,
} from "@/src/components/WaStatusQueueModal";
import {
  buildSingleProductWaStatus,
  WA_STATUS_HARD_LIMIT,
} from "@/src/lib/wa-status";

type Product = {
  id: number;
  name: string;
  category: string | null;
  marketplace: string | null;
  demand_level: string | null;
  status: string | null;
  click_count: number | null;
  description: string | null;
  image_url: string | null;
  commission_note: string | null;
  price?: number | null;
  commission_rate?: number | null;
  affiliate_url: string | null;
  created_at: string | null;
  ai_hook?: string | null;
  ai_description?: string | null;
  ai_caption?: string | null;
  ai_updated_at?: string | null;
};

const SOURCES = [
  { key: "wa", label: "WhatsApp" },
  { key: "tiktok", label: "TikTok" },
  { key: "ig", label: "Instagram" },
  { key: "fb", label: "Facebook" },
  { key: "tg", label: "Telegram" },
  { key: "", label: "Tanpa sumber" },
];

const DEMAND_LABEL: Record<string, string> = {
  high: "Laris Tinggi",
  medium: "Permintaan Sedang",
  low: "Riset Awal",
};

const DEMAND_STYLE: Record<string, string> = {
  high: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  medium: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  low: "border-slate-600/40 bg-slate-500/10 text-slate-300",
};

const DEMAND_ORDER: Record<string, number> = { high: 3, medium: 2, low: 1 };

function getMarketplaceButtonStyle(marketplace?: string | null): {
  background: string;
  color: string;
  border: string;
} {
  const mp = (marketplace || "shopee").trim().toLowerCase();
  if (mp.includes("tokopedia")) {
    return {
      background: "linear-gradient(135deg, #03ac0e 0%, #028a0b 100%)",
      color: "#ffffff",
      border: "1px solid #027a0a",
    };
  }
  if (mp.includes("shopee")) {
    return {
      background: "linear-gradient(135deg, #ff7a00 0%, #e65c00 100%)",
      color: "#ffffff",
      border: "1px solid #cc5200",
    };
  }
  if (mp.includes("tiktok")) {
    return {
      background: "linear-gradient(135deg, #18181b 0%, #09090b 100%)",
      color: "#ffffff",
      border: "1px solid #fe2c55",
    };
  }
  if (mp.includes("lazada")) {
    return {
      background: "linear-gradient(135deg, #1d4ed8 0%, #0f146d 100%)",
      color: "#ffffff",
      border: "1px solid #1e3a8a",
    };
  }
  if (mp.includes("blibli")) {
    return {
      background: "linear-gradient(135deg, #0095da 0%, #0072a8 100%)",
      color: "#ffffff",
      border: "1px solid #006696",
    };
  }
  if (mp.includes("bukalapak")) {
    return {
      background: "linear-gradient(135deg, #e31e52 0%, #b91541 100%)",
      color: "#ffffff",
      border: "1px solid #9f1239",
    };
  }
  return {
    background: "linear-gradient(135deg, #d97706 0%, #b45309 100%)",
    color: "#ffffff",
    border: "1px solid #92400e",
  };
}

function getMarketplaceBadgeClass(marketplace?: string | null): string {
  const mp = (marketplace || "").trim().toLowerCase();
  if (mp.includes("tokopedia")) {
    return "border border-emerald-500/35 bg-emerald-500/15 text-emerald-300 font-semibold";
  }
  if (mp.includes("shopee")) {
    return "border border-orange-500/45 bg-orange-500/15 text-orange-500 font-semibold";
  }
  if (mp.includes("tiktok")) {
    return "border border-rose-500/35 bg-rose-500/15 text-rose-300 font-semibold";
  }
  if (mp.includes("lazada") || mp.includes("blibli")) {
    return "border border-blue-500/35 bg-blue-500/15 text-blue-300 font-semibold";
  }
  return "border border-slate-600/40 bg-slate-500/10 text-slate-300";
}

const fieldClass =
  "w-full rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition focus:border-amber-400/60 focus:outline-none";

function sourceToChannel(src: string): ShareChannel {
  switch (src) {
    case "tiktok":
      return "tiktok";
    case "ig":
      return "ig";
    case "fb":
      return "fb";
    case "tg":
      return "tg";
    case "wa":
    default:
      return "wa_status";
  }
}

function toQueueItem(p: Product): WaQueueSourceItem {
  return {
    id: p.id,
    name: p.name,
    description: p.ai_description?.trim() || p.description || null,
    affiliate_url: p.affiliate_url,
    image_url: p.image_url,
    marketplace: p.marketplace,
    price: p.price ?? null,
  };
}

function imageSrc(url?: string | null): string | null {
  if (!url) return null;
  const t = url.trim();
  if (!t) return null;
  if (
    t.startsWith("/") ||
    t.startsWith("data:image/") ||
    /^https?:\/\//i.test(t)
  ) {
    return t;
  }
  return `https://${t}`;
}

function Thumb({ url, name }: { url: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  const src = imageSrc(url);
  if (!src || broken) {
    return (
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 text-2xl opacity-70">
        {"\u{1F6CD}\uFE0F"}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={name}
      loading="lazy"
      onError={() => setBroken(true)}
      className="h-16 w-16 shrink-0 rounded-2xl border border-slate-800 bg-slate-900 object-cover"
    />
  );
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [hasTelegramConnected, setHasTelegramConnected] = useState(false);
  const [shareScopeKey, setShareScopeKey] = useState<string>("default");

  const [search, setSearch] = useState("");
  const [marketplaceFilter, setMarketplaceFilter] = useState("all");
  const [demandFilter, setDemandFilter] = useState("all");
  const [shareFilter, setShareFilter] = useState<ShareFilterMode>("all");
  const [sort, setSort] = useState("newest");
  const [source, setSource] = useState("wa");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [showSelectedPanel, setShowSelectedPanel] = useState(false);
  const [checkingLinks, setCheckingLinks] = useState(false);
  const [linkStatuses, setLinkStatuses] = useState<
    Record<
      number,
      { status: "ok" | "broken" | "restricted" | "timeout"; message: string }
    >
  >({});
  const [queueSession, setQueueSession] = useState<{
    sessionId: number;
    items: WaQueueSourceItem[];
  } | null>(null);

  const {
    shareMap,
    isHydrated,
    getRecord,
    markShared,
    markManyShared,
    unmarkShared,
    resetAll,
  } = useShareTracker(shareScopeKey);

  function flash(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2800);
  }

  function openQueue(list: Product[]) {
    const queueable = list.map((item) => toQueueItem(item));
    if (queueable.length === 0) return;
    setQueueSession((prev) => ({
      sessionId: (prev?.sessionId ?? 0) + 1,
      items: queueable,
    }));
  }

  async function handleCheckAllLinks() {
    const validProducts = products.filter((p) => p.affiliate_url?.trim());
    if (validProducts.length === 0) {
      flash("Belum ada produk dengan link affiliate untuk dicek.");
      return;
    }
    setCheckingLinks(true);
    const nextMap: Record<
      number,
      { status: "ok" | "broken" | "restricted" | "timeout"; message: string }
    > = {};

    for (let i = 0; i < validProducts.length; i += 10) {
      const batch = validProducts.slice(i, i + 10).map((p) => ({
        id: p.id,
        url: p.affiliate_url || "",
      }));
      try {
        const res = await authorizedFetch("/api/check-links", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ links: batch }),
        });
        const data = await res.json();
        if (data?.ok && Array.isArray(data.results)) {
          for (const r of data.results) {
            nextMap[r.id] = { status: r.status, message: r.message };
          }
        }
      } catch {
        // lanjut ke batch berikutnya
      }
    }

    setLinkStatuses(nextMap);
    setCheckingLinks(false);
    const brokenCount = Object.values(nextMap).filter(
      (s) => s.status === "broken"
    ).length;
    flash(
      brokenCount > 0
        ? `Selesai cek! Ditemukan ${brokenCount} link bermasalah/404.`
        : "Selesai cek! Tidak ada link 404 yang ditemukan."
    );
  }

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, name, category, marketplace, demand_level, status, click_count, description, image_url, commission_note, price, commission_rate, affiliate_url, created_at, ai_hook, ai_description, ai_caption, ai_updated_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMsg(`Gagal memuat produk: ${error.message}`);
      setProducts([]);
    } else {
      setProducts((data as Product[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Ambil user_id untuk isolasi tracker share & cek koneksi Telegram
  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id;
      if (!uid || !mounted) return;
      setShareScopeKey(uid);
      const { data: settings } = await supabase
        .from("user_settings")
        .select("telegram_chat_id")
        .eq("user_id", uid)
        .maybeSingle();
      if (mounted) {
        setHasTelegramConnected(Boolean(settings?.telegram_chat_id));
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Realtime refresh listener
  useEffect(() => {
    const handleRefresh = () => {
      void load();
    };
    window.addEventListener("kau-refresh-products", handleRefresh);

    const channel = supabase
      .channel("kau-products-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        () => {
          window.dispatchEvent(new Event("kau-refresh-products"));
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "clicks" },
        () => {
          window.dispatchEvent(new Event("kau-refresh-products"));
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener("kau-refresh-products", handleRefresh);
      void supabase.removeChannel(channel);
    };
  }, [load]);

  function toggleSelectProduct(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAllVisible() {
    const visibleIds = visible.map((p) => p.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  }

  async function copyMultiSelected(mode: "package" | "links") {
    const chosen = products.filter((p) => selectedIds.includes(p.id));
    if (chosen.length === 0) return;

    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://kau-affiliate-center.vercel.app";
    const srcParam = encodeURIComponent(source || "wa");

    const lines = chosen.map((p, idx) => {
      const targetUrl = `${origin}/go/${p.id}?src=${srcParam}`;
      if (mode === "links") {
        return `${idx + 1}. ${p.name}\n${targetUrl}`;
      }
      const desc = p.description?.trim() ? `\n   ${p.description.trim()}` : "";
      return `${idx + 1}. *${p.name}* (${p.marketplace || "Shopee"})${desc}\n   \u{1F449} ${targetUrl}`;
    });

    const header =
      mode === "package"
        ? `\u{1F525} *Rekomendasi Produk Pilihan Hari Ini (${chosen.length} Item):*\n\n`
        : "";
    const finalText = header + lines.join("\n\n");
    const chosenIds = chosen.map((p) => p.id);
    const channel = sourceToChannel(source);

    try {
      await navigator.clipboard.writeText(finalText);
      markManyShared(chosenIds, channel);
      if (
        mode === "package" &&
        source === "wa" &&
        finalText.length > WA_STATUS_HARD_LIMIT
      ) {
        flash(
          `Teks gabungan ${finalText.length} karakter (>${WA_STATUS_HARD_LIMIT} batas Status WA). Pakai "Antre Status WA 1-per-1" agar tidak terpotong!`
        );
      } else {
        flash(
          `${chosen.length} produk terpilih berhasil disalin & ditandai Sudah Di-share.`
        );
      }
    } catch {
      const fallback = window.prompt("Salin daftar produk terpilih:", finalText);
      if (fallback !== null) {
        markManyShared(chosenIds, channel);
      }
    }
  }

  async function copyTrackedPreviewLink(p: Product) {
    const rawLink = (p.affiliate_url || "").trim();
    if (!rawLink) {
      flash("Link affiliate belum diisi. Klik Edit untuk menambahkannya.");
      return;
    }
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://kau-affiliate-center.vercel.app";
    const srcParam = encodeURIComponent(source || "wa");
    const trackedUrl = `${origin}/go/${p.id}?src=${srcParam}`;
    const channel = sourceToChannel(source);
    try {
      await navigator.clipboard.writeText(cleanPlainShareUrl(trackedUrl));
      markShared(p.id, channel);
      flash(
        `Link ${p.marketplace || "Shopee"} (/go/ + lacak klik) "${p.name}" tersalin & ditandai Sudah Di-share!`
      );
    } catch {
      const fallback = window.prompt("Salin link pantau ini:", trackedUrl);
      if (fallback !== null) markShared(p.id, channel);
    }
  }

  async function copyDirectLink(p: Product) {
    const link = (p.affiliate_url || "").trim();
    if (!link) {
      flash("Link affiliate belum diisi. Klik Edit untuk menambahkannya.");
      return;
    }
    const channel = sourceToChannel(source);
    try {
      await navigator.clipboard.writeText(cleanPlainShareUrl(link));
      markShared(p.id, channel);
      flash(
        `Link mentah ${p.marketplace || "Shopee"} tersalin (tanpa pelacakan klik).`
      );
    } catch {
      const fallback = window.prompt("Salin link ini:", link);
      if (fallback !== null) markShared(p.id, channel);
    }
  }

  async function copyReadyPackage(p: Product) {
    const link = (p.affiliate_url || "").trim();
    if (!link) {
      flash("Link affiliate belum diisi. Klik Edit untuk menambahkannya.");
      return;
    }
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://kau-affiliate-center.vercel.app";
    const trackedUrl = `${origin}/go/${p.id}?src=${encodeURIComponent(source || "wa")}`;
    const channel = sourceToChannel(source);

    const descRaw = (
      p.ai_caption?.trim() ||
      p.ai_description?.trim() ||
      p.description?.trim() ||
      ""
    );

    const text =
      source === "wa"
        ? buildSingleProductWaStatus({
            id: String(p.id),
            title: p.ai_hook?.trim() || p.name,
            price:
              p.price && p.price > 0
                ? "Rp" + new Intl.NumberFormat("id-ID").format(p.price)
                : undefined,
            shortDesc: descRaw || undefined,
            goUrl: trackedUrl,
            marketplaceLabel: p.marketplace?.trim()
              ? `${p.marketplace.trim()} (Resmi)`
              : "Shopee (Resmi)",
          }).text
        : `${
            p.ai_hook?.trim() ||
            `Rekomendasi ${p.marketplace || "Shopee"}: ${p.name}`
          }\n\n${descRaw}\n\nLihat foto & harga promonya:\n${trackedUrl}`;

    try {
      await navigator.clipboard.writeText(text);
      markShared(p.id, channel);
      flash(
        source === "wa"
          ? `Draf WA "${p.name}" (link /go/ + lacak klik) tersalin (${text.length}/${WA_STATUS_HARD_LIMIT} karakter) & ditandai Sudah Di-share!`
          : `Paket WA/Sosmed "${p.name}" berhasil disalin & ditandai Sudah Di-share!`
      );
    } catch {
      const fallback = window.prompt("Salin paket promosi ini:", text);
      if (fallback !== null) markShared(p.id, channel);
    }
  }

  async function shareProductCard(p: Product) {
    const rawLink = (p.affiliate_url || "").trim();
    if (!rawLink) {
      flash("Link affiliate belum diisi. Klik Edit untuk menambahkannya.");
      return;
    }
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://kau-affiliate-center.vercel.app";
    const srcParam = encodeURIComponent(source || "wa");
    const trackedUrl = cleanPlainShareUrl(`${origin}/go/${p.id}?src=${srcParam}`);
    const ogUrl = `${origin}/go/og/${p.id}.png?v=${OG_IMAGE_VERSION}`;
    const channel = sourceToChannel(source);

    const descRaw = (
      p.ai_caption?.trim() ||
      p.ai_description?.trim() ||
      p.description?.trim() ||
      ""
    );

    const shareText =
      source === "wa"
        ? buildSingleProductWaStatus({
            id: String(p.id),
            title: p.ai_hook?.trim() || p.name,
            price:
              p.price && p.price > 0
                ? "Rp" + new Intl.NumberFormat("id-ID").format(p.price)
                : undefined,
            shortDesc: descRaw || undefined,
            goUrl: trackedUrl,
            marketplaceLabel: p.marketplace?.trim()
              ? `${p.marketplace.trim()} (Resmi)`
              : "Shopee (Resmi)",
          }).text
        : `${p.ai_hook?.trim() || `Rekomendasi ${p.marketplace || "Shopee"}: ${p.name}`}${descRaw ? `\n\n${descRaw}` : ""}\n\nLihat foto & harga promonya:\n${trackedUrl}`;

    flash(`Menyiapkan kartu OG v${OG_IMAGE_VERSION} untuk "${p.name}"...`);

    let blob: Blob | null = null;
    try {
      const res = await fetch(ogUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      blob = await res.blob();
    } catch {
      blob = null;
    }

    if (blob && blob.size > 0) {
      const fileName = `kartu-produk-${p.id}.png`;
      const file = new File([blob], fileName, {
        type: blob.type || "image/png",
      });
      try {
        if (
          typeof navigator !== "undefined" &&
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] }) &&
          typeof navigator.share === "function"
        ) {
          await navigator.share({
            files: [file],
            text: shareText,
          });
          markShared(p.id, channel);
          flash(`Kartu OG + link "${p.name}" berhasil dibagikan & ditandai Sudah Di-share!`);
          return;
        }
      } catch (err) {
        const errName =
          err && typeof err === "object" && "name" in err
            ? String((err as { name?: unknown }).name || "")
            : "";
        if (errName === "AbortError") {
          return;
        }
      }

      let copied = false;
      try {
        await navigator.clipboard.writeText(shareText);
        copied = true;
      } catch {
        copied = false;
      }
      try {
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
      } catch {
        window.open(ogUrl, "_blank", "noopener,noreferrer");
      }
      markShared(p.id, channel);
      flash(
        copied
          ? `Kartu PNG "${p.name}" terunduh & teks tersalin — siap kirim ke WA!`
          : `Kartu PNG "${p.name}" terunduh (salin teks lewat tombol Draf WA).`
      );
      return;
    }

    try {
      await navigator.clipboard.writeText(shareText);
      markShared(p.id, channel);
      flash(`Gambar gagal dimuat, namun teks + link "${p.name}" sudah tersalin.`);
    } catch {
      window.prompt("Salin teks promosi ini:", shareText);
    }
  }

  async function handleDelete(p: Product) {
    const ok = window.confirm(
      `Hapus produk "${p.name}"? Tindakan ini tidak bisa dibatalkan.`
    );
    if (!ok) return;

    setDeletingId(p.id);
    setErrorMsg(null);
    const { error } = await supabase.from("products").delete().eq("id", p.id);
    setDeletingId(null);

    if (error) {
      setErrorMsg(
        `Gagal menghapus produk: ${error.message}. Jika produk sudah punya riwayat klik, ubah statusnya menjadi inactive lewat Edit.`
      );
      return;
    }
    setSelectedIds((prev) => prev.filter((id) => id !== p.id));
    flash("Produk dihapus.");
    load();
  }

  const availableMarketplaces = useMemo(() => {
    const set = new Set<string>([
      "Shopee",
      "Tokopedia",
      "TikTok Shop",
      "Lazada",
    ]);
    products.forEach((p) => {
      if (p.marketplace?.trim()) set.add(p.marketplace.trim());
    });
    return Array.from(set);
  }, [products]);

  const stats = useMemo(
    () => ({
      total: products.length,
      active: products.filter((p) => (p.status ?? "active") === "active").length,
      clicks: products.reduce((sum, p) => sum + (p.click_count ?? 0), 0),
    }),
    [products]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = products.filter((p) => {
      if (
        marketplaceFilter !== "all" &&
        (p.marketplace || "").toLowerCase() !== marketplaceFilter.toLowerCase()
      ) {
        return false;
      }
      if (demandFilter !== "all" && p.demand_level !== demandFilter) {
        return false;
      }
      const isItemShared = Boolean(shareMap[String(p.id)]);
      if (isHydrated && shareFilter === "unshared" && isItemShared) {
        return false;
      }
      if (isHydrated && shareFilter === "shared" && !isItemShared) {
        return false;
      }
      if (!q) return true;
      return [p.name, p.category, p.marketplace, p.description]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });

    list = [...list].sort((a, b) => {
      switch (sort) {
        case "clicks":
          return (b.click_count ?? 0) - (a.click_count ?? 0);
        case "demand":
          return (
            (DEMAND_ORDER[b.demand_level ?? ""] ?? 0) -
            (DEMAND_ORDER[a.demand_level ?? ""] ?? 0)
          );
        case "name":
          return a.name.localeCompare(b.name);
        default:
          return (
            new Date(b.created_at ?? 0).getTime() -
            new Date(a.created_at ?? 0).getTime()
          );
      }
    });
    return list;
  }, [
    products,
    search,
    marketplaceFilter,
    demandFilter,
    shareFilter,
    shareMap,
    isHydrated,
    sort,
  ]);

  const unsharedVisibleIds = useMemo(
    () =>
      isHydrated
        ? visible.filter((p) => !shareMap[String(p.id)]).map((p) => p.id)
        : [],
    [visible, shareMap, isHydrated]
  );

  const selectedProducts = useMemo(
    () => products.filter((p) => selectedIds.includes(p.id)),
    [products, selectedIds]
  );

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#05070f] text-slate-100">
        <ControlNav />
        <main className="mx-auto max-w-5xl space-y-7 px-4 py-8 pb-36 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div className="space-y-2">
              <span className="inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
                Katalog Produk Multi-Marketplace
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Daftar Produk
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-slate-400">
                Kelola produk Shopee, Tokopedia, maupun marketplace lain — tandai status share otomatis dan kirim multi-select lewat Antrean Status WA 1-per-1 (aman {"\u2264"} {WA_STATUS_HARD_LIMIT} karakter).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/products/bulk"
                className="rounded-xl border border-indigo-500/40 bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-500"
              >
                {"\u26A1 Bulk Import (10 Link)"}
              </Link>

              <button
                type="button"
                disabled={checkingLinks}
                onClick={() => void handleCheckAllLinks()}
                className="rounded-xl border border-emerald-500/40 bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-50"
              >
                {checkingLinks
                  ? "\u23F3 Mengecek Link..."
                  : "\u{1F50D} Cek Link Aktif"}
              </button>

              <Link
                href="/products/new"
                className="rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-sm transition hover:from-amber-300 hover:to-amber-400"
              >
                + Tambah 1 Produk
              </Link>
            </div>
          </div>

          <OnboardingChecklist
            productCount={products.length}
            hasTelegramConnected={hasTelegramConnected}
            bioUrl="/bio"
          />

          {/* Banner Notifikasi Produk yang Belum Di-share */}
          <UnsharedNoticeBanner
            products={products}
            shareMap={shareMap}
            isHydrated={isHydrated}
            filterMode={shareFilter}
            onFilterChange={setShareFilter}
            onSelectUnsharedProduct={(prod) => openQueue([prod])}
            onQueueUnshared={(list) => openQueue(list)}
            onResetAll={resetAll}
          />

          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {[
              { label: "Total Produk", value: stats.total, color: "#0f172a" },
              {
                label: "Produk Aktif",
                value: stats.active,
                color: "#059669",
              },
              {
                label: "Total Klik",
                value: stats.clicks,
                color: "#d97706",
              },
            ].map((s) => (
              <div
                key={s.label}
                style={{ backgroundColor: "#ffffff", borderColor: "#cbd5e1" }}
                className="rounded-2xl border p-4 shadow-sm sm:p-5"
              >
                <p
                  style={{ color: "#475569" }}
                  className="text-[11px] font-semibold uppercase tracking-wider sm:text-xs"
                >
                  {s.label}
                </p>
                <p
                  style={{ color: s.color }}
                  className="mt-1 text-2xl font-bold sm:text-3xl"
                >
                  {s.value.toLocaleString("id-ID")}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari produk..."
              className={fieldClass}
            />
            <MobileSelect
              value={marketplaceFilter}
              onChange={setMarketplaceFilter}
              placeholder="Pilih Marketplace"
              options={[
                { value: "all", label: "Semua Marketplace" },
                ...availableMarketplaces.map((mp) => ({ value: mp, label: mp })),
              ]}
            />
            <MobileSelect
              value={demandFilter}
              onChange={setDemandFilter}
              placeholder="Pilih Tingkat Laris"
              options={[
                { value: "all", label: "Semua Tingkat Laris" },
                { value: "high", label: "Laris Tinggi" },
                { value: "medium", label: "Permintaan Sedang" },
                { value: "low", label: "Riset Awal" },
              ]}
            />
            <MobileSelect
              value={sort}
              onChange={setSort}
              placeholder="Urutkan Produk"
              options={[
                { value: "newest", label: "Urutan: Terbaru" },
                { value: "clicks", label: "Urutan: Klik Terbanyak" },
                { value: "name", label: "Urutan: Nama A-Z" },
              ]}
            />
            <MobileSelect
              value={source}
              onChange={setSource}
              placeholder="Link untuk Platform"
              options={SOURCES.map((s) => ({
                value: s.key,
                label: `Untuk: ${s.label}`,
              }))}
            />
          </div>

          {errorMsg && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {errorMsg}
            </div>
          )}
          {notice && (
            <div className="break-words rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              {notice}
            </div>
          )}

          {loading ? (
            <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
              Memuat produk...
            </div>
          ) : visible.length === 0 ? (
            <div className="rounded-3xl border border-slate-800/80 bg-slate-900/50 p-10 text-center">
              <p className="font-semibold text-white">
                {products.length === 0
                  ? "Belum ada produk"
                  : shareFilter === "unshared"
                    ? "Mantap! Semua link produk sudah di-share"
                    : "Tidak ada produk yang cocok"}
              </p>
              <p className="mt-2 text-sm text-slate-400">
                {products.length === 0
                  ? "Klik + Tambah 1 Produk untuk memulai."
                  : shareFilter !== "all"
                    ? "Ubah filter status share ke Semua untuk melihat seluruh katalog."
                    : "Coba kata kunci atau filter lain."}
              </p>
              {shareFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => setShareFilter("all")}
                  className="mt-4 rounded-xl bg-slate-700 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-600"
                >
                  Tampilkan Semua Produk
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-2.5 text-xs">
                <button
                  type="button"
                  onClick={toggleSelectAllVisible}
                  className="inline-flex items-center gap-2 font-semibold text-amber-300 hover:text-amber-200"
                >
                  <input
                    type="checkbox"
                    readOnly
                    checked={
                      visible.length > 0 &&
                      visible.every((p) => selectedIds.includes(p.id))
                    }
                    className="h-4 w-4 rounded border-slate-600 accent-amber-400"
                  />
                  <span>
                    {visible.length > 0 &&
                    visible.every((p) => selectedIds.includes(p.id))
                      ? `Uncheck Yang Tampil (${visible.length})`
                      : `Pilih Semua yang Tampil (${visible.length} produk)`}
                  </span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {unsharedVisibleIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedIds(unsharedVisibleIds)}
                      className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 font-semibold text-amber-200 transition hover:bg-amber-500/20"
                    >
                      {`Pilih Belum Di-share (${unsharedVisibleIds.length})`}
                    </button>
                  )}

                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIds([]);
                        setShowSelectedPanel(false);
                      }}
                      style={{ backgroundColor: "#e11d48", color: "#ffffff", borderColor: "#be123c" }} className="rounded-lg border px-3 py-1.5 font-semibold shadow-sm transition hover:brightness-110"
                    >
                      {`\u2715 Uncheck Semua (${selectedIds.length})`}
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {visible.map((p) => {
                  const demand = p.demand_level ?? "";
                  const active = (p.status ?? "active") === "active";
                  const noLink = !p.affiliate_url?.trim();
                  const isChecked = selectedIds.includes(p.id);
                  const shareRecord = isHydrated ? getRecord(p.id) : null;

                  return (
                    <article
                      key={p.id}
                      className={`rounded-3xl border bg-gradient-to-b from-slate-900/70 to-slate-950/80 p-4 transition sm:p-5 ${
                        isChecked
                          ? "border-emerald-400/60 shadow-lg shadow-emerald-500/10"
                          : isHydrated && !shareRecord
                            ? "border-amber-400/40 hover:border-amber-400/60"
                            : "border-slate-800/80 hover:border-amber-400/20"
                      }`}
                    >
                      <div className="flex gap-3 sm:gap-4">
                        <div className="pt-1">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectProduct(p.id)}
                            aria-label={`Pilih ${p.name}`}
                            className="h-5 w-5 cursor-pointer rounded border-slate-600 accent-amber-400"
                          />
                        </div>

                        <Thumb url={p.image_url} name={p.name} />

                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            {isHydrated && (
                              <ShareStatusBadge
                                record={shareRecord}
                                onToggle={() =>
                                  shareRecord
                                    ? unmarkShared(p.id)
                                    : markShared(p.id, sourceToChannel(source))
                                }
                              />
                            )}
                            {p.ai_hook && (
                              <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-1 font-medium text-indigo-300">
                                {"\u2728 AI Ready"}
                              </span>
                            )}
                            {p.category && (
                              <span className="rounded-full bg-slate-800 px-2.5 py-1 text-slate-200">
                                {p.category}
                              </span>
                            )}
                            {p.marketplace && (
                              <span
                                className={`rounded-full px-2.5 py-1 ${getMarketplaceBadgeClass(
                                  p.marketplace
                                )}`}
                              >
                                {p.marketplace}
                              </span>
                            )}
                            {linkStatuses[p.id] && (
                              <span
                                className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                                  linkStatuses[p.id].status === "ok"
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : linkStatuses[p.id].status === "broken"
                                      ? "bg-rose-500/20 text-rose-300"
                                      : "bg-amber-500/20 text-amber-300"
                                }`}
                              >
                                {linkStatuses[p.id].status === "ok"
                                  ? "\u2705 Aktif"
                                  : linkStatuses[p.id].status === "broken"
                                    ? `\u26A0\uFE0F ${linkStatuses[p.id].message}`
                                    : `\u2139\uFE0F ${linkStatuses[p.id].message}`}
                              </span>
                            )}
                            {DEMAND_LABEL[demand] && (
                              <span
                                className={`rounded-full border px-2.5 py-1 ${
                                  DEMAND_STYLE[demand] ?? ""
                                }`}
                              >
                                {DEMAND_LABEL[demand]}
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2.5 py-1 ${
                                active
                                  ? "bg-emerald-500/10 text-emerald-300"
                                  : "bg-rose-500/10 text-rose-300"
                              }`}
                            >
                              {active ? "Aktif" : "Nonaktif"}
                            </span>
                            <span className="font-semibold text-amber-400">
                              {(p.click_count ?? 0).toLocaleString("id-ID")} klik
                            </span>
                          </div>

                          <h2 className="break-words text-base font-semibold text-white sm:text-lg">
                            {p.name}
                          </h2>

                          {p.description && (
                            <p className="line-clamp-2 break-words text-sm text-slate-400">
                              {p.description}
                            </p>
                          )}

                          {(() => {
                            const rate = Number(p.commission_rate ?? 0);
                            const price = Number(p.price ?? 0);
                            if (rate > 0) {
                              const est =
                                price > 0
                                  ? ` (~Rp ${Math.round(
                                      (price * rate) / 100
                                    ).toLocaleString("id-ID")}/item)`
                                  : "";
                              return (
                                <p className="text-xs font-semibold text-amber-400">
                                  {`\u{1F4B0} Komisi ${rate}%${est}`}
                                </p>
                              );
                            }
                            if (p.commission_note) {
                              return (
                                <p className="text-xs font-semibold text-amber-400">
                                  {`\u{1F4B0} ${p.commission_note}`}
                                </p>
                              );
                            }
                            return (
                              <p className="text-xs text-slate-500">
                                {"\u26A0\uFE0F Komisi % belum diisi (klik Edit)"}
                              </p>
                            );
                          })()}
                          {noLink && (
                            <p className="text-xs text-rose-300">
                              {"\u26A0\uFE0F Link affiliate belum diisi. Klik Edit untuk menambahkannya."}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-4">
                        <button
                          type="button"
                          onClick={() => void copyTrackedPreviewLink(p)}
                          title={`Salin link pelacak /go/ (${p.marketplace || "Shopee"}) agar klik tercatat & kartu OG siap`}
                          style={getMarketplaceButtonStyle(p.marketplace)}
                          className="rounded-xl px-3.5 py-2 text-xs font-bold shadow-sm transition hover:brightness-110 active:scale-[0.99]"
                        >
                          {`Salin link (${p.marketplace || "Shopee"} + Lacak)`}
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyReadyPackage(p)}
                          title={
                            source === "wa"
                              ? `Salin Draf Status WA (otomatis aman <= ${WA_STATUS_HARD_LIMIT} karakter & link tetap utuh)`
                              : "Salin paket promosi siap posting"
                          }
                          className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                        >
                          {source === "wa"
                            ? "\u26A1 Salin Draf WA"
                            : "\u26A1 Salin Paket Sosmed"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void shareProductCard(p)}
                          title={`Bagikan langsung gambar kartu OG v${OG_IMAGE_VERSION} + caption /go/ (optimal di HP & anti-throttle WA)`}
                          className="rounded-xl border border-amber-500/45 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 active:scale-[0.99]"
                        >
                          {"\u{1F4E4} Gambar + Link"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyDirectLink(p)}
                          title="Salin link mentah toko langsung (tanpa pelacakan klik)"
                          className="rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-400 transition hover:border-amber-500/40 hover:text-amber-300"
                        >
                          {"\u{1F517} Link Mentah Toko"}
                        </button>
                        <Link
                          href={`/products/edit/${p.id}`}
                          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-400/40 hover:bg-slate-900"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          disabled={deletingId === p.id}
                          className="ml-auto rounded-xl border border-slate-800 px-4 py-2 text-xs font-medium text-rose-300 transition hover:border-rose-500/30 hover:bg-rose-500/10 disabled:opacity-50"
                        >
                          {deletingId === p.id ? "Menghapus..." : "Hapus"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </main>

        {selectedIds.length > 0 && (
          <div className="fixed bottom-4 left-1/2 z-40 w-[94%] max-w-3xl -translate-x-1/2 rounded-2xl border border-amber-400/50 bg-slate-950/95 p-3.5 shadow-2xl shadow-black/80 backdrop-blur">
            {showSelectedPanel && (
              <div className="mb-3 space-y-2 border-b border-white/10 pb-3">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-amber-200">
                    {"Klik \u2715 pada produk untuk uncheck 1-per-1:"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSelectedPanel(false)}
                    className="font-semibold text-slate-400 hover:text-white"
                  >
                    Tutup daftar
                  </button>
                </div>
                <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                  {selectedProducts.slice(0, 16).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        const next = selectedIds.filter((id) => id !== item.id);
                        setSelectedIds(next);
                        if (next.length === 0) setShowSelectedPanel(false);
                      }}
                      title={`Uncheck ${item.name}`}
                      className="inline-flex max-w-[210px] items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-100 transition hover:border-rose-400/60 hover:bg-rose-500/15 hover:text-rose-200"
                    >
                      <span className="truncate">{item.name}</span>
                      <span className="shrink-0 font-bold text-rose-300">{"\u2715"}</span>
                    </button>
                  ))}
                  {selectedProducts.length > 16 && (
                    <span className="rounded-lg bg-white/10 px-2 py-1 text-[11px] text-slate-300">
                      {`+${selectedProducts.length - 16} lainnya`}
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                <p className="font-bold text-amber-300">
                  {`\u2705 ${selectedIds.length} Produk Dipilih`}
                </p>
                <p className="text-[11px] text-slate-400">
                  Kirim 1-per-1 agar tidak terpotong batas 700 karakter WA
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openQueue(selectedProducts)}
                  className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  {`\u{1F680} Antre Status WA (${selectedIds.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => void copyMultiSelected("package")}
                  className="rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:from-amber-300 hover:to-amber-400"
                >
                  {"\u26A1 Gabung Teks"}
                </button>
                <button
                  type="button"
                  onClick={() => void copyMultiSelected("links")}
                  className="rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25"
                >
                  {"\u{1F517} Link Saja"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSelectedPanel((v) => !v)}
                  className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                >
                  {showSelectedPanel ? "Tutup \u25BC" : `Atur (${selectedIds.length}) \u25B2`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedIds([]);
                    setShowSelectedPanel(false);
                  }}
                  style={{ backgroundColor: "#e11d48", color: "#ffffff", borderColor: "#be123c" }}
                  className="rounded-xl border px-3 py-2 text-xs font-bold shadow-sm transition hover:brightness-110 active:scale-[0.99]"
                >
                  {"\u2715 Uncheck Semua"}
                </button>
              </div>
            </div>
          </div>
        )}

        {queueSession && (
          <WaStatusQueueModal
            key={queueSession.sessionId}
            items={queueSession.items}
            scopeKey={shareScopeKey}
            defaultLinkMode="track"
            onClose={() => setQueueSession(null)}
          />
        )}
      </div>
    </AuthGuard>
  );
}