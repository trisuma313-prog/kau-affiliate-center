"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/src/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Kalau sudah login, langsung ke dashboard
  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted && data.session) router.replace("/products");
    });
    return () => {
      mounted = false;
    };
  }, [router]);

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("invalid login")) {
        setErrorMsg("Email atau password tidak cocok. Periksa lagi lalu coba kembali.");
      } else if (msg.includes("not confirmed")) {
        setErrorMsg("Email belum dikonfirmasi. Konfirmasi dulu lewat Supabase.");
      } else {
        setErrorMsg("Tidak bisa masuk saat ini. Coba lagi sebentar lagi.");
      }
      setLoading(false);
      return;
    }

    router.replace("/products");
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#05070f] px-4 py-10 text-slate-100">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-amber-500/10 via-transparent to-transparent" />

      <div className="relative w-full max-w-md rounded-3xl border border-amber-500/10 bg-gradient-to-b from-slate-900/85 to-slate-950/95 p-7 shadow-2xl shadow-black/40 sm:p-8">
        <div className="mb-7 space-y-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <span className="flex h-4 w-4 items-center justify-center rounded bg-amber-500/20 text-[10px] font-extrabold">
              K
            </span>
            KAU Control Center
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Masuk Admin
          </h1>
          <p className="text-sm leading-relaxed text-slate-400">
            Kelola produk, penjualan, ranking, dan laporan dalam satu tempat.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-xs font-medium uppercase tracking-wider text-slate-400"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-600 transition focus:border-amber-400/60 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-medium uppercase tracking-wider text-slate-400"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-3 pl-4 pr-20 text-sm text-slate-100 placeholder:text-slate-600 transition focus:border-amber-400/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-0 px-4 text-xs font-medium text-slate-400 transition hover:text-amber-300"
              >
                {showPassword ? "Sembunyikan" : "Tampilkan"}
              </button>
            </div>
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300"
            >
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:from-amber-300 hover:to-amber-400 disabled:opacity-60"
          >
            {loading ? "Sedang masuk..." : "Masuk ke Control Center"}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-800/80 pt-4 text-center">
          <Link
            href="/"
            className="text-sm text-slate-400 transition hover:text-amber-300"
          >
            ← Lihat Etalase Publik
          </Link>
        </div>
      </div>
    </main>
  );
}