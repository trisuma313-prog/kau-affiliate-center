"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/src/lib/supabase";

const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();

export default function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [userEmail, setUserEmail] = useState("");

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
  }, [router]);

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6">
        <p className="text-sm animate-pulse">Memeriksa izin akses akun...</p>
      </div>
    );
  }

  if (pendingApproval) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl border border-amber-500/30 bg-slate-900/90 p-6 text-center space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center text-2xl">
            ⏳
          </div>
          <h2 className="text-xl font-bold text-white">
            Menunggu Persetujuan Admin
          </h2>
          <p className="text-sm text-slate-400">
            Akun <span className="text-amber-300 font-medium">{userEmail}</span> telah terdaftar, namun memerlukan aktivasi lisensi dari Owner KAU Tower HQ sebelum dapat digunakan.
          </p>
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
