"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const NAV_ITEMS = [
  { href: "/products", label: "Produk" },
  { href: "/sales", label: "Penjualan" },
  { href: "/ranking", label: "Ranking" },
  { href: "/ai-studio", label: "AI Studio" },
  { href: "/laporan-wa", label: "Laporan WA" },
];

const ADMIN_EMAIL = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();

async function hardRefreshApp() {
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {}
  window.location.reload();
}

export default function ControlNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const saved =
      (localStorage.getItem("kau_ui_theme") as "light" | "dark" | null) ||
      "light";
    setTheme(saved);
    document.documentElement.setAttribute("data-kau-theme", saved);

    supabase.auth.getUser().then(({ data }) => {
      const email = (data.user?.email ?? "").toLowerCase();
      if (ADMIN_EMAIL && email === ADMIN_EMAIL) {
        setIsAdmin(true);
      }
    });
  }, []);

  useEffect(() => {
    let lastSpawn = 0;

    function spawnBubble(x: number, y: number, count = 1) {
      const isDark =
        document.documentElement.getAttribute("data-kau-theme") === "dark";

      for (let i = 0; i < count; i++) {
        const bubble = document.createElement("span");
        bubble.className = "kau-bubble-particle";

        const size = Math.floor(Math.random() * 12) + 8;
        const driftX = (Math.random() - 0.5) * 36;
        const offsetX = (Math.random() - 0.5) * 18;
        const offsetY = (Math.random() - 0.5) * 14;

        bubble.style.width = `${size}px`;
        bubble.style.height = `${size}px`;
        bubble.style.left = `${x + offsetX}px`;
        bubble.style.top = `${y + offsetY}px`;
        bubble.style.setProperty("--bx", `${driftX}px`);

        if (isDark) {
          bubble.style.background =
            "radial-gradient(circle at 30% 30%, rgba(253, 224, 71, 0.85), rgba(245, 158, 11, 0.18))";
          bubble.style.border = "1px solid rgba(251, 191, 36, 0.65)";
          bubble.style.boxShadow = "0 0 10px rgba(251, 191, 36, 0.35)";
        } else {
          bubble.style.background =
            "radial-gradient(circle at 30% 30%, rgba(255, 255, 255, 0.95), rgba(56, 189, 248, 0.32))";
          bubble.style.border = "1px solid rgba(14, 165, 233, 0.55)";
          bubble.style.boxShadow = "0 2px 8px rgba(14, 165, 233, 0.25)";
        }

        document.body.appendChild(bubble);
        setTimeout(() => bubble.remove(), 860);
      }
    }

    function handleMouseOver(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const card = target.closest(
        '[class*="rounded-2xl"], [class*="rounded-3xl"], input, select, button'
      );
      if (!card) return;
      const now = Date.now();
      if (now - lastSpawn < 90) return;
      lastSpawn = now;
      spawnBubble(e.clientX, e.clientY, 2);
    }

    function handleMouseMove(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const card = target.closest('[class*="rounded-2xl"], [class*="rounded-3xl"]');
      if (!card) return;
      const now = Date.now();
      if (now - lastSpawn < 110) return;
      lastSpawn = now;
      spawnBubble(e.clientX, e.clientY, 1);
    }

    document.addEventListener("mouseover", handleMouseOver, { passive: true });
    document.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => {
      document.removeEventListener("mouseover", handleMouseOver);
      document.removeEventListener("mousemove", handleMouseMove);
    };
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
          <span className="kau-brand-text">KAU Affiliate Center</span>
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

          {isAdmin && (
            <>
            <Link
              href="/office"
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                pathname?.startsWith("/office")
                  ? "bg-amber-400 text-slate-950 shadow-sm"
                  : "kau-nav-link"
              }`}
            >
              🏢 Kantor
            </Link>
            <Link
              href="/admin-paket"
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition sm:text-sm ${
                pathname?.startsWith("/admin-paket")
                  ? "bg-amber-400 text-slate-950 shadow-sm"
                  : "border border-amber-500/40 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20"
              }`}
            >
              👑 Izin & Sewa
            </Link>
          </>
          )}

          <button
            type="button"
            onClick={() => void hardRefreshApp()}
            title="Muat ulang & sinkronkan tampilan terbaru"
            className="rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-400 transition hover:bg-sky-500/20 sm:text-sm"
          >
            🔄 Refresh
          </button>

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
            onClick={() => void hardRefreshApp()}
            title="Muat ulang & sinkronkan tampilan terbaru"
            className="rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-400 transition hover:bg-sky-500/20 sm:text-sm"
          >
            🔄 Refresh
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




