"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const NAV_ITEMS = [
  { href: "/office", label: "🏢 Kantor" },
  { href: "/products", label: "Produk" },
  { href: "/sales", label: "Penjualan" },
  { href: "/ranking", label: "Ranking" },
  { href: "/ai-studio", label: "AI Studio" },
  { href: "/laporan-wa", label: "Laporan WA" },
];

export default function ControlNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved =
      (localStorage.getItem("kau_ui_theme") as "light" | "dark" | null) ||
      "light";
    setTheme(saved);
    document.documentElement.setAttribute("data-kau-theme", saved);
  }, []);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("kau_ui_theme", next);
    document.documentElement.setAttribute("data-kau-theme", next);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <header className="kau-topbar sticky top-0 z-30 border-b backdrop-blur print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-sm font-bold tracking-tight"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400 font-extrabold text-slate-950 shadow-sm">
            K
          </span>
          <span className="kau-brand-text">KAU Control Center</span>
        </Link>

        <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {NAV_ITEMS.map((item) => {
            const active = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? "bg-amber-400 text-slate-950 shadow-sm"
                    : "kau-nav-link"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={toggleTheme}
            title="Ganti Tema Cerah / Gelap"
            className="kau-theme-btn ml-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:text-sm"
          >
            {theme === "light" ? "☀️ Cerah" : "🌙 Gelap"}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="kau-logout-btn rounded-xl border px-3 py-1.5 text-xs font-medium transition sm:text-sm"
          >
            Keluar
          </button>
        </nav>
      </div>
    </header>
  );
}