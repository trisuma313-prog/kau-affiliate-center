"use client";

import { useEffect, useState } from "react";
import AuthGuard from "../../src/components/AuthGuard";
import { supabase } from "../../src/lib/supabase";

interface SubscriptionPlan {
  id: string;
  name: string;
  billing_cycle: "monthly" | "yearly";
  price_idr: number;
  max_products: number;
  max_staff: number;
  is_active: boolean;
}

interface WorkspaceTenant {
  id: string;
  owner_name: string;
  owner_email: string;
  brand_name: string;
  slug: string;
  plan_id: string | null;
  subscription_status: "trial" | "active" | "expired";
  expires_at: string;
  created_at: string;
}

export default function AdminPaketPage() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceTenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function loadAllData() {
    setLoading(true);
    const [planRes, wsRes] = await Promise.all([
      supabase
        .from("subscription_plans")
        .select("*")
        .order("price_idr", { ascending: true }),
      supabase
        .from("workspaces")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    if (planRes.data) setPlans(planRes.data as SubscriptionPlan[]);
    if (wsRes.data) setWorkspaces(wsRes.data as WorkspaceTenant[]);
    setLoading(false);
  }

  useEffect(() => {
    void loadAllData();
  }, []);

  function updateLocalPlan(
    id: string,
    field: keyof SubscriptionPlan,
    value: string | number | boolean
  ) {
    setPlans((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    );
  }

  async function savePlanChanges(plan: SubscriptionPlan) {
    setSavingId(plan.id);
    setStatusMsg(null);
    const { error } = await supabase
      .from("subscription_plans")
      .update({
        name: plan.name,
        price_idr: Number(plan.price_idr) || 0,
        max_products: Number(plan.max_products) || 50,
        max_staff: Number(plan.max_staff) || 5,
        is_active: plan.is_active,
        updated_at: new Date().toISOString(),
      })
      .eq("id", plan.id);

    setSavingId(null);
    if (error) {
      setStatusMsg(`Gagal menyimpan paket ${plan.name}: ${error.message}`);
    } else {
      setStatusMsg(`Harga & ketentuan "${plan.name}" berhasil diperbarui!`);
    }
  }

  async function activateWorkspace(
    ws: WorkspaceTenant,
    daysToAdd: number
  ) {
    setSavingId(ws.id);
    setStatusMsg(null);

    const baseDate =
      new Date(ws.expires_at) > new Date()
        ? new Date(ws.expires_at)
        : new Date();
    baseDate.setDate(baseDate.getDate() + daysToAdd);

    const { error } = await supabase
      .from("workspaces")
      .update({
        subscription_status: "active",
        expires_at: baseDate.toISOString(),
      })
      .eq("id", ws.id);

    setSavingId(null);
    if (error) {
      setStatusMsg(`Gagal mengaktifkan ${ws.brand_name}: ${error.message}`);
    } else {
      setStatusMsg(
        `Kantor "${ws.brand_name}" aktif hingga ${baseDate.toLocaleDateString(
          "id-ID"
        )}!`
      );
      void loadAllData();
    }
  }

  async function suspendWorkspace(ws: WorkspaceTenant) {
    setSavingId(ws.id);
    const { error } = await supabase
      .from("workspaces")
      .update({ subscription_status: "expired" })
      .eq("id", ws.id);

    setSavingId(null);
    if (!error) {
      setStatusMsg(`Akses "${ws.brand_name}" dinonaktifkan (Expired).`);
      void loadAllData();
    }
  }

  return (
    <AuthGuard>
      <main className="min-h-screen bg-[#03050b] px-4 py-8 text-slate-100 sm:px-6">
        <div className="mx-auto max-w-6xl space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-500/20 pb-5">
            <div>
              <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Super-Admin KAU SaaS
              </span>
              <h1 className="mt-2 text-2xl font-extrabold text-white">
                Manajemen Harga Paket Sewa &amp; Penyewa Kantor 3D
              </h1>
              <p className="text-xs text-slate-400">
                Atur nominal sewa bulanan/tahunan secara bebas dan aktifkan
                akses pelanggan setelah pembayaran diterima.
              </p>
            </div>
            <div className="flex gap-2">
              <a
                href="/sewa"
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
              >
                🔗 Lihat Halaman Publik /sewa
              </a>
              <a
                href="/office"
                className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-amber-400/50"
              >
                🏢 Kembali ke KAU Tower
              </a>
            </div>
          </div>

          {statusMsg && (
            <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-3.5 text-xs font-medium text-emerald-200">
              ✅ {statusMsg}
            </div>
          )}

          {/* BAGIAN 1: ATUR HARGA PAKET SEWA */}
          <section className="space-y-4">
            <h2 className="text-base font-bold text-white">
              1. Pengaturan Harga Paket Langganan (Bulanan &amp; Tahunan)
            </h2>
            {loading ? (
              <p className="text-xs text-slate-400">Memuat paket...</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className="space-y-3 rounded-3xl border border-slate-800 bg-slate-900/80 p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                        {plan.billing_cycle === "yearly"
                          ? "Siklus Tahunan (365 Hari)"
                          : "Siklus Bulanan (30 Hari)"}
                      </span>
                      <label className="flex items-center gap-1.5 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={plan.is_active}
                          onChange={(e) =>
                            updateLocalPlan(
                              plan.id,
                              "is_active",
                              e.target.checked
                            )
                          }
                          className="accent-amber-400"
                        />
                        Tampilkan di /sewa
                      </label>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400">
                        Nama Paket
                      </label>
                      <input
                        type="text"
                        value={plan.name}
                        onChange={(e) =>
                          updateLocalPlan(plan.id, "name", e.target.value)
                        }
                        className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-semibold text-white"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400">
                          Harga Sewa (Rp)
                        </label>
                        <input
                          type="number"
                          value={plan.price_idr}
                          onChange={(e) =>
                            updateLocalPlan(
                              plan.id,
                              "price_idr",
                              Number(e.target.value)
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-amber-500/40 bg-slate-950 px-3 py-2 text-sm font-bold text-amber-300"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400">
                          Maksimal Produk
                        </label>
                        <input
                          type="number"
                          value={plan.max_products}
                          onChange={(e) =>
                            updateLocalPlan(
                              plan.id,
                              "max_products",
                              Number(e.target.value)
                            )
                          }
                          className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={savingId === plan.id}
                      onClick={() => void savePlanChanges(plan)}
                      className="w-full rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
                    >
                      {savingId === plan.id
                        ? "Menyimpan..."
                        : "💾 Simpan Perubahan Harga"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* BAGIAN 2: DAFTAR PENYEWA & AKTIVASI MASA AKTIF */}
          <section className="space-y-4">
            <h2 className="text-base font-bold text-white">
              2. Daftar Penyewa Kantor 3D &amp; Status Masa Aktif ({workspaces.length})
            </h2>

            {workspaces.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
                Belum ada penyewa yang mendaftar dari halaman /sewa.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/75">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-slate-950 text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Brand / Kantor</th>
                      <th className="px-4 py-3">Pemilik &amp; Email</th>
                      <th className="px-4 py-3">Paket</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Berlaku Sampai</th>
                      <th className="px-4 py-3 text-right">Aksi Aktivasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {workspaces.map((ws) => (
                      <tr key={ws.id} className="hover:bg-slate-900">
                        <td className="px-4 py-3 font-bold text-white">
                          {ws.brand_name}
                          <div className="text-[10px] font-normal text-slate-400">
                            /{ws.slug}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-200">{ws.owner_name}</div>
                          <div className="text-[10px] text-slate-400">
                            {ws.owner_email}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-amber-300">
                          {ws.plan_id || "-"}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              ws.subscription_status === "active"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : ws.subscription_status === "trial"
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            {ws.subscription_status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-300">
                          {new Date(ws.expires_at).toLocaleDateString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={savingId === ws.id}
                              onClick={() => void activateWorkspace(ws, 30)}
                              className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                            >
                              +30 Hari
                            </button>
                            <button
                              type="button"
                              disabled={savingId === ws.id}
                              onClick={() => void activateWorkspace(ws, 365)}
                              className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
                            >
                              +1 Tahun
                            </button>
                            <button
                              type="button"
                              disabled={savingId === ws.id}
                              onClick={() => void suspendWorkspace(ws)}
                              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-200 hover:bg-rose-500/20"
                            >
                              Nonaktifkan
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </AuthGuard>
  );
}