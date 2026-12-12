"use client";
import Link from "next/link";

import { useEffect, useState } from "react";
import { supabasePublic as supabase } from "../../src/lib/supabase";

interface SubscriptionPlan {
  id: string;
  name: string;
  billing_cycle: "monthly" | "yearly";
  price_idr: number;
  max_products: number;
  max_staff: number;
  features: string[];
}

export default function SewaPlatformPage() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("pro_yearly");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [brandName, setBrandName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Ganti nomor WA admin MAS KU di sini (format 628...)
  const ADMIN_WA = "6281234567890";

  useEffect(() => {
    supabase
      .from("subscription_plans")
      .select("*")
      .eq("is_active", true)
      .order("price_idr", { ascending: true })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setPlans(data as SubscriptionPlan[]);
          setSelectedPlanId(data[0].id);
        }
      });
  }, []);

  const selectedPlan =
    plans.find((p) => p.id === selectedPlanId) || plans[0] || null;

  async function handleOrderSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlan || !ownerName.trim() || !brandName.trim()) return;

    setSubmitting(true);
    setMessage(null);

    const slug = `${brandName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")}-${Math.floor(100 + Math.random() * 900)}`;

    const { error } = await supabase.from("workspaces").insert({
      owner_name: ownerName.trim(),
      owner_email: ownerEmail.trim() || `${slug}@kautower.id`,
      brand_name: brandName.trim(),
      slug,
      plan_id: selectedPlan.id,
      subscription_status: "trial",
    });

    setSubmitting(false);

    if (error) {
      setMessage(`Gagal membuat workspace: ${error.message}`);
      return;
    }

    const hargaText = new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(selectedPlan.price_idr);

    const waText = encodeURIComponent(
      `Halo MAS KU, saya ingin mengaktifkan sewa KAU Center & KAU Tower 3D:\n` +
        `• Nama: ${ownerName.trim()}\n` +
        `• Nama Kantor/Brand: ${brandName.trim()} (${slug})\n` +
        `• Paket: ${selectedPlan.name} (${hargaText})\n` +
        `Mohon info rekening/QRIS aktivasi. Terima kasih!`
    );

    setMessage(
      "Workspace berhasil dibuat! Mengarahkan ke WhatsApp untuk aktivasi paket..."
    );
    window.open(`https://wa.me/${ADMIN_WA}?text=${waText}`, "_blank");
  }

  return (
    <main className="min-h-screen bg-[#03050b] px-4 py-10 text-slate-100 sm:px-6">
        <div className="mx-auto mb-4 flex max-w-5xl items-center justify-between px-4 pt-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-white/90 px-4 py-2 text-xs font-semibold text-slate-800 shadow-sm transition hover:border-amber-500 hover:bg-amber-50"
          >
            ← Kembali ke Dashboard
          </Link>
          <Link
            href="/login"
            className="text-xs font-semibold text-amber-700 hover:underline"
          >
            Masuk Akun →
          </Link>
        </div>
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="text-center">
          <span className="inline-flex rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            KAU Tower SaaS • Sistem Kantor 3D &amp; Affiliate
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-4xl">
            Sewa Kantor Virtual 3D &amp; Mesin Affiliate Anda Sendiri
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-400">
            Kelola katalog produk, link pintar anti-blokir, AI Studio konten,
            dan 5 kepala divisi AI di dalam gedung 3D interaktif atas nama brand
            Anda sendiri.
          </p>
        </div>

        {/* Pilihan Paket Harga Dinamis dari Supabase */}
        <div className="grid gap-4 md:grid-cols-2">
          {plans.map((plan) => {
            const isSelected = plan.id === selectedPlanId;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setSelectedPlanId(plan.id)}
                className={`rounded-3xl border p-6 text-left transition ${
                  isSelected
                    ? "border-amber-400 bg-slate-900 shadow-xl shadow-amber-500/10"
                    : "border-slate-800 bg-slate-950/80 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    {plan.billing_cycle === "yearly"
                      ? "Langganan Tahunan"
                      : "Langganan Bulanan"}
                  </span>
                  {isSelected && (
                    <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950">
                      Dipilih
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-lg font-bold text-white">
                  {plan.name}
                </h2>
                <p className="mt-3 text-3xl font-extrabold text-amber-400">
                  {new Intl.NumberFormat("id-ID", {
                    style: "currency",
                    currency: "IDR",
                    maximumFractionDigits: 0,
                  }).format(plan.price_idr)}
                  <span className="text-xs font-normal text-slate-400">
                    {" "}
                    / {plan.billing_cycle === "yearly" ? "tahun" : "bulan"}
                  </span>
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-300">
                  <li>✅ Maksimal {plan.max_products} Produk Katalog</li>
                  <li>✅ {plan.max_staff} Kepala Divisi AI di Kantor 3D</li>
                  {Array.isArray(plan.features) &&
                    plan.features.map((feat, i) => <li key={i}>✅ {feat}</li>)}
                </ul>
              </button>
            );
          })}
        </div>

        {/* Form Pembuatan Workspace Penyewa */}
        <form
          onSubmit={handleOrderSubmit}
          className="mx-auto max-w-xl space-y-4 rounded-3xl border border-slate-800 bg-slate-900/85 p-6"
        >
          <h3 className="text-base font-bold text-white">
            Buat Kantor 3D &amp; Ruang Kerja Anda
          </h3>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Nama Lengkap Pemilik
            </label>
            <input
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Nama Kantor / Brand Toko
            </label>
            <input
              type="text"
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Contoh: Berkah Store HQ"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Email Aktif (untuk Login Aplikasi Desktop &amp; Android)
            </label>
            <input
              type="email"
              required
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="nama@email.com"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          {message && (
            <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !selectedPlan}
            className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 py-3 text-sm font-bold text-slate-950 transition hover:from-amber-300 hover:to-amber-400 disabled:opacity-50"
          >
            {submitting
              ? "Memproses Workspace..."
              : "Daftar & Aktifkan via WhatsApp"}
          </button>
        </form>
      </div>
    </main>
  );
}

