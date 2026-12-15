"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/src/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  async function handleForgotPassword() {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg("Masukkan alamat email Anda di kolom Email terlebih dahulu, lalu klik Lupa Password.");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    setInfoMsg("");
    const redirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/sewa` : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo,
    });
    setLoading(false);
    if (error) {
      setErrorMsg(`Gagal mengirim email reset password: ${error.message}`);
      return;
    }
    setInfoMsg(
      `Tautan reset password telah dikirim ke ${cleanEmail}. Silakan cek kotak masuk / folder Spam email Anda.`
    );
  }

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted && data.session) router.replace("/products");
    });
    return () => {
      mounted = false;
    };
  }, [router]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    setInfoMsg("");

    const cleanEmail = email.trim();

    if (authMode === "register") {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
      });

      if (error) {
        setErrorMsg(`Gagal mendaftar: ${error.message}`);
        setLoading(false);
        return;
      }

      if (data.session) {
        router.replace("/products");
        return;
      }

      setInfoMsg(
        "Pendaftaran berhasil! Cek inbox email Anda untuk konfirmasi (jika diminta), lalu langsung masuk."
      );
      setAuthMode("login");
      setLoading(false);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("invalid login")) {
        setErrorMsg("Email atau password tidak cocok. Periksa lagi lalu coba kembali.");
      } else if (msg.includes("not confirmed")) {
        setErrorMsg("Email belum dikonfirmasi. Silakan cek kotak masuk email Anda.");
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

      <div className="relative w-full max-w-md rounded-3xl border border-amber-500/15 bg-gradient-to-b from-slate-900/90 to-slate-950/95 p-7 shadow-2xl shadow-black/40 sm:p-8 space-y-6">
        <div className="space-y-2.5">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <span className="flex h-4 w-4 items-center justify-center rounded bg-amber-500/20 text-[10px] font-extrabold">
              K
            </span>
            KAU Affiliate Center &amp; Tower 3D
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {authMode === "login" ? "Masuk Ruang Kerja" : "Daftar Akun Baru"}
          </h1>
          <p className="text-xs leading-relaxed text-slate-400 sm:text-sm">
            {authMode === "login"
              ? "Kelola katalog produk pribadi, link pantau, laporan, dan kantor 3D Anda."
              : "Daftar gratis dengan email Anda untuk mendapatkan katalog pribadi siap pakai & akses Kantor 3D."}
          </p>
        </div>

        {/* Switch Masuk / Daftar */}
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 text-xs">
          <button
            type="button"
            onClick={() => {
              setAuthMode("login");
              setErrorMsg("");
            }}
            className={`rounded-lg py-2 font-semibold transition ${
              authMode === "login"
                ? "bg-amber-400 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Masuk Akun
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode("register");
              setErrorMsg("");
            }}
            className={`rounded-lg py-2 font-semibold transition ${
              authMode === "register"
                ? "bg-emerald-400 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Daftar Baru (Gratis)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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
              Password (Minimal 6 karakter)
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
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
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300"
            >
              {errorMsg}
            </p>
          )}

          {infoMsg && (
            <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              {infoMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-3 text-sm font-bold text-slate-950 transition hover:from-amber-300 hover:to-amber-400 disabled:opacity-60"
          >
            {loading
              ? "Memproses..."
              : authMode === "login"
              ? "Masuk ke Control Center"
              : "Daftar & Buka Katalog Pribadi"}
          </button>
        </form>

        {/* Opsi Tamu / Pengunjung */}
        <div className="border-t border-slate-800/80 pt-4 space-y-2.5 text-center">
          <Link
            href="/"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-xs font-semibold text-amber-300 transition hover:border-amber-400/50 hover:bg-slate-800"
          >
            👀 Lanjut sebagai Tamu (Lihat Katalog Produk)
          </Link>
          <p className="text-[11px] text-slate-500">
            Pengunjung tamu dapat melihat seluruh rekomendasi katalog tanpa perlu membuat akun.
          </p>
        </div>
      </div>
    </main>
  );
}
