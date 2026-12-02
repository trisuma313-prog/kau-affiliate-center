"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/src/lib/supabase";

// Opsional: isi NEXT_PUBLIC_ADMIN_EMAIL di .env.local (hanya untuk tampilan UI,
// keamanan data tetap dijaga oleh RLS di database).
const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();

export default function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let mounted = true;

    function isAllowed(email?: string | null): boolean {
      if (!ADMIN_EMAIL) return true;
      return (email ?? "").toLowerCase() === ADMIN_EMAIL;
    }

    async function check() {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (!mounted) return;

        if (error || !data.user || !isAllowed(data.user.email)) {
          setAuthenticated(false);
          router.replace("/login");
        } else {
          setAuthenticated(true);
        }
      } catch {
        if (mounted) router.replace("/login");
      } finally {
        if (mounted) setChecking(false);
      }
    }

    check();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!mounted) return;
        if (!session || !isAllowed(session.user.email)) {
          setAuthenticated(false);
          router.replace("/login");
        } else {
          setAuthenticated(true);
        }
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [router]);

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6">
        <p className="text-sm animate-pulse">Memeriksa sesi akun...</p>
      </div>
    );
  }

  if (!authenticated) return null;

  return <>{children}</>;
}