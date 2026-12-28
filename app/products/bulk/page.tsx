"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../../src/lib/supabase";
import { authorizedFetch } from "../../../src/lib/auth-fetch";
import AuthGuard from "../../../src/components/AuthGuard";
import ControlNav from "../../../src/components/ControlNav";

type DraftItem = {
  id: string;
  affiliate_url: string;
  name: string;
  marketplace: string;
  category: string;
  image_url: string;
  description: string;
  price: string;
  commission_rate: string;
  isDuplicate: boolean;
  duplicateName?: string;
  status: "pending" | "extracting" | "ready" | "error";
  selected: boolean;
};

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value.trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export default function BulkImportProductsPage() {
  const router = useRouter();
  const [rawLinks, setRawLinks] = useState("");
  const [items, setItems] = useState<DraftItem[]>([]);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleExtractAll() {
    setErrorMsg(null);
    setNotice(null);

    const lines = rawLinks
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => isValidHttpUrl(l));

    const uniqueUrls = Array.from(new Set(lines)).slice(0, 10);

    if (uniqueUrls.length === 0) {
      setErrorMsg("Masukkan minimal 1 link valid (diawali https://). Satu baris satu link.");
      return;
    }

    const initialItems: DraftItem[] = uniqueUrls.map((url, idx) => ({
      id: `${Date.now()}-${idx}`,
      affiliate_url: url,
      name: "",
      marketplace: "Shopee",
      category: "Umum",
      image_url: "",
      description: "",
      price: "",
      commission_rate: "",
      isDuplicate: false,
      status: "pending",
      selected: true,
    }));

    setItems(initialItems);
    setProcessing(true);

    // 1. Cek duplikat ke Supabase sekaligus
    const { data: existingRows } = await supabase
      .from("products")
      .select("id, name, affiliate_url")
      .in("affiliate_url", uniqueUrls);

    const existingMap = new Map(
      (existingRows ?? []).map((r) => [String(r.affiliate_url).trim(), String(r.name)])
    );

    // 2. Proses ekstrak & deteksi kategori Gemini AI berurutan agar stabil
    for (let i = 0; i < initialItems.length; i++) {
      const target = initialItems[i];
      const dupName = existingMap.get(target.affiliate_url);

      if (dupName) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === target.id
              ? {
                  ...it,
                  name: dupName,
                  isDuplicate: true,
                  duplicateName: dupName,
                  selected: false,
                  status: "ready",
                }
              : it
          )
        );
        continue;
      }

      setItems((prev) =>
        prev.map((it) => (it.id === target.id ? { ...it, status: "extracting" } : it))
      );

      let extractedName = "";
      let extractedMarketplace = "Shopee";
      let extractedImage = "";
      let extractedDesc = "";

      try {
        const res = await authorizedFetch("/api/extract-product", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: target.affiliate_url }),
        });
        const data = await res.json();
        if (data?.ok) {
          extractedName = String(data.name || "").trim();
          extractedMarketplace = String(data.marketplace || "Shopee").trim();
          extractedImage = String(data.imageUrl || "").trim();
          extractedDesc = String(data.description || "").trim();
        }
      } catch {
        // lanjut dengan data kosong agar user bisa isi manual
      }

      let detectedCategory = "Umum";
      if (extractedName.length >= 3) {
        try {
          const catRes = await authorizedFetch("/api/ai/detect-category", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: extractedName,
              description: extractedDesc,
            }),
          });
          const catData = await catRes.json();
          if (catRes.ok && catData?.category) {
            detectedCategory = String(catData.category).trim();
          }
        } catch {
          // fallback tetap "Umum"
        }
      }

      setItems((prev) =>
        prev.map((it) =>
          it.id === target.id
            ? {
                ...it,
                name: extractedName,
                marketplace: extractedMarketplace,
                image_url: extractedImage,
                description: extractedDesc,
                category: detectedCategory,
                status: extractedName ? "ready" : "error",
              }
            : it
        )
      );
    }

    setProcessing(false);
    setNotice(
      `Selesai memproses ${uniqueUrls.length} link. Cek & lengkapi nama/harga jika perlu, lalu klik Simpan.`
    );
  }

  function updateItem(id: string, patch: Partial<DraftItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  async function handleSaveSelected() {
    setErrorMsg(null);
    const chosen = items.filter((it) => it.selected && !it.isDuplicate && it.name.trim());
    if (chosen.length === 0) {
      setErrorMsg("Pilih minimal 1 produk non-duplikat yang sudah memiliki nama produk.");
      return;
    }

    setSaving(true);
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id ?? null;

    const payload = chosen.map((it) => {
      const priceNum = it.price.trim() ? Number(it.price) : null;
      const rateNum = it.commission_rate.trim() ? Number(it.commission_rate) : null;
      const note =
        priceNum && rateNum
          ? `Komisi ${rateNum}% (~Rp ${Math.round((priceNum * rateNum) / 100).toLocaleString("id-ID")}/item)`
          : null;

      return {
        name: it.name.trim(),
        category: it.category.trim() || "Umum",
        marketplace: it.marketplace.trim() || "Shopee",
        affiliate_url: it.affiliate_url.trim(),
        image_url: it.image_url.trim() || null,
        description:
          it.description.trim() ||
          `${it.name.trim()} pilihan kategori ${it.category.trim() || "Umum"} di ${it.marketplace.trim() || "Shopee"}.`,
        price: priceNum,
        commission_rate: rateNum,
        commission_note: note,
        demand_level: "high",
        status: "active",
        click_count: 0,
        user_id: uid,
      };
    });

    const { error } = await supabase.from("products").insert(payload);
    setSaving(false);

    if (error) {
      setErrorMsg(`Gagal menyimpan produk massal: ${error.message}`);
      return;
    }

    router.push("/products");
    router.refresh();
  }

  const readyCount = items.filter((it) => it.selected && !it.isDuplicate && it.name.trim()).length;
  const selectableCount = items.filter((it) => !it.isDuplicate).length;
  const selectedSelectableCount = items.filter((it) => !it.isDuplicate && it.selected).length;
  const selectedCount = items.filter((it) => it.selected).length;

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#020617] text-slate-100">
        <ControlNav />
        <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-5">
            <div>
              <span className="inline-flex items-center rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-300">
                ⚡ Bulk Import • Maksimal 10 Link Sekaligus
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Import Banyak Link Sekaligus
              </h1>
              <p className="text-xs text-slate-400 sm:text-sm">
                Tempel daftar link affiliate (1 baris = 1 link). Sistem otomatis cek duplikat, tarik info produk, dan pilihkan kategori lewat Gemini AI.
              </p>
            </div>
            <Link
              href="/products/new"
              className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-900"
            >
              ← Kembali ke Tambah 1 Produk
            </Link>
          </div>

          <section className="space-y-3 rounded-3xl border border-slate-800 bg-slate-900/70 p-5">
            <label className="block text-xs font-bold uppercase tracking-wider text-amber-300">
              Tempel Daftar Link Affiliate (Maks. 10 Baris)
            </label>
            <textarea
              rows={6}
              value={rawLinks}
              onChange={(e) => setRawLinks(e.target.value)}
              placeholder={"https://s.shopee.co.id/contoh1\nhttps://s.shopee.co.id/contoh2\nhttps://vt.tiktok.com/contoh3"}
              className="w-full rounded-2xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400">
                Tip: Link yang sudah ada di katalog otomatis ditandai <strong>Duplikat</strong> dan tidak dicentang.
              </p>
              <button
                type="button"
                disabled={processing || !rawLinks.trim()}
                onClick={() => void handleExtractAll()}
                className="rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50"
              >
                {processing ? "⏳ Memproses Link & AI..." : "🚀 Proses & Ekstrak Semua Link"}
              </button>
            </div>
          </section>

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}
          {notice && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
              {notice}
            </div>
          )}

          {items.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-white">
                  Hasil Ekstrak ({items.length} link)
                </h2>
                <button
                  type="button"
                  disabled={saving || processing || readyCount === 0}
                  onClick={() => void handleSaveSelected()}
                  className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {saving ? "Menyimpan..." : `✅ Simpan ${readyCount} Produk Terpilih`}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-2.5 text-xs">
                <span className="font-semibold text-slate-300">
                  {`Terpilih: ${selectedSelectableCount} dari ${selectableCount} non-duplikat`}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      saving ||
                      processing ||
                      selectableCount === 0 ||
                      selectedSelectableCount === selectableCount
                    }
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((it) =>
                          it.isDuplicate
                            ? { ...it, selected: false }
                            : { ...it, selected: true }
                        )
                      )
                    }
                    className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {`Pilih Non-Duplikat (${selectableCount})`}
                  </button>
                  <button
                    type="button"
                    disabled={saving || processing || selectedCount === 0}
                    onClick={() =>
                      setItems((prev) =>
                        prev.map((it) => ({ ...it, selected: false }))
                      )
                    }
                    style={{ backgroundColor: "#e11d48", color: "#ffffff", borderColor: "#be123c" }} className="rounded-lg border px-3 py-1.5 font-semibold shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {`\u2715 Uncheck Semua (${selectedCount})`}
                  </button>
                </div>
              </div>

              {selectedCount > 0 && (
                <div className="space-y-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3">
                  <p className="text-[11px] font-semibold text-emerald-300">
                    {"Klik \u2715 pada item untuk uncheck 1-per-1 (atau pakai centang di masing-masing kartu):"}
                  </p>
                  <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                    {items
                      .filter((it) => it.selected)
                      .map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          disabled={saving || processing}
                          onClick={() => updateItem(it.id, { selected: false })}
                          title={`Uncheck ${it.name.trim() || it.affiliate_url}`}
                          className="inline-flex max-w-[230px] items-center gap-1 rounded-lg border border-slate-300 bg-slate-950/80 px-2 py-1 text-[11px] font-medium text-slate-100 transition hover:border-rose-500 hover:bg-rose-500/15 hover:text-rose-600 disabled:opacity-40"
                        >
                          <span className="truncate">
                            {it.name.trim() || it.affiliate_url}
                          </span>
                          <span style={{ color: "#e11d48" }} className="shrink-0 font-bold">
                            {"\u2715"}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {items.map((it) => (
                  <div
                    key={it.id}
                    className={`rounded-2xl border p-4 space-y-3 ${
                      it.isDuplicate
                        ? "border-amber-500/40 bg-amber-500/5"
                        : "border-slate-800 bg-slate-900/70"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs font-semibold">
                        <input
                          type="checkbox"
                          disabled={it.isDuplicate}
                          checked={it.selected}
                          onChange={(e) => updateItem(it.id, { selected: e.target.checked })}
                          className="h-4 w-4 accent-amber-400"
                        />
                        <span className="truncate max-w-md text-slate-300">
                          {it.affiliate_url}
                        </span>
                      </label>
                      {it.isDuplicate ? (
                        <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                          ⚠️ Duplikat: {it.duplicateName}
                        </span>
                      ) : it.status === "extracting" ? (
                        <span className="text-[11px] text-indigo-300">🤖 Membaca link &amp; AI...</span>
                      ) : it.status === "error" ? (
                        <span className="text-[11px] text-amber-300">Isi nama manual</span>
                      ) : (
                        <span className="text-[11px] text-emerald-300">✓ Siap simpan</span>
                      )}
                    </div>

                    {!it.isDuplicate && (
                      <div className="grid gap-3 sm:grid-cols-4">
                        <input
                          type="text"
                          value={it.name}
                          onChange={(e) => updateItem(it.id, { name: e.target.value })}
                          placeholder="Nama produk..."
                          className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2"
                        />
                        <input
                          type="text"
                          value={it.category}
                          onChange={(e) => updateItem(it.id, { category: e.target.value })}
                          placeholder="Kategori (AI)"
                          className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-indigo-200"
                        />
                        <input
                          type="number"
                          value={it.price}
                          onChange={(e) => updateItem(it.id, { price: e.target.value })}
                          placeholder="Harga (opsional)"
                          className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </AuthGuard>
  );
}