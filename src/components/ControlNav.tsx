"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "../lib/supabase";

export default function ControlNav() {
  const pathname = usePathname();
  const router = useRouter();

  const navItems = [
    { href: "/products", label: "Produk" },
    { href: "/sales", label: "Penjualan" },
    { href: "/ai-studio", label: "AI Studio" },
    { href: "/reports", label: "Laporan WA" },
  ];

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-30 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm sm:text-base font-bold tracking-tight text-white hover:text-amber-400 transition-colors truncate"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/30 text-amber-400 text-xs font-extrabold">
              K
            </span>
            <span className="truncate">KAU Control Center</span>
          </Link>
          <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            Aktif
          </span>
        </div>

        <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all ${
                  isActive
                    ? "bg-amber-500 text-slate-950 font-semibold shadow-sm shadow-amber-500/20"
                    : "text-slate-300 hover:text-white hover:bg-slate-900 border border-transparent hover:border-slate-800"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <div className="h-4 w-px bg-slate-800 mx-0.5 hidden sm:block" />

          <button
            type="button"
            onClick={handleLogout}
            className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20 transition-all"
          >
            Keluar
          </button>
        </nav>
      </div>
    </header>
  );
}