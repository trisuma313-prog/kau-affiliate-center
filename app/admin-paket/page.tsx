"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthGuard from "../../src/components/AuthGuard";
import ControlNav from "../../src/components/ControlNav";
import { supabase } from "../../src/lib/supabase";

interface UserAccessRecord {
  user_id: string;
  email: string;
  full_name: string | null;
  is_approved: boolean;
  plan_name: string | null;
  expires_at: string | null;
  created_at: string;
}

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

const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();

export default function AdminPaketPage() {
  const router = useRouter();
  const [authorizedAdmin, setAuthorizedAdmin] = useState(false);
  const [users, setUsers] = useState<UserAccessRecord[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceTenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function loadAllData() {
    setLoading(true);
    setErrorMsg(null);
    const { data: authData } = await supabase.auth.getUser();
    const currentUser = authData.user;
    const currentEmail = (currentUser?.email ?? "").trim().toLowerCase();

    if (!currentUser || !ADMIN_EMAIL || currentEmail !== ADMIN_EMAIL) {
      setAuthorizedAdmin(false);
      setLoading(false);
      router.replace(!currentUser ? "/login" : "/office");
      return;
    }
    setAuthorizedAdmin(true);

    const [userRes, planRes, wsRes] = await Promise.all([
      supabase
        .from("user_access")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("subscription_plans")
        .select("*")
        .order("price_idr", { ascending: true }),
      supabase
        .from("workspaces")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    if (userRes.error) setErrorMsg(`Info user_access: ${userRes.error.message}`);
    if (planRes.error) setErrorMsg(`Info paket: ${planRes.error.message}`);

    if (userRes.data) setUsers(userRes.data as UserAccessRecord[]);
    if (planRes.data) setPlans(planRes.data as SubscriptionPlan[]);
    if (wsRes.data) setWorkspaces(wsRes.data as WorkspaceTenant[]);
    setLoading(false);
  }

  useEffect(() => {
    void loadAllData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function initDefaultPlans() {
    setSavingId("init_plans");
    setErrorMsg(null);
    setStatusMsg(null);

    const { error } = await supabase.from("subscription_plans").upsert([
      {
        id: "pro_monthly",
        name: "Paket Pro Bulanan",
        billing_cycle: "monthly",
        price_idr: 99000,
        max_products: 250,
        max_staff: 5,
        is_active: true,
      },
      {
        id: "pro_yearly",
        name: "Paket VIP Tahunan",
        billing_cycle: "yearly",
        price_idr: 899000,
        max_products: 1000,
        max_staff: 5,
        is_active: true,
      },
    ]);

    setSavingId(null);
    if (error) {
      setErrorMsg(`Gagal membuat paket default: ${error.message}`);
    } else {
      setStatusMsg("2 Paket Langganan (Bulanan & Tahunan) berhasil dibuat!");
      void loadAllData();
    }
  }

  async function approveAndExtendUser(
    user: UserAccessRecord,
    daysToAdd: number,
    planLabel: string
  ) {
    setSavingId(user.user_id);
    setStatusMsg(null);

    const currentExpiry = user.expires_at ? new Date(user.expires_at) : new Date();
    const baseDate = currentExpiry > new Date() ? currentExpiry : new Date();
    baseDate.setDate(baseDate.getDate() + daysToAdd);

    const { error } = await supabase
      .from("user_access")
      .update({
        is_approved: true,
        plan_name: planLabel,
        expires_at: baseDate.toISOString(),
      })
      .eq("user_id", user.user_id);

    setSavingId(null);
    if (error) {
      setErrorMsg(`Gagal mengizinkan ${user.email}: ${error.message}`);
    } else {
      setStatusMsg(
        `Akses ${user.email} (${planLabel}) DIIZINKAN hingga ${baseDate.toLocaleDateString(
          "id-ID",
          { day: "2-digit", month: "short", year: "numeric" }
        )}!`
      );
      void loadAllData();
    }
  }

  async function blockUserAccess(user: UserAccessRecord) {
    setSavingId(user.user_id);
    setStatusMsg(null);

    const { error } = await supabase
      .from("user_access")
      .update({ is_approved: false })
      .eq("user_id", user.user_id);

    setSavingId(null);
    if (error) {
      setErrorMsg(`Gagal memblokir ${user.email}: ${error.message}`);
    } else {
      setStatusMsg(`Akses login ${user.email} dinonaktifkan.`);
      void loadAllData();
    }
  }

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
      setErrorMsg(`Gagal menyimpan paket ${plan.name}: ${error.message}`);
    } else {
      setStatusMsg(`Harga & ketentuan "${plan.name}" berhasil diperbarui!`);
    }
  }

  async function activateWorkspace(ws: WorkspaceTenant, daysToAdd: number) {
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
      setErrorMsg(`Gagal mengaktifkan ${ws.brand_name}: ${error.message}`);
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
      setStatusMsg(`Akses "${ws.brand_name}" dinonaktifkan.`);
      void loadAllData();
    }
  }

  if (!authorizedAdmin) {
    return (
      <AuthGuard>
        <div className="min-h-screen bg-[#03050b] flex items-center justify-center text-sm text-slate-400">
          {loading
            ? "Memverifikasi hak akses Super-Admin..."
            : "Akses dibatasi. Mengalihkan..."}
        </div>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard>
      <div className="min-h-screen bg-[#03050b] text-slate-100">
        <ControlNav />
        <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-500/20 pb-5">
            <div>
              <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Pusat Kendali Super-Admin
              </span>
              <h1 className="mt-2 text-2xl font-extrabold text-white">
                Perizinan Pengguna (.APK / .EXE) &amp; Manajemen Sewa
              </h1>
              <p className="text-xs text-slate-400">
                Setujui pengguna baru yang mendaftar, perpanjang masa sewa (+7 / +30 / +365 hari), atau atur tarif sewa langsung dari sini.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void loadAllData()}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50"
              >
                🔄 Muat Ulang Data
              </button>
              <a
                href="/sewa"
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
              >
                🔗 Halaman Publik /sewa
              </a>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs font-medium text-rose-200">
              ⚠️ {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-3.5 text-xs font-medium text-emerald-200">
              ✅ {statusMsg}
            </div>
          )}

          {/* BAGIAN 1: PERIZINAN AKUN PENGGUNA APLIKASI (.APK / .EXE / WEB) */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                1. Daftar Akun Pengguna &amp; Perizinan Masuk ({users.length})
              </h2>
              <span className="text-xs text-slate-400">
                Pengguna baru otomatis muncul di sini saat pertama kali login
              </span>
            </div>

            {users.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
                Belum ada pengguna lain yang mengajukan akses login.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/75">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-slate-950 text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Email Pengguna</th>
                      <th className="px-4 py-3">Status Izin</th>
                      <th className="px-4 py-3">Paket</th>
                      <th className="px-4 py-3">Masa Berlaku</th>
                      <th className="px-4 py-3 text-right">Kontrol Izin &amp; Sewa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {users.map((u) => {
                      const isExpired =
                        u.expires_at &&
                        new Date(u.expires_at).getTime() < Date.now();
                      const activeNow = u.is_approved && !isExpired;

                      return (
                        <tr key={u.user_id} className="hover:bg-slate-900">
                          <td className="px-4 py-3 font-semibold text-white">
                            {u.email}
                            <div className="text-[10px] font-normal text-slate-400">
                              Daftar:{" "}
                              {new Date(u.created_at).toLocaleDateString("id-ID")}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                activeNow
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : isExpired
                                  ? "bg-rose-500/20 text-rose-300"
                                  : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {activeNow
                                ? "Diizinkan"
                                : isExpired
                                ? "Masa Sewa Habis"
                                : "Menunggu Izin"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-amber-300">
                            {u.plan_name || "Starter"}
                          </td>
                          <td className="px-4 py-3 text-slate-300">
                            {u.expires_at
                              ? new Date(u.expires_at).toLocaleDateString(
                                  "id-ID",
                                  {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  }
                                )
                              : "-"}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={savingId === u.user_id}
                                onClick={() =>
                                  void approveAndExtendUser(u, 7, "Trial 7 Hari")
                                }
                                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                              >
                                Trial +7 Hari
                              </button>
                              <button
                                type="button"
                                disabled={savingId === u.user_id}
                                onClick={() =>
                                  void approveAndExtendUser(u, 30, "Pro Bulanan")
                                }
                                className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                              >
                                Izinkan +30 Hari
                              </button>
                              <button
                                type="button"
                                disabled={savingId === u.user_id}
                                onClick={() =>
                                  void approveAndExtendUser(
                                    u,
                                    365,
                                    "VIP Tahunan"
                                  )
                                }
                                className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
                              >
                                +1 Tahun
                              </button>
                              {u.is_approved && (
                                <button
                                  type="button"
                                  disabled={savingId === u.user_id}
                                  onClick={() => void blockUserAccess(u)}
                                  className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-200 hover:bg-rose-500/20"
                                >
                                  Blokir
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* BAGIAN 2: ATUR HARGA PAKET SEWA */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-white">
                2. Pengaturan Harga Paket Langganan (Bulanan &amp; Tahunan)
              </h2>
              {plans.length === 0 && !loading && (
                <button
                  type="button"
                  disabled={savingId === "init_plans"}
                  onClick={() => void initDefaultPlans()}
                  className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                >
                  {savingId === "init_plans"
                    ? "Membuat Paket..."
                    : "+ Aktifkan 2 Paket Sewa Default"}
                </button>
              )}
            </div>

            {loading ? (
              <p className="text-xs text-slate-400">Memuat paket...</p>
            ) : plans.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-400">
                Belum ada paket sewa di database. Klik tombol <strong>+ Aktifkan 2 Paket Sewa Default</strong> di kanan atas untuk memunculkannya.
              </div>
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

          {/* BAGIAN 3: DAFTAR WORKSPACE PENYEWA KANTOR 3D */}
          {workspaces.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-base font-bold text-white">
                3. Daftar Workspace dari Halaman /sewa ({workspaces.length})
              </h2>
              <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/75">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-slate-950 text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Brand / Kantor</th>
                      <th className="px-4 py-3">Pemilik &amp; Email</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Berlaku Sampai</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {workspaces.map((ws) => (
                      <tr key={ws.id} className="hover:bg-slate-900">
                        <td className="px-4 py-3 font-bold text-white">
                          {ws.brand_name}
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-200">{ws.owner_name}</div>
                          <div className="text-[10px] text-slate-400">
                            {ws.owner_email}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-amber-300 uppercase">
                          {ws.subscription_status}
                        </td>
                        <td className="px-4 py-3 text-slate-300">
                          {new Date(ws.expires_at).toLocaleDateString("id-ID")}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => void activateWorkspace(ws, 30)}
                              className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950"
                            >
                              +30 Hari
                            </button>
                            <button
                              type="button"
                              onClick={() => void suspendWorkspace(ws)}
                              className="rounded-lg border border-rose-500/40 px-2 py-1 text-[11px] text-rose-200"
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
            </section>
          )}
        </main>
      </div>
    </AuthGuard>
  );
}
