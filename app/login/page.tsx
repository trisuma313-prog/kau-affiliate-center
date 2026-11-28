"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/src/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      setErrorMsg("Email atau password salah: " + error.message);
      setLoading(false);
      return;
    }

    router.push("/products");
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white p-6 flex items-center justify-center">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="mb-6">
          <span className="inline-block text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-500/15 text-orange-400 mb-2">
            AI Affiliate Control Center
          </span>
          <h1 className="text-2xl font-bold">🔐 Login Akun Admin</h1>
          <p className="text-sm text-slate-400 mt-1">
            Masuk untuk mengelola produk, Asisten AI, dan laporan WhatsApp.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-300 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full rounded-lg px-4 py-2.5 bg-slate-800 border border-slate-700 text-sm focus:outline-none focus:border-orange-500"
            />
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg px-4 py-2.5 bg-slate-800 border border-slate-700 text-sm focus:outline-none focus:border-orange-500"
            />
          </div>

          {errorMsg && (
            <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg p-3">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 transition-colors py-2.5 px-4 rounded-lg font-semibold text-sm"
          >
            {loading ? "Sedang masuk..." : "Masuk ke Control Center"}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-800 text-center">
          <Link
            href="/"
            className="text-sm text-slate-400 hover:text-white transition-colors"
          >
            ← Lihat Etalase Publik
          </Link>
        </div>
      </div>
    </main>
  );
}