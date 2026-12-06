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

function isDarkColor(cssColor: string): boolean {
  if (!cssColor || cssColor === "transparent" || cssColor === "rgba(0, 0, 0, 0)") {
    return false;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = cssColor;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  if (a < 30) return false;
  // Hitung tingkat kecerahan (luminance): < 110 berarti latar gelap
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance < 110;
}

function syncSurfaceContrast(currentTheme: "light" | "dark") {
  if (typeof document === "undefined") return;
  const all = document.querySelectorAll<HTMLElement>(
    "div, section, article, aside, form, table, thead, tbody, tr, th, td, header, footer"
  );

  all.forEach((el) => {
    if (el.closest(".kau-topbar")) return;

    if (currentTheme === "dark") {
      if (el.dataset.kauCard === "light") {
        delete el.dataset.kauCard;
        el.style.removeProperty("background-color");
        el.style.removeProperty("background-image");
        el.style.removeProperty("border-color");
        el.style.removeProperty("color");
      }
      return;
    }

    const cls = typeof el.className === "string" ? el.className : "";
    const hasDarkClass =
      /bg-(slate|gray|zinc|neutral|stone)-(800|900|950)/.test(cls) ||
      /bg-\[#0/.test(cls);

    const computedBg = window.getComputedStyle(el).backgroundColor;

    if (hasDarkClass || isDarkColor(computedBg)) {
      el.dataset.kauCard = "light";
      el.style.setProperty("background-color", "#ffffff", "important");
      el.style.setProperty("background-image", "none", "important");
      el.style.setProperty("border-color", "#cbd5e1", "important");
      el.style.setProperty("color", "#0f172a", "important");
    }
  });
}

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
    syncSurfaceContrast(saved);
    const t1 = setTimeout(() => syncSurfaceContrast(saved), 150);
    const t2 = setTimeout(() => syncSurfaceContrast(saved), 600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [pathname]);

  useEffect(() => {
    syncSurfaceContrast(theme);
    const observer = new MutationObserver(() => {
      syncSurfaceContrast(theme);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [theme]);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    localStorage.setItem("kau_ui_theme", next);
    document.documentElement.setAttribute("data-kau-theme", next);
    syncSurfaceContrast(next);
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