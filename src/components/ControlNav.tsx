"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#05070f]/90 backdrop-blur print:hidden">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-sm font-bold tracking-tight text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400 font-extrabold text-slate-950">
            K
          </span>
          <span>KAU Control Center</span>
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
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:bg-slate-900 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={handleLogout}
            className="ml-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:text-rose-300 sm:text-sm"
          >
            Keluar
          </button>
        </nav>
      </div>
    </header>
  );
}