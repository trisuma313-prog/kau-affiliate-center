"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../src/lib/supabase";

type NicheType =
  | "otomotif"
  | "kuliner"
  | "gadget"
  | "edukasi"
  | "skincare"
  | "umum";

type PostMode = "quote" | "reply_hijack" | "utas_wa" | "random";
type QueueStatus = "ready" | "paused" | "scheduled";

interface ManagedAccount {
  id: string;
  platform: "Threads" | "WhatsApp" | "Facebook Pro";
  handle: string;
  niche: NicheType;
  dailyTarget: number;
  active: boolean;
}

interface ProductItem {
  id: number;
  name: string;
  price?: number | null;
  marketplace: string | null;
  affiliate_url?: string | null;
  image_url?: string | null;
  click_count: number | null;
}

interface QueueEntry {
  productId: number;
  status: QueueStatus;
  niche: NicheType;
  mode: PostMode;
  slotWib: string;
}

const NICHE_LABELS: Record<NicheType, { label: string; icon: string; tone: string }> = {
  otomotif: {
    label: "Otomotif & Bengkel",
    icon: "🏍️",
    tone: "bahasa anak motor/bengkel yang jujur, teknis ringan, dan to-the-point",
  },
  kuliner: {
    label: "Kuliner & Dapur",
    icon: "🍳",
    tone: "bahasa hangat pecinta masak & jajanan rumahan yang bikin ngiler",
  },
  gadget: {
    label: "Gadget & Kreator",
    icon: "📱",
    tone: "bahasa praktis kreator konten yang suka alat ringkas & hemat waktu",
  },
  edukasi: {
    label: "Edukasi & Keluarga",
    icon: "📚",
    tone: "bahasa ramah orang tua & guru yang peduli manfaat nyata",
  },
  skincare: {
    label: "Skincare & Perawatan",
    icon: "✨",
    tone: "bahasa review jujur pemakaian harian tanpa klaim berlebihan",
  },
  umum: {
    label: "Kebutuhan Harian",
    icon: "🛍️",
    tone: "bahasa obrolan teman sehari-hari yang natural dan tidak memaksa",
  },
};

const PRIME_TIME_SLOTS = [
  "08:00 WIB",
  "09:48 WIB",
  "12:48 WIB",
  "15:48 WIB",
  "19:30 WIB",
  "20:48 WIB",
];

function detectNicheFromName(name: string): NicheType {
  const low = name.toLowerCase();
  if (/motor|oli|karbu|helm|jas hujan|lampu|bengkel|gl|mio|matic/.test(low)) {
    return "otomotif";
  }
  if (/dapur|bumbu|kopi|masak|wajan|toples|makanan|minuman|blender/.test(low)) {
    return "kuliner";
  }
  if (/printer|kabel|tripod|mic|gimbal|hp|charger|powerbank|usb|laptop/.test(low)) {
    return "gadget";
  }
  if (/buku|anak|belajar|paud|sekolah|pensil|mewarnai|edukasi/.test(low)) {
    return "edukasi";
  }
  if (/serum|sabun|skincare|wajah|sunscreen|parfum|body/.test(low)) {
    return "skincare";
  }
  return "umum";
}

function buildSmartCaption(
  product: ProductItem,
  niche: NicheType,
  mode: PostMode,
  smartUrl: string,
  accountHandle?: string
): string {
  const resolvedMode: Exclude<PostMode, "random"> =
    mode === "random"
      ? (["quote", "reply_hijack", "utas_wa"][product.id % 3] as Exclude<PostMode, "random">)
      : mode;

  const priceText =
    product.price && product.price > 0
      ? `Harganya juga masih ramah di kantong (sekitar Rp ${Number(product.price).toLocaleString("id-ID")}).`
      : "Lagi ada promo potongan harga di toko resminya.";

  const tagByNiche: Record<NicheType, string> = {
    otomotif: "Buat yang sering di jalan atau ngoprek harian, ini kepakai banget.",
    kuliner: "Urusan dapur dan stok rumah jadi jauh lebih rapi dan sat-set.",
    gadget: "Bikin kerjaan konten & aktivitas harian jauh lebih praktis tanpa ribet.",
    edukasi: "Cocok banget buat nemenin aktivitas belajar dan produktivitas di rumah.",
    skincare: "Dipakai rutin tiap hari hasilnya kerasa bersih dan nyaman.",
    umum: "Salah satu barang kecil yang ternyata kepakai banget setiap hari.",
  };

  if (resolvedMode === "quote") {
    return [
      `Setuju banget sama utas ini! ${tagByNiche[niche]}`,
      `Kebetulan kemarin aku juga baru pakai ${product.name} dan hasilnya sesuai ekspektasi. ${priceText}`,
      `Kalau ada yang lagi nyari barang serupa, kemarin aku ambil dari link resmi Shopee ini biar aman: ${smartUrl}`,
      accountHandle ? `— Rekomendasi pilihan ${accountHandle}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  if (resolvedMode === "reply_hijack") {
    return [
      `Izin nimbrung kak, kalau boleh saran coba cek ${product.name}. ${tagByNiche[niche]}`,
      `${priceText} Detail & ulasan pembelinya bisa langsung dilihat di Shopee lewat sini: ${smartUrl}`,
    ].join("\n");
  }

  return [
    `Rekomendasi Hari Ini: ${product.name}`,
    `${tagByNiche[niche]} ${priceText}`,
    `Cek stok & promo Shopee hari ini di sini: ${smartUrl}`,
  ].join("\n\n");
}

export default function KauAutoPilotStudioPage() {
  const [origin, setOrigin] = useState("https://kau-affiliate-center.vercel.app");
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [accounts, setAccounts] = useState<ManagedAccount[]>([
    {
      id: "acc-1",
      platform: "Threads",
      handle: "@aslirekomended",
      niche: "umum",
      dailyTarget: 6,
      active: true,
    },
    {
      id: "acc-2",
      platform: "Threads",
      handle: "@otomotifharian",
      niche: "otomotif",
      dailyTarget: 5,
      active: true,
    },
    {
      id: "acc-3",
      platform: "WhatsApp",
      handle: "Status WA Utama MAS KU",
      niche: "edukasi",
      dailyTarget: 4,
      active: true,
    },
  ]);

  const [newPlatform, setNewPlatform] = useState<"Threads" | "WhatsApp" | "Facebook Pro">("Threads");
  const [newHandle, setNewHandle] = useState("");
  const [newNiche, setNewNiche] = useState<NicheType>("gadget");
  const [newTarget, setNewTarget] = useState(5);

  const [bulkRawText, setBulkRawText] = useState("");
  const [bulkStatusMsg, setBulkStatusMsg] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  const [queueMap, setQueueMap] = useState<Record<number, QueueEntry>>({});
  const [selectedAccountId, setSelectedAccountId] = useState<string>("acc-1");
  const [globalMode, setGlobalMode] = useState<PostMode>("random");
  const [minDelayMin, setMinDelayMin] = useState(30);
  const [maxDelayMin, setMaxDelayMin] = useState(60);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"bank" | "bulk" | "accounts">("bank");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
      const savedAcc = localStorage.getItem("kau_autopilot_accounts");
      if (savedAcc) {
        try {
          setAccounts(JSON.parse(savedAcc));
        } catch {
          // ignore
        }
      }
      const savedQueue = localStorage.getItem("kau_autopilot_queue");
      if (savedQueue) {
        try {
          setQueueMap(JSON.parse(savedQueue));
        } catch {
          // ignore
        }
      }
    }
    void fetchProducts();
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("kau_autopilot_accounts", JSON.stringify(accounts));
    }
  }, [accounts]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("kau_autopilot_queue", JSON.stringify(queueMap));
    }
  }, [queueMap]);

  async function fetchProducts() {
    setLoadingProducts(true);
    const { data } = await supabase
      .from("products")
      .select("id, name, price, marketplace, affiliate_url, image_url, click_count")
      .order("id", { ascending: false });

    if (data) {
      const list = data as ProductItem[];
      setProducts(list);
      setQueueMap((prev) => {
        const next = { ...prev };
        list.forEach((p, idx) => {
          if (!next[p.id]) {
            next[p.id] = {
              productId: p.id,
              status: "ready",
              niche: detectNicheFromName(p.name),
              mode: "random",
              slotWib: PRIME_TIME_SLOTS[idx % PRIME_TIME_SLOTS.length],
            };
          }
        });
        return next;
      });
    }
    setLoadingProducts(false);
  }

  function handleAddAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!newHandle.trim()) return;
    const created: ManagedAccount = {
      id: `acc-${Date.now()}`,
      platform: newPlatform,
      handle: newHandle.trim(),
      niche: newNiche,
      dailyTarget: Math.max(1, Math.min(30, newTarget)),
      active: true,
    };
    setAccounts((prev) => [...prev, created]);
    setSelectedAccountId(created.id);
    setNewHandle("");
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    let combined = bulkRawText ? bulkRawText + "\n" : "";
    for (let i = 0; i < files.length; i++) {
      const text = await files[i].text();
      combined += text + "\n";
    }
    setBulkRawText(combined.trim());
    setBulkStatusMsg(
      `✅ ${files.length} file berhasil dibaca! Periksa daftar di bawah lalu klik "Impor ke Bank Produk".`
    );
  }

  async function handleBulkImport() {
    const lines = bulkRawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setBulkStatusMsg("⚠️ Tempelkan daftar produk atau unggah file .txt / .csv terlebih dahulu.");
      return;
    }

    setIsImporting(true);
    setBulkStatusMsg(null);

    const parsedRows: {
      name: string;
      price: number | null;
      marketplace: string;
      affiliate_url: string;
    }[] = [];

    for (const line of lines) {
      const urlMatch = line.match(/https?:\/\/[^\s,;|]+/i);
      if (!urlMatch) continue;
      const url = urlMatch[0].trim();

      const parts = line
        .split(/\t|\||;|,/)
        .map((s) => s.trim())
        .filter((s) => s && !s.startsWith("http"));

      let name = parts[0] || "";
      let price: number | null = null;

      for (const part of parts) {
        const num = Number(part.replace(/[^0-9]/g, ""));
        if (num >= 1000 && num <= 500000000 && !price) {
          price = num;
        } else if (part.length > name.length) {
          name = part;
        }
      }

      if (!name) {
        name = `Produk Pilihan Shopee #${parsedRows.length + 1}`;
      }

      parsedRows.push({
        name: name.slice(0, 140),
        price,
        marketplace: "Shopee",
        affiliate_url: url,
      });
    }

    if (parsedRows.length === 0) {
      setIsImporting(false);
      setBulkStatusMsg(
        "⚠️ Tidak ditemukan tautan http/https yang valid. Format didukung: Nama Produk | Harga | Link Shopee"
      );
      return;
    }

    const { data: userData } = await supabase.auth.getUser();
    const payload = parsedRows.map((r) => ({
      ...r,
      user_id: userData.user?.id ?? undefined,
    }));

    const { error } = await supabase.from("products").insert(payload);

    if (error) {
      // Fallback jika kolom user_id tidak ada pada skema tabel products
      const { error: fallbackErr } = await supabase.from("products").insert(parsedRows);
      if (fallbackErr) {
        setIsImporting(false);
        setBulkStatusMsg(`❌ Gagal menyimpan ke database: ${fallbackErr.message}`);
        return;
      }
    }

    setIsImporting(false);
    setBulkRawText("");
    setBulkStatusMsg(
      `🚀 Sukses mengimpor ${parsedRows.length} produk sekaligus ke Bank Produk KAU Center & membungkusnya menjadi link pintar /go/!`
    );
    await fetchProducts();
    setActiveTab("bank");
  }

  function toggleProductStatus(productId: number) {
    setQueueMap((prev) => {
      const curr = prev[productId] || {
        productId,
        status: "ready" as QueueStatus,
        niche: "umum" as NicheType,
        mode: "random" as PostMode,
        slotWib: PRIME_TIME_SLOTS[0],
      };
      const nextStatus: QueueStatus =
        curr.status === "ready"
          ? "paused"
          : curr.status === "paused"
          ? "scheduled"
          : "ready";
      return {
        ...prev,
        [productId]: { ...curr, status: nextStatus },
      };
    });
  }

  function updateProductField<K extends keyof QueueEntry>(
    productId: number,
    key: K,
    value: QueueEntry[K]
  ) {
    setQueueMap((prev) => {
      const curr = prev[productId] || {
        productId,
        status: "ready" as QueueStatus,
        niche: "umum" as NicheType,
        mode: "random" as PostMode,
        slotWib: PRIME_TIME_SLOTS[0],
      };
      return {
        ...prev,
        [productId]: { ...curr, [key]: value },
      };
    });
  }

  async function copyCaption(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      window.prompt("Salin naskah siap posting:", text);
    }
  }

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) || accounts[0],
    [accounts, selectedAccountId]
  );

  const readyCount = useMemo(
    () =>
      products.filter((p) => (queueMap[p.id]?.status || "ready") === "ready")
        .length,
    [products, queueMap]
  );

  const scheduledCount = useMemo(
    () =>
      products.filter((p) => queueMap[p.id]?.status === "scheduled").length,
    [products, queueMap]
  );

  const totalClicks = useMemo(
    () => products.reduce((acc, p) => acc + (Number(p.click_count) || 0), 0),
    [products]
  );

  return (
    <main className="min-h-screen bg-[#040711] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-amber-500/20 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 font-extrabold text-slate-950 shadow-lg shadow-amber-500/25">
              ⚡
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-white sm:text-base">
                  KAU Auto-Pilot &amp; Bank Produk Studio
                </h1>
                <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  Smart /go/ + Anti-Spam
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Sekali setting, distribusi terjadwal ke Threads, Status WA &amp; Facebook Pro
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <a
              href="/office"
              className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-bold text-amber-200 transition hover:bg-amber-500/25"
            >
              🏢 KAU Tower 3D
            </a>
            <a
              href="/products"
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 hover:border-amber-400/50"
            >
              Control Center
            </a>
            <a
              href="/"
              className="rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-1.5 font-medium text-slate-400 hover:text-white"
            >
              Katalog Publik
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Ringkasan KPI Mesin Auto-Pilot */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Bank Produk Aktif
            </p>
            <p className="mt-1 text-2xl font-extrabold text-white">
              {products.length}{" "}
              <span className="text-xs font-normal text-emerald-400">
                ({readyCount} Ready)
              </span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Antrean Terjadwal
            </p>
            <p className="mt-1 text-2xl font-extrabold text-amber-300">
              {scheduledCount}{" "}
              <span className="text-xs font-normal text-slate-400">
                Slot Prime-Time
              </span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Akun &amp; Kanal Terkunci
            </p>
            <p className="mt-1 text-2xl font-extrabold text-cyan-300">
              {accounts.filter((a) => a.active).length}{" "}
              <span className="text-xs font-normal text-slate-400">
                Akun Multi-Niche
              </span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Total Klik Link /go/
            </p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-400">
              {totalClicks}{" "}
              <span className="text-xs font-normal text-slate-400">
                Trafik Terlacak
              </span>
            </p>
          </div>
        </div>

        {/* Panel Pengaturan Ritme & Profil Akun Aktif */}
        <div className="rounded-3xl border border-amber-500/25 bg-slate-900/80 p-5 shadow-xl">
          <div className="grid gap-4 md:grid-cols-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-300">
                1. Akun Promosi Aktif
              </label>
              <select
                value={selectedAccount?.id || ""}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    [{acc.platform}] {acc.handle} ({NICHE_LABELS[acc.niche].label})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                2. Strategi Distribusi Anti-Spam
              </label>
              <select
                value={globalMode}
                onChange={(e) => setGlobalMode(e.target.value as PostMode)}
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="random">🎲 Random Otomatis (Paling Aman)</option>
                <option value="quote">💬 Quote Post Viral (Senjata Utama)</option>
                <option value="reply_hijack">🎯 Reply-Hijack Utas Ramai</option>
                <option value="utas_wa">📱 Utas Mandiri / Status WA</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                3. Jeda Aman Antar-Posting (Menit)
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={minDelayMin}
                  onChange={(e) => setMinDelayMin(Number(e.target.value) || 30)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <span className="text-xs text-slate-400">s/d</span>
                <input
                  type="number"
                  min={10}
                  max={360}
                  value={maxDelayMin}
                  onChange={(e) => setMaxDelayMin(Number(e.target.value) || 60)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-fuchsia-300">
                4. Slot Prime-Time WIB
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {PRIME_TIME_SLOTS.slice(0, 4).map((slot) => (
                  <span
                    key={slot}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-semibold text-slate-300"
                  >
                    {slot.replace(" WIB", "")}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Navigasi 3 Tab Utama */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("bank")}
            className={`rounded-xl px-4 py-2 font-bold transition ${
              activeTab === "bank"
                ? "bg-amber-400 text-slate-950"
                : "border border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
            }`}
          >
            📦 Bank Produk &amp; Generator 3 Gaya Konten ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bulk")}
            className={`rounded-xl px-4 py-2 font-bold transition ${
              activeTab === "bulk"
                ? "bg-emerald-400 text-slate-950"
                : "border border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
            }`}
          >
            📥 Bulk Upload .TXT / .CSV (Impor Massal)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("accounts")}
            className={`rounded-xl px-4 py-2 font-bold transition ${
              activeTab === "accounts"
                ? "bg-cyan-400 text-slate-950"
                : "border border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
            }`}
          >
            👤 Multi-Akun &amp; Kunci Niche ({accounts.length})
          </button>
        </div>

        {/* TAB 1: BANK PRODUK & GENERATOR KONTEN */}
        {activeTab === "bank" && (
          <div className="space-y-4">
            {loadingProducts ? (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center text-xs text-slate-400">
                ⏳ Memuat Bank Produk dari Supabase...
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center">
                <p className="text-sm font-bold text-white">
                  Bank Produk Masih Kosong
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Klik tab <strong>Bulk Upload .TXT / .CSV</strong> untuk memasukkan puluhan tautan Shopee Affiliate sekaligus.
                </p>
              </div>
            ) : (
              products.map((prod) => {
                const q = queueMap[prod.id] || {
                  productId: prod.id,
                  status: "ready" as QueueStatus,
                  niche: detectNicheFromName(prod.name),
                  mode: globalMode,
                  slotWib: PRIME_TIME_SLOTS[0],
                };
                const smartUrl = `${origin}/go/${prod.id}`;
                const generatedCaption = buildSmartCaption(
                  prod,
                  q.niche,
                  globalMode === "random" ? q.mode : globalMode,
                  smartUrl,
                  selectedAccount?.handle
                );
                const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(
                  generatedCaption
                )}`;
                const threadsShareHref = `https://www.threads.net/intent/post?text=${encodeURIComponent(
                  generatedCaption
                )}`;

                return (
                  <div
                    key={prod.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 transition hover:border-amber-500/35"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            #{prod.id}
                          </span>
                          <h3 className="text-sm font-bold text-white">
                            {prod.name}
                          </h3>
                          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            {Number(prod.click_count) || 0} Klik
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">
                          Link Pintar Terlacak:{" "}
                          <span className="font-mono text-amber-200">
                            {smartUrl}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <select
                          value={q.niche}
                          onChange={(e) =>
                            updateProductField(
                              prod.id,
                              "niche",
                              e.target.value as NicheType
                            )
                          }
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-200"
                        >
                          {Object.entries(NICHE_LABELS).map(([k, val]) => (
                            <option key={k} value={k}>
                              {val.icon} {val.label}
                            </option>
                          ))}
                        </select>

                        <select
                          value={q.slotWib}
                          onChange={(e) =>
                            updateProductField(prod.id, "slotWib", e.target.value)
                          }
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-cyan-200"
                        >
                          {PRIME_TIME_SLOTS.map((s) => (
                            <option key={s} value={s}>
                              🕒 {s}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => toggleProductStatus(prod.id)}
                          className={`rounded-lg px-3 py-1 text-[11px] font-bold transition ${
                            q.status === "ready"
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                              : q.status === "scheduled"
                              ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                              : "bg-slate-800 text-slate-400 border border-slate-700"
                          }`}
                        >
                          {q.status === "ready"
                            ? "✅ Ready"
                            : q.status === "scheduled"
                            ? "⏰ Terjadwal"
                            : "⏸️ Jeda"}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid gap-3 lg:grid-cols-12">
                      <div className="lg:col-span-8">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Naskah Natural Siap Posting ({selectedAccount?.handle}):
                        </p>
                        <pre className="mt-1 whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950/90 p-3 font-sans text-xs leading-relaxed text-slate-200">
                          {generatedCaption}
                        </pre>
                      </div>

                      <div className="flex flex-col justify-center gap-2 lg:col-span-4">
                        <button
                          type="button"
                          onClick={() =>
                            void copyCaption(`cap-${prod.id}`, generatedCaption)
                          }
                          className="w-full rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
                        >
                          {copiedId === `cap-${prod.id}`
                            ? "✅ Naskah & Link Tersalin!"
                            : "📋 Salin Naskah Siap Tempel"}
                        </button>

                        <a
                          href={threadsShareHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-center text-xs font-semibold text-white transition hover:border-amber-400/50"
                        >
                          🧵 Posting Langsung ke Threads →
                        </a>

                        <a
                          href={whatsappShareHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-center text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                        >
                          💬 Kirim ke WhatsApp / Status →
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: BULK UPLOAD .TXT / .CSV */}
        {activeTab === "bulk" && (
          <div className="rounded-3xl border border-emerald-500/25 bg-slate-900/80 p-6 space-y-4">
            <div>
              <h2 className="text-base font-bold text-white">
                📥 Impor Massal Produk Shopee Affiliate (.TXT / .CSV / Tempel Teks)
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Masukkan hingga 100 baris produk sekaligus. Setiap baris akan otomatis dibungkus menjadi tautan pintar{" "}
                <code className="text-amber-300">/go/[id]</code> dan dikelompokkan berdasarkan niche-nya.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="cursor-pointer rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25">
                📂 Pilih File .TXT atau .CSV (Bisa Banyak File)
                <input
                  type="file"
                  accept=".txt,.csv"
                  multiple
                  onChange={(e) => void handleFileUpload(e)}
                  className="hidden"
                />
              </label>
              <span className="text-[11px] text-slate-400">
                Format baris: <code>Nama Produk | Harga | https://s.shopee.co.id/...</code>
              </span>
            </div>

            <textarea
              rows={8}
              value={bulkRawText}
              onChange={(e) => setBulkRawText(e.target.value)}
              placeholder={`Contoh tempel massal:\nMini Thermal Printer Bluetooth Portable | 125000 | https://s.shopee.co.id/contoh1\nJas Hujan Setelan PVC Tebal Anti Rembes | 95000 | https://s.shopee.co.id/contoh2\nPouch Organizer Kabel Travel Anti Air | 55000 | https://s.shopee.co.id/contoh3`}
              className="w-full rounded-2xl border border-slate-700 bg-slate-950 p-4 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:border-emerald-400 focus:outline-none"
            />

            {bulkStatusMsg && (
              <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                {bulkStatusMsg}
              </div>
            )}

            <button
              type="button"
              disabled={isImporting || !bulkRawText.trim()}
              onClick={() => void handleBulkImport()}
              className="rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-500 px-6 py-2.5 text-xs font-extrabold text-slate-950 transition hover:from-emerald-300 hover:to-emerald-400 disabled:opacity-50"
            >
              {isImporting
                ? "⏳ Mengimpor ke Database..."
                : "🚀 Impor Sekarang ke Bank Produk KAU Center"}
            </button>
          </div>
        )}

        {/* TAB 3: MULTI-AKUN & KUNCI NICHE */}
        {activeTab === "accounts" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleAddAccount}
              className="space-y-4 rounded-3xl border border-cyan-500/25 bg-slate-900/80 p-5 lg:col-span-5"
            >
              <h2 className="text-sm font-bold text-white">
                ➕ Tambah Profil Akun &amp; Kunci Niche
              </h2>

              <div>
                <label className="block text-xs text-slate-400">Platform</label>
                <select
                  value={newPlatform}
                  onChange={(e) =>
                    setNewPlatform(
                      e.target.value as "Threads" | "WhatsApp" | "Facebook Pro"
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="Threads">Threads</option>
                  <option value="WhatsApp">WhatsApp / Status WA</option>
                  <option value="Facebook Pro">Facebook Pro</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400">
                  Username / Nama Kanal
                </label>
                <input
                  type="text"
                  value={newHandle}
                  onChange={(e) => setNewHandle(e.target.value)}
                  placeholder="Contoh: @motorlistrikreview"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400">
                  Kunci Niche Spesifik
                </label>
                <select
                  value={newNiche}
                  onChange={(e) => setNewNiche(e.target.value as NicheType)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  {Object.entries(NICHE_LABELS).map(([k, val]) => (
                    <option key={k} value={k}>
                      {val.icon} {val.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400">
                  Target Posting Harian
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={newTarget}
                  onChange={(e) => setNewTarget(Number(e.target.value) || 5)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-cyan-400 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-cyan-300"
              >
                Simpan Akun ke Mesin Auto-Pilot
              </button>
            </form>

            <div className="space-y-3 lg:col-span-7">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold text-cyan-300">
                        {acc.platform}
                      </span>
                      <span className="text-sm font-bold text-white">
                        {acc.handle}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Niche Terkunci:{" "}
                      <strong className="text-amber-300">
                        {NICHE_LABELS[acc.niche].icon}{" "}
                        {NICHE_LABELS[acc.niche].label}
                      </strong>{" "}
                      • Target {acc.dailyTarget} post/hari
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setAccounts((prev) =>
                          prev.map((a) =>
                            a.id === acc.id ? { ...a, active: !a.active } : a
                          )
                        )
                      }
                      className={`rounded-lg px-3 py-1 font-bold ${
                        acc.active
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {acc.active ? "Aktif" : "Nonaktif"}
                    </button>
                    {accounts.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAccounts((prev) =>
                            prev.filter((a) => a.id !== acc.id)
                          )
                        }
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-rose-300 hover:bg-rose-500/20"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
