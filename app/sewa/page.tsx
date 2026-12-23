"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../../src/lib/supabase";
import { ADMIN_WA_INTL, RAW_ADMIN_WA_LOCAL, buildWhatsAppUrl } from "../../src/lib/whatsappContact";

const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();
const APK_DOWNLOAD_URL = "/kau-affiliate-center.apk";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface SubscriptionPlan {
  id: string;
  name: string;
  billing_cycle: "monthly" | "yearly";
  price_idr: number;
  max_products: number;
  max_staff: number;
  features: string[];
}

interface VipCodeRow {
  id: number;
  code: string;
  label: string;
  max_uses: number;
  used_count: number;
  duration_days: number | null;
  is_active: boolean;
}

interface UserAccessRow {
  user_id: string;
  email: string;
  is_approved: boolean;
  access_type?: string | null;
  redeemed_code?: string | null;
  expires_at?: string | null;
}

export default function SewaPlatformPage() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("pro_yearly");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [brandName, setBrandName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [isOwnerAdmin, setIsOwnerAdmin] = useState(false);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [myAccess, setMyAccess] = useState<UserAccessRow | null>(null);
  const [copiedBio, setCopiedBio] = useState(false);

  const [vipCodes, setVipCodes] = useState<VipCodeRow[]>([]);
  const [usersList, setUsersList] = useState<UserAccessRow[]>([]);
  const [newCode, setNewCode] = useState("");
  const [newLabel, setNewLabel] = useState("Akses VIP Keluarga");
  const [newMaxUses, setNewMaxUses] = useState("5");
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [changingPass, setChangingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [pwaInstalledMsg, setPwaInstalledMsg] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  async function handleInstallPwa() {
    if (!deferredPrompt) {
      setPwaInstalledMsg(
        "Browser belum memunculkan prompt otomatis. Silakan klik ikon titik tiga (⋮) di Chrome/Edge lalu pilih 'Install aplikasi' atau 'Tambahkan ke layar utama'."
      );
      return;
    }
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setPwaInstalledMsg("✅ Aplikasi sedang dipasang ke layar utama perangkat Anda!");
    }
    setDeferredPrompt(null);
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPasswordInput.trim().length < 6) {
      setPassMsg({ ok: false, text: "Password baru minimal 6 karakter." });
      return;
    }
    setChangingPass(true);
    setPassMsg(null);
    const { error } = await supabase.auth.updateUser({
      password: newPasswordInput.trim(),
    });
    setChangingPass(false);
    if (error) {
      setPassMsg({ ok: false, text: `Gagal mengubah password: ${error.message}` });
      return;
    }
    setNewPasswordInput("");
    setPassMsg({ ok: true, text: "Password berhasil diubah! Gunakan password baru ini saat login berikutnya." });
  }

  const [guestVipCode, setGuestVipCode] = useState("");
  const [guestRedeeming, setGuestRedeeming] = useState(false);
  const [guestVipMsg, setGuestVipMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleGuestRedeemVip(e: React.FormEvent) {
    e.preventDefault();
    const clean = guestVipCode.trim();
    if (!clean) return;
    setGuestRedeeming(true);
    setGuestVipMsg(null);
    const { data, error } = await supabase.rpc("redeem_vip_code", {
      input_code: clean,
    });
    setGuestRedeeming(false);
    if (error) {
      setGuestVipMsg({ ok: false, text: `Gagal verifikasi kode: ${error.message}` });
      return;
    }
    const res = data as { ok?: boolean; message?: string } | null;
    if (res?.ok) {
      setGuestVipMsg({
        ok: true,
        text: res.message || "Kode VIP aktif! Jeda 30 menit dihapus selamanya.",
      });
      setGuestVipCode("");
      // Refresh status akun
      const { data: uData } = await supabase.auth.getUser();
      if (uData.user?.id) {
        const { data: acc } = await supabase
          .from("user_access")
          .select("*")
          .eq("user_id", uData.user.id)
          .maybeSingle();
        if (acc) setMyAccess(acc as UserAccessRow);
      }
    } else {
      setGuestVipMsg({
        ok: false,
        text: res?.message || "Kode VIP tidak valid atau kuota sudah habis.",
      });
    }
  }

  const ADMIN_WA = process.env.NEXT_PUBLIC_ADMIN_WA || ADMIN_WA_INTL;

  async function loadAdminControls() {
    const { data: codesData } = await supabase
      .from("vip_codes")
      .select("*")
      .order("id", { ascending: false });
    if (codesData) setVipCodes(codesData as VipCodeRow[]);

    const { data: usersData } = await supabase
      .from("user_access")
      .select("*")
      .order("email", { ascending: true });
    if (usersData) setUsersList(usersData as UserAccessRow[]);
  }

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

    supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user) return;
      const email = (user.email ?? "").toLowerCase();
      setCurrentUserEmail(email);

      if (ADMIN_EMAIL && email === ADMIN_EMAIL) {
        setIsOwnerAdmin(true);
        loadAdminControls();
      }

      const { data: acc } = await supabase
        .from("user_access")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (acc) setMyAccess(acc as UserAccessRow);
    });
  }, []);

  async function handleCreateVipCode(e: React.FormEvent) {
    e.preventDefault();
    const clean = newCode.trim().toUpperCase().replace(/\s+/g, "-");
    if (!clean) return;

    setAdminMsg(null);
    const { error } = await supabase.from("vip_codes").insert({
      code: clean,
      label: newLabel.trim() || "Akses VIP Keluarga",
      max_uses: Math.max(1, Number(newMaxUses) || 5),
      duration_days: null,
      is_active: true,
    });

    if (error) {
      setAdminMsg(`Gagal membuat kode: ${error.message}`);
      return;
    }

    setNewCode("");
    setAdminMsg(`Kode VIP "${clean}" berhasil dibuat! Bagikan kode ini ke keluarga Anda.`);
    loadAdminControls();
  }

  async function toggleUserApproval(targetUser: UserAccessRow) {
    const nextApproved = !targetUser.is_approved;
    await supabase
      .from("user_access")
      .update({
        is_approved: nextApproved,
        access_type: nextApproved ? "paid" : targetUser.access_type,
      })
      .eq("user_id", targetUser.user_id);
    loadAdminControls();
  }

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

    setMessage(
      "Workspace berhasil dibuat! Mengarahkan ke WhatsApp untuk aktivasi paket..."
    );
    window.open(
      buildWhatsAppUrl(
        `Halo MAS KU (${RAW_ADMIN_WA_LOCAL}), saya ingin mengaktifkan sewa KAU Center & KAU Tower 3D:\n• Nama: ${ownerName.trim()}\n• Nama Kantor/Brand: ${brandName.trim()} (${slug})\n• Paket: ${selectedPlan.name} (${hargaText})\nMohon info rekening/QRIS aktivasi. Terima kasih!`,
        ADMIN_WA
      ),
      "_blank"
    );
  }

  // Hitung status masa aktif langganan user
  let daysLeft: number | null = null;
  let expiresLabel: string | null = null;
  if (myAccess?.expires_at) {
    const expTime = new Date(myAccess.expires_at).getTime();
    if (Number.isFinite(expTime)) {
      daysLeft = Math.ceil((expTime - Date.now()) / (1000 * 60 * 60 * 24));
      expiresLabel = new Date(myAccess.expires_at).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
  }

  const bioUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/bio`
      : "https://kau-affiliate-center.vercel.app/bio";

  return (
    <main className="min-h-screen bg-[#03050b] px-4 py-10 text-slate-100 sm:px-6">
      <div className="mx-auto mb-4 flex max-w-5xl items-center justify-between px-4 pt-4">
        <Link
          href="/products"
          className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-white/90 px-4 py-2 text-xs font-semibold text-slate-800 shadow-sm transition hover:border-amber-500 hover:bg-amber-50"
        >
          ← Kembali ke Dashboard
        </Link>
        <Link
          href="/login"
          className="text-xs font-semibold text-amber-400 hover:underline"
        >
          Masuk Akun →
        </Link>
      </div>

      <div className="mx-auto max-w-5xl space-y-8">
        {/* Panel Status Langganan & Bio Link Publik (tampil jika user sudah login) */}
        {currentUserEmail && (
          <section className="rounded-3xl border border-amber-500/30 bg-slate-900/90 p-5 shadow-lg space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Status Akun Anda ({currentUserEmail})
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {isOwnerAdmin ? (
                    <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                      👑 Owner / Admin (Akses Penuh Permanen)
                    </span>
                  ) : myAccess?.is_approved ? (
                    daysLeft !== null ? (
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          daysLeft <= 7
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        ✅ Aktif s/d {expiresLabel} ({daysLeft > 0 ? `sisa ${daysLeft} hari` : "berakhir hari ini"})
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                        ✅ VIP Aktif Permanen{myAccess.redeemed_code ? ` (${myAccess.redeemed_code})` : ""}
                      </span>
                    )
                  ) : (
                    <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-300">
                      ⏳ Mode Gratis (Jeda 30 menit / produk)
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(bioUrl);
                    setCopiedBio(true);
                    setTimeout(() => setCopiedBio(false), 1800);
                  }}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50"
                >
                  {copiedBio ? "✓ Link Bio Tersalin" : "🔗 Salin Link Bio (/bio)"}
                </button>
                {!isOwnerAdmin && daysLeft !== null && daysLeft <= 7 && (
                  <a
                    href={buildWhatsAppUrl(
                      `Halo MAS KU (${RAW_ADMIN_WA_LOCAL}), saya ingin perpanjang paket sewa KAU Affiliate Center untuk akun ${currentUserEmail}.`,
                      ADMIN_WA
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    Perpanjang via WA →
                  </a>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Kotak Download APK Android & Install PWA */}
        <section className="rounded-3xl border border-cyan-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-slate-950 p-6 shadow-xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-bold text-cyan-300">
                📲 Aplikasi Android &amp; Desktop (Tanpa Play Store)
              </span>
              <h2 className="mt-2 text-lg font-extrabold text-white sm:text-xl">
                Pasang KAU Affiliate Center di HP / Laptop Anda
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Akses lebih cepat langsung dari layar utama seperti aplikasi asli, hemat memori, dan selalu dapat update otomatis.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleInstallPwa}
                className="rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-sm transition hover:from-cyan-300 hover:to-sky-400"
              >
                ⚡ Install Aplikasi (PWA)
              </button>
              <a
                href={APK_DOWNLOAD_URL}
                download
                className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
              >
                🤖 Download APK Android
              </a>
            </div>
          </div>

          {pwaInstalledMsg && (
            <p className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-200">
              {pwaInstalledMsg}
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-4 text-xs text-slate-300 space-y-1.5">
              <p className="font-bold text-cyan-300">Cara Install PWA di Android / Laptop (Chrome):</p>
              <p>1. Klik tombol <strong>Install Aplikasi (PWA)</strong> di atas, atau buka menu titik tiga (⋮).</p>
              <p>2. Pilih <strong>Tambahkan ke layar utama / Install app</strong> — ikon langsung muncul!</p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-950/75 p-4 text-xs text-slate-300 space-y-1.5">
              <p className="font-bold text-emerald-300">Cara Install APK Manual (Android):</p>
              <p>1. Klik <strong>Download APK Android</strong>, lalu buka file hasil unduhan.</p>
              <p>2. Jika diminta izin, aktifkan <strong>Izinkan dari sumber ini</strong> → pilih <strong>Install</strong>.</p>
            </div>
          </div>
        </section>

        {/* Form Redeem Kode VIP untuk Tamu / Keluarga */}
        <section className="rounded-3xl border border-emerald-500/30 bg-slate-900/90 p-5 shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              🎟️ Punya Kode VIP / Keluarga?
            </h2>
            <span className="text-[11px] text-emerald-300">Aktifkan Akses Penuh</span>
          </div>
          <form onSubmit={handleGuestRedeemVip} className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              value={guestVipCode}
              onChange={(e) => setGuestVipCode(e.target.value.toUpperCase())}
              placeholder="Masukkan kode VIP Anda (contoh: KELUARGA-TRI)"
              className="min-w-[220px] flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-bold uppercase text-white focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={guestRedeeming || !guestVipCode.trim()}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {guestRedeeming ? "Memverifikasi..." : "Aktifkan Kode VIP"}
            </button>
          </form>
          {guestVipMsg && (
            <p className={`text-xs font-medium ${guestVipMsg.ok ? "text-emerald-300" : "text-rose-300"}`}>
              {guestVipMsg.text}
            </p>
          )}
        </section>

        <section className="rounded-3xl border border-slate-800 bg-slate-900/90 p-5 shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              🔑 Ubah Password Akun Login
            </h2>
            <span className="text-[11px] text-slate-400">Minimal 6 karakter</span>
          </div>
          <form onSubmit={handleChangePassword} className="flex flex-wrap gap-2">
            <input
              type="password"
              minLength={6}
              required
              value={newPasswordInput}
              onChange={(e) => setNewPasswordInput(e.target.value)}
              placeholder="Ketik password baru Anda..."
              className="min-w-[220px] flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={changingPass || newPasswordInput.trim().length < 6}
              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              {changingPass ? "Menyimpan..." : "Simpan Password Baru"}
            </button>
          </form>
          {passMsg && (
            <p className={`text-xs font-medium ${passMsg.ok ? "text-emerald-300" : "text-rose-300"}`}>
              {passMsg.text}
            </p>
          )}
        </section>

        {isOwnerAdmin && (
          <section className="rounded-3xl border border-emerald-500/40 bg-slate-900/95 p-6 shadow-2xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
              <div>
                <span className="inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300">
                  👑 Kontrol Owner KAU Tower HQ
                </span>
                <h2 className="mt-1 text-lg font-extrabold text-white">
                  Kode Khusus VIP Keluarga (Gratis) &amp; Persetujuan Akun Berbayar
                </h2>
              </div>
            </div>

            <form onSubmit={handleCreateVipCode} className="grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                placeholder="Kode (cth: KELUARGA-TRI)"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs font-bold uppercase text-white focus:border-emerald-400 focus:outline-none"
              />
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Keterangan (cth: Adik / Sepupu)"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
              />
              <input
                type="number"
                min={1}
                value={newMaxUses}
                onChange={(e) => setNewMaxUses(e.target.value)}
                placeholder="Kuota Orang"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                + Buat Kode VIP
              </button>
            </form>

            {adminMsg && (
              <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                {adminMsg}
              </p>
            )}

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Daftar Kode Khusus VIP Keluarga
              </h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {vipCodes.map((vc) => (
                  <div
                    key={vc.id}
                    className="flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-extrabold tracking-wider text-emerald-300">
                        {vc.code}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {vc.label} • Terpakai {vc.used_count}/{vc.max_uses} akun
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(vc.code)}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
                    >
                      Salin Kode
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Daftar Akun Pengguna ({usersList.length})
              </h3>
              <div className="space-y-2">
                {usersList.map((u) => (
                  <div
                    key={u.user_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{u.email || u.user_id}</p>
                      <p className="text-[11px] text-slate-400">
                        Status:{" "}
                        <span className={u.is_approved ? "text-emerald-400 font-bold" : "text-amber-400"}>
                          {u.is_approved ? "AKTIF" : "MENUNGGU BAYAR / KODE"}
                        </span>
                        {u.redeemed_code ? ` • Kode VIP: ${u.redeemed_code}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleUserApproval(u)}
                      className={`rounded-lg px-3 py-1.5 font-bold ${
                        u.is_approved
                          ? "bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                          : "bg-amber-400 text-slate-950 hover:bg-amber-300"
                      }`}
                    >
                      {u.is_approved ? "Nonaktifkan" : "Setujui Bayar"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        <div className="text-center">
          <span className="inline-flex rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
            KAU Tower SaaS • Sistem Kantor 3D &amp; Affiliate
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-4xl">
            Sewa Kantor Virtual 3D &amp; Mesin Affiliate Anda Sendiri
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-400">
            Setiap akun memiliki ruang kerja pribadi yang 100% terpisah: katalog produk, link pintar anti-blokir, AI Studio konten, dan 5 kepala divisi AI di dalam gedung 3D interaktif.
          </p>
        </div>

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
                  <li>✅ Maksimal {plan.max_products} Produk Katalog Pribadi</li>
                  <li>✅ {plan.max_staff} Kepala Divisi AI di Kantor 3D (Data Terisolasi)</li>
                  {Array.isArray(plan.features) &&
                    plan.features.map((feat, i) => <li key={i}>✅ {feat}</li>)}
                </ul>
              </button>
            );
          })}
        </div>

        <form
          onSubmit={handleOrderSubmit}
          className="mx-auto max-w-xl space-y-4 rounded-3xl border border-slate-800 bg-slate-900/85 p-6"
        >
          <h3 className="text-base font-bold text-white">
            Buat Kantor 3D &amp; Ruang Kerja Pribadi Anda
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