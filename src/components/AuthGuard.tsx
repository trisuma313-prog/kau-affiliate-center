"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/src/lib/supabase";

const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();

export default function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [vipCodeInput, setVipCodeInput] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemFeedback, setRedeemFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let mounted = true;

    async function verifyUser() {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!mounted) return;

        if (error || !data.user) {
          setAuthenticated(false);
          router.replace("/login");
          return;
        }

        const email = (data.user.email ?? "").toLowerCase();
        setUserEmail(email);

        if (ADMIN_EMAIL && email === ADMIN_EMAIL) {
          setAuthenticated(true);
          setPendingApproval(false);
          return;
        }

        const { data: access } = await supabase
          .from("user_access")
          .select("is_approved, expires_at")
          .eq("user_id", data.user.id)
          .maybeSingle();

        if (!access) {
          await supabase.from("user_access").insert({
            user_id: data.user.id,
            email: data.user.email ?? "",
            is_approved: false,
          });
          setPendingApproval(true);
          setAuthenticated(false);
          return;
        }

        const expired =
          access.expires_at && new Date(access.expires_at).getTime() < Date.now();

        if (!access.is_approved || expired) {
          setPendingApproval(true);
          setAuthenticated(false);
          return;
        }

        setPendingApproval(false);
        setAuthenticated(true);
      } catch {
        if (mounted) router.replace("/login");
      } finally {
        if (mounted) setChecking(false);
      }
    }

    verifyUser();
    return () => {
      mounted = false;
    };
  }, [router, pathname]);

  async function handleRedeemVipCode(e: React.FormEvent) {
    e.preventDefault();
    const cleanCode = vipCodeInput.trim();
    if (!cleanCode) return;

    setRedeeming(true);
    setRedeemFeedback(null);

    const { data, error } = await supabase.rpc("redeem_vip_code", {
      input_code: cleanCode,
    });

    setRedeeming(false);

    if (error) {
      setRedeemFeedback({
        ok: false,
        text: `Gagal memverifikasi kode: ${error.message}`,
      });
      return;
    }

    const res = data as { ok?: boolean; message?: string } | null;
    if (res?.ok) {
      setRedeemFeedback({
        ok: true,
        text: res.message || "Kode VIP berhasil diaktifkan!",
      });
      setTimeout(() => {
        setPendingApproval(false);
        setAuthenticated(true);
      }, 900);
    } else {
      setRedeemFeedback({
        ok: false,
        text: res?.message || "Kode khusus tidak valid.",
      });
    }
  }

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6">
        <p className="text-sm animate-pulse">Memeriksa izin akses akun...</p>
      </div>
    );
  }

  if (pendingApproval) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full rounded-3xl border border-amber-500/30 bg-slate-900/95 p-6 space-y-5 shadow-2xl">
          <div className="text-center space-y-2">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center text-2xl">
              👑
            </div>
            <h2 className="text-xl font-bold text-white">
              Aktivasi Lisensi KAU Affiliate Center
            </h2>
            <p className="text-xs leading-relaxed text-slate-400">
              Akun <span className="text-amber-300 font-semibold">{userEmail}</span> memerlukan paket langganan berbayar atau <span className="text-emerald-300 font-semibold">Kode Khusus VIP Keluarga</span> untuk membuka Kantor 3D &amp; Mesin Affiliate.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              1. Pengguna Umum (Paket Sewa)
            </p>
            <p className="text-xs text-slate-400">
              Pilih paket bulanan atau tahunan untuk mendapatkan akses penuh ruang kerja pribadi Anda.
            </p>
            <Link
              href="/sewa"
              className="block w-full rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 py-2.5 text-center text-xs font-bold text-slate-950 hover:from-amber-300 hover:to-amber-400 transition"
            >
              Lihat Harga Paket &amp; Aktivasi →
            </Link>
          </div>

          <form
            onSubmit={handleRedeemVipCode}
            className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-3"
          >
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              2. Punya Kode Khusus Keluarga / VIP?
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={vipCodeInput}
                onChange={(e) => setVipCodeInput(e.target.value.toUpperCase())}
                placeholder="Masukkan kode (cth: KELUARGA-KAU)"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-white placeholder:normal-case placeholder:font-normal focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={redeeming || !vipCodeInput.trim()}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {redeeming ? "Cek..." : "Aktifkan"}
              </button>
            </div>
            {redeemFeedback && (
              <p
                className={`text-xs font-medium ${
                  redeemFeedback.ok ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {redeemFeedback.text}
              </p>
            )}
          </form>

          <button
            type="button"
            onClick={async () => {
              await supabase.auth.signOut();
              router.replace("/login");
            }}
            className="w-full rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            Keluar / Ganti Akun
          </button>
        </div>
      </div>
    );
  }

  if (!authenticated) return null;

  return <>{children}</>;
}
