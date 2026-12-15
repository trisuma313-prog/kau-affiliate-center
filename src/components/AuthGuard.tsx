"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter, usePathname } from "next/navigation";
import { supabase } from "@/src/lib/supabase";

export default function AuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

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

        // Pastikan setiap user terdaftar tercatat di tabel user_access agar Owner bisa memantau & memberi izin sewa
        const { data: access } = await supabase
          .from("user_access")
          .select("user_id")
          .eq("user_id", data.user.id)
          .maybeSingle();

        if (!access) {
          await supabase.from("user_access").insert({
            user_id: data.user.id,
            email: data.user.email ?? "",
            is_approved: false,
            access_type: "free",
          });
        }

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

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center p-6">
        <p className="text-sm animate-pulse">Memuat ruang kerja Anda...</p>
      </div>
    );
  }

  if (!authenticated) return null;

  return <>{children}</>;
}
