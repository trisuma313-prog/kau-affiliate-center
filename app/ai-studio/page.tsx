"use client";

import { useEffect, useMemo, useState } from "react";
import ControlNav from "../../src/components/ControlNav";
import AuthGuard from "../../src/components/AuthGuard";
import { supabase } from "../../src/lib/supabase";
import type { Product } from "../../src/types/product";

type PromoAngle = "problem-solution" | "promo-urgency" | "honest-review";
type ChannelSource = "wa" | "fb" | "video" | "catalog";

export default function AiStudioPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [angle, setAngle] = useState<PromoAngle>("problem-solution");
  const [channel, setChannel] = useState<ChannelSource>("wa");
  const [customNote, setCustomNote] = useState<string>("");
  const [origin, setOrigin] = useState<string>("http://localhost:3000");
  const [loading, setLoading] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }

    async function loadProducts() {
      setLoading(true);
      const { data } = await supabase
        .from("products")
        .select("*")
        .order("id", { ascending: false });

      if (data && data.length > 0) {
        setProducts(data);
        setSelectedId((prev) => prev || String(data[0].id));
      }
      setLoading(false);
    }

    loadProducts();
  }, []);

  const selectedProduct = useMemo(() => {
    return products.find((p) => String(p.id) === selectedId) || null;
  }, [products, selectedId]);

  const trackingLink = useMemo(() => {
    if (!selectedProduct) return `${origin}/go/1?src=${channel}`;
    return `${origin}/go/${selectedProduct.id}?src=${channel}`;
  }, [selectedProduct, origin, channel]);

  const generated = useMemo(() => {
    const prodName = selectedProduct?.name || "Produk Pilihan";
    const category = selectedProduct?.category || "kebutuhan harian";
    const marketplace = selectedProduct?.marketplace || "marketplace";
    const desc =
      selectedProduct?.description?.trim() ||
      `Solusi praktis di kategori ${category} yang mudah dipakai sehari-hari.`;
    const commissionInfo = selectedProduct?.commission_note?.trim();
    const extra = customNote.trim();

    let hook = "";
    let caption = "";

    if (angle === "promo-urgency") {
      hook = `Jangan sampai kehabisan! ${prodName} lagi banyak dicari di ${marketplace} karena bantu urusan ${category.toLowerCase()} jadi lebih cepat.`;
      caption = [
        `🔥 *Rekomendasi Favorit Hari Ini: ${prodName}*`,
        ``,
        `${desc}`,
        extra ? `Catatan tambahan: ${extra}` : null,
        commissionInfo ? `Info program: ${commissionInfo}` : null,
        ``,
        `Stok & promo bisa berubah sewaktu-waktu. Cek detail produknya di sini:`,
        trackingLink,
      ]
        .filter(Boolean)
        .join("\n");
    } else if (angle === "honest-review") {
      hook = `Jujur, setelah lihat fungsi ${prodName}, ini termasuk item ${category.toLowerCase()} yang masuk akal banget buat dipakai rutin.`;
      caption = [
        `✨ *Catatan Singkat: ${prodName}*`,
        ``,
        `Kelebihan utamanya ada di kepraktisan: ${desc}`,
        extra ? `Poin penting: ${extra}` : null,
        ``,
        `Cocok buat kamu yang cari ${category.toLowerCase()} fungsional tanpa ribet. Lihat info lengkapnya:`,
        trackingLink,
      ]
        .filter(Boolean)
        .join("\n");
    } else {
      hook = `Capek urusan ${category.toLowerCase()} terasa makan waktu? ${prodName} bisa jadi solusi ringkas buat dipakai sehari-hari.`;
      caption = [
        `💡 *Solusi Praktis: ${prodName}*`,
        ``,
        `${desc}`,
        extra ? `Highlight: ${extra}` : null,
        ``,
        `Praktis, efisien, dan siap bantu aktivitasmu. Intip detail & penawarannya di sini:`,
        trackingLink,
      ]
        .filter(Boolean)
        .join("\n");
    }

    const visualPrompt = [
      `Editorial commercial product photography of "${prodName}" (${category} category),`,
      `clean modern tabletop setup with subtle warm ambient lighting and moody dark-slate accents,`,
      `sharp focus on product texture and build quality, high-detail studio aesthetic, no clutter, no text overlay.`,
      extra ? `Additional visual detail: ${extra}.` : "",
    ]
      .filter(Boolean)
      .join(" ");

    const fullPackage = [
      `[HOOK]`,
      hook,
      ``,
      `[CAPTION]`,
      caption,
      ``,
      `[PROMPT VISUAL]`,
      visualPrompt,
    ].join("\n");

    return { hook, caption, visualPrompt, fullPackage };
  }, [selectedProduct, angle, customNote, trackingLink]);

  async function copyText(key: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#020617] text-slate-100">
        <ControlNav />
        <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div className="space-y-1.5">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                Studio Konten & Visual
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                AI Studio Promosi
              </h1>
              <p className="text-sm text-slate-400">
                Rakit hook, caption promosi ber-link pelacak, dan prompt visual siap pakai untuk tiap produk.
              </p>
            </div>

            <button
              type="button"
              onClick={() => copyText("all", generated.fullPackage)}
              className="self-start sm:self-auto bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-4 py-2.5 rounded-xl text-xs sm:text-sm transition-colors shadow-sm shadow-amber-500/20"
            >
              {copiedKey === "all" ? "✓ Paket Lengkap Tersalin" : "Salin Paket Lengkap"}
            </button>
          </div>

          {loading ? (
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-6 text-sm text-slate-400">
              Memuat katalog produk...
            </div>
          ) : products.length === 0 ? (
            <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-6 text-sm text-slate-300">
              Belum ada produk di katalog. Tambahkan produk terlebih dahulu di menu <strong>Produk</strong>.
            </div>
          ) : (
            <>
              <section className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg shadow-black/20">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                      Pilih Produk Katalog
                    </label>
                    <select
                      value={selectedId}
                      onChange={(e) => setSelectedId(e.target.value)}
                      className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                      Angle Promosi
                    </label>
                    <select
                      value={angle}
                      onChange={(e) => setAngle(e.target.value as PromoAngle)}
                      className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70"
                    >
                      <option value="problem-solution">Problem & Solusi Harian</option>
                      <option value="promo-urgency">Promo & Urgensi</option>
                      <option value="honest-review">Ulasan Singkat & Praktis</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                      Kanal Link Pelacak
                    </label>
                    <select
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as ChannelSource)}
                      className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 focus:outline-none focus:border-amber-500/70"
                    >
                      <option value="wa">WhatsApp (?src=wa)</option>
                      <option value="fb">Facebook / IG (?src=fb)</option>
                      <option value="video">Video / Reels (?src=video)</option>
                      <option value="catalog">Etalase (?src=catalog)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium uppercase tracking-wider text-slate-400">
                    Catatan Tambahan / Fokus Konten (Opsional)
                  </label>
                  <input
                    type="text"
                    value={customNote}
                    onChange={(e) => setCustomNote(e.target.value)}
                    placeholder="Contoh: Cocok untuk ibu rumah tangga, ukuran ringkas, hemat waktu"
                    className="w-full rounded-xl px-3.5 py-2.5 bg-slate-950/90 border border-slate-800 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-500/70"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs">
                  <span className="text-slate-400 truncate">
                    Link Pelacak Aktif:{" "}
                    <code className="text-amber-300">{trackingLink}</code>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("link", trackingLink)}
                    className="self-start sm:self-auto text-amber-300 hover:text-amber-200 font-semibold"
                  >
                    {copiedKey === "link" ? "✓ Link Tersalin" : "Salin Link"}
                  </button>
                </div>
              </section>

              <section className="grid gap-4">
                <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-amber-300">
                      Hook Pembuka
                    </h2>
                    <button
                      type="button"
                      onClick={() => copyText("hook", generated.hook)}
                      className="bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                    >
                      {copiedKey === "hook" ? "✓ Tersalin" : "Salin Hook"}
                    </button>
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {generated.hook}
                  </p>
                </div>

                <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
                      Caption + Link Pelacak
                    </h2>
                    <button
                      type="button"
                      onClick={() => copyText("caption", generated.caption)}
                      className="bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                    >
                      {copiedKey === "caption" ? "✓ Tersalin" : "Salin Caption"}
                    </button>
                  </div>
                  <pre className="bg-slate-950/90 border border-slate-800/80 rounded-xl p-4 text-xs sm:text-sm text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
                    {generated.caption}
                  </pre>
                </div>

                <div className="bg-slate-900/65 border border-slate-800/80 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-sky-300">
                      Prompt Visual (AI Image / Storyboard)
                    </h2>
                    <button
                      type="button"
                      onClick={() => copyText("prompt", generated.visualPrompt)}
                      className="bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-200 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                    >
                      {copiedKey === "prompt" ? "✓ Tersalin" : "Salin Prompt"}
                    </button>
                  </div>
                  <pre className="bg-slate-950/90 border border-slate-800/80 rounded-xl p-4 text-xs sm:text-sm text-slate-200 whitespace-pre-wrap font-mono leading-relaxed">
                    {generated.visualPrompt}
                  </pre>
                </div>
              </section>
            </>
          )}
        </main>
      </div>
    </AuthGuard>
  );
}