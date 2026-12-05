"use client";

import { useEffect, useMemo, useState } from "react";
import { supabasePublic as supabase } from "../../src/lib/supabase";

type StaffId = "kau" | "kami" | "dia" | "kamu" | "saya";
type OfficeMode = "auto" | "work" | "lounge" | "fun";
type ZoneId =
  | "suite-kau"
  | "lab-kami"
  | "studio-dia"
  | "warroom-kamu"
  | "obs-saya"
  | "vip-lounge"
  | "fun-arena";

interface Staff3D {
  id: StaffId;
  name: string;
  role: string;
  division: string;
  roomTitle: string;
  workZone: ZoneId;
  accentHex: string;
  glowColor: string;
  suitColor: string;
  hairColor: string;
  accessory: string;
  workStatus: string;
  loungeStatus: string;
  funStatus: string;
  funIcon: string;
  greetingMorning: string;
  greetingDay: string;
  greetingEvening: string;
}

interface ChatMessage {
  id: string;
  sender: "user" | "staff";
  staffId: StaffId;
  text: string;
  time: string;
}

interface ProductSummary {
  id: number;
  name: string;
  click_count: number | null;
}

const STAFF_3D: Staff3D[] = [
  {
    id: "kau",
    name: "Kau",
    role: "Chief Operating Officer",
    division: "Komando Utama",
    roomTitle: "Executive Command Suite",
    workZone: "suite-kau",
    accentHex: "#fbbf24",
    glowColor: "rgba(251, 191, 36, 0.5)",
    suitColor: "from-amber-400 to-amber-600",
    hairColor: "bg-slate-900",
    accessory: "👔",
    workStatus: "Mengoordinasikan seluruh divisi & laporan MAS KU",
    loungeStatus: "Menyeruput Espresso & meninjau strategi besok di Lounge",
    funStatus: "Main Mini Golf Eksekutif sambil memantau suasana tim",
    funIcon: "⛳",
    greetingMorning: "Selamat pagi, MAS KU! Gedung kantor dan seluruh fasilitas siap beroperasi.",
    greetingDay: "Siang, MAS KU! Semua divisi aktif di ruangannya masing-masing.",
    greetingEvening: "Malam, MAS KU! Silakan cek ruang kerja atau arena hiburan tim.",
  },
  {
    id: "kami",
    name: "Kami",
    role: "Lead Engineer",
    division: "KAU-Core",
    roomTitle: "Core Server & Dev Lab",
    workZone: "lab-kami",
    accentHex: "#22d3ee",
    glowColor: "rgba(34, 211, 238, 0.5)",
    suitColor: "from-cyan-400 to-blue-600",
    hairColor: "bg-zinc-900",
    accessory: "💻",
    workStatus: "Menjaga server Vercel, Open Graph & trigger Supabase",
    loungeStatus: "Ngopi hitam santai di Espresso Bar setelah deploy",
    funStatus: "Mabar PS5 Racing Simulator di Arena Hiburan",
    funIcon: "🎮",
    greetingMorning: "Pagi MAS KU! Server Lab dingin dan stabil, siap dukung seluruh gedung.",
    greetingDay: "Halo MAS KU! Semua jalur API & database berjalan kencang tanpa hambatan.",
    greetingEvening: "Malam MAS KU! Lagi santai melepas penat setelah bereskan sistem.",
  },
  {
    id: "dia",
    name: "Dia",
    role: "Creative Strategist",
    division: "KAU-Konten",
    roomTitle: "Creative & Content Studio",
    workZone: "studio-dia",
    accentHex: "#f472b6",
    glowColor: "rgba(244, 114, 182, 0.5)",
    suitColor: "from-pink-400 to-rose-600",
    hairColor: "bg-amber-950",
    accessory: "🎨",
    workStatus: "Meracik naskah FB Pro & visual katalog produk viral",
    loungeStatus: "Ngemil croissant & cari inspirasi segar di VIP Lounge",
    funStatus: "Karaoke lagu hits & dengar musik di Lounge Hiburan",
    funIcon: "🎤",
    greetingMorning: "Pagi MAS KU! Studio konten sudah siap produksi ide-ide segar hari ini!",
    greetingDay: "Siang MAS KU! Baru selesai poles hook konten biar makin ramai interaksi.",
    greetingEvening: "Malam MAS KU! Lagi cari mood segar biar besok makin kreatif.",
  },
  {
    id: "kamu",
    name: "Kamu",
    role: "Ads Specialist",
    division: "KAU-Ads",
    roomTitle: "Performance Ads War-Room",
    workZone: "warroom-kamu",
    accentHex: "#34d399",
    glowColor: "rgba(52, 211, 153, 0.5)",
    suitColor: "from-emerald-400 to-teal-600",
    hairColor: "bg-neutral-900",
    accessory: "🚀",
    workStatus: "Mengkalibrasi audiens & efisiensi CPC Meta Ads",
    loungeStatus: "Istirahat di sofa kulit Lounge sambil pantau tren",
    funStatus: "Tanding Biliar 8-Ball di Arena Hiburan kantor",
    funIcon: "🎱",
    greetingMorning: "Pagi MAS KU! War-Room iklan siap tancap gas kapan pun MAS KU beri aba-aba.",
    greetingDay: "Siang MAS KU! Struktur kampanye hemat budget sudah terkalibrasi rapi.",
    greetingEvening: "Malam MAS KU! Lagi santai sebentar sebelum baca performa jam malam.",
  },
  {
    id: "saya",
    name: "Saya",
    role: "Data & Conversion Analyst",
    division: "KAU-Pantau",
    roomTitle: "Data & Analytics Observatory",
    workZone: "obs-saya",
    accentHex: "#a78bfa",
    glowColor: "rgba(167, 139, 250, 0.5)",
    suitColor: "from-violet-400 to-purple-600",
    hairColor: "bg-stone-900",
    accessory: "📊",
    workStatus: "Menganalisis klik real-time per kanal (WA, FB, Katalog, Ads)",
    loungeStatus: "Menyeruput teh hangat di Sky Pantry",
    funStatus: "Nonton film pendek & musik santai di Mini Cinema",
    funIcon: "🍿",
    greetingMorning: "Pagi MAS KU! Hologram data klik di Observatory sudah sinkron penuh.",
    greetingDay: "Siang MAS KU! Setiap klik masuk langsung menyala di radar Saya.",
    greetingEvening: "Malam MAS KU! Rekap harian rapi dan sinkron 100% di semua menu.",
  },
];

// Posisi duduk di Ruang Kerja masing-masing
const WORK_COORDS: Record<StaffId, { x: number; y: number }> = {
  kau: { x: 17, y: 26 },
  kami: { x: 50, y: 25 },
  dia: { x: 83, y: 26 },
  kamu: { x: 17, y: 74 },
  saya: { x: 83, y: 74 },
};

// Posisi duduk santai di Sky VIP Lounge (tengah-kiri bawah)
const LOUNGE_COORDS: Record<StaffId, { x: number; y: number }> = {
  kau: { x: 42, y: 63 },
  kami: { x: 35, y: 73 },
  dia: { x: 48, y: 73 },
  kamu: { x: 37, y: 83 },
  saya: { x: 47, y: 83 },
};

// Posisi bermain di Arena Hiburan & Game Zone (tengah-kanan bawah)
const FUN_COORDS: Record<StaffId, { x: number; y: number }> = {
  kau: { x: 64, y: 62 },
  kami: { x: 57, y: 72 },
  dia: { x: 69, y: 72 },
  kamu: { x: 58, y: 83 },
  saya: { x: 68, y: 83 },
};

function getWibSchedule(now: Date) {
  const wibStr = now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" });
  const wib = new Date(wibStr);
  const hour = wib.getHours();
  const minute = String(wib.getMinutes()).padStart(2, "0");
  const timeText = `${String(hour).padStart(2, "0")}:${minute} WIB`;

  let autoState: "work" | "lounge" | "fun" = "work";
  let label = "Jam Kerja Produktif (5 Ruangan Aktif)";
  let period: "morning" | "day" | "evening" = "day";

  if (hour >= 5 && hour < 11) {
    period = "morning";
    if (hour < 8) {
      autoState = "lounge";
      label = "Persiapan Pagi & Kopi di Sky Lounge";
    } else {
      autoState = "work";
      label = "Sesi Kerja Fokus Pagi";
    }
  } else if (hour >= 11 && hour < 17) {
    period = "day";
    if (hour === 12) {
      autoState = "lounge";
      label = "Istirahat Makan Siang (Sky VIP Lounge)";
    } else if (hour === 15) {
      autoState = "lounge";
      label = "Coffee Break Sore (Espresso Bar)";
    } else {
      autoState = "work";
      label = "Sesi Kerja Fokus Siang";
    }
  } else {
    period = "evening";
    if (hour >= 21 || hour < 5) {
      autoState = "fun";
      label = "Jam Hiburan & Rekreasi Malam (Auto-Pilot Aktif)";
    } else {
      autoState = "work";
      label = "Sesi Evaluasi & Rekap Malam";
    }
  }

  return { timeText, autoState, label, period };
}

export default function VirtualOfficeBuilding3DPage() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedId, setSelectedId] = useState<StaffId>("kau");
  const [mode, setMode] = useState<OfficeMode>("auto");
  const [rotateZ, setRotateZ] = useState<number>(-26);
  const [tiltX, setTiltX] = useState<number>(55);
  const [zoom, setZoom] = useState<number>(0.98);
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chats, setChats] = useState<Record<StaffId, ChatMessage[]>>({
    kau: [],
    kami: [],
    dia: [],
    kamu: [],
    saya: [],
  });

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    supabase
      .from("products")
      .select("id, name, click_count")
      .order("click_count", { ascending: false })
      .then(({ data }) => {
        if (data) setProducts(data as ProductSummary[]);
      });
  }, []);

  const schedule = useMemo(() => getWibSchedule(now), [now]);
  const activeState: "work" | "lounge" | "fun" =
    mode === "auto" ? schedule.autoState : mode;

  const selectedStaff = useMemo(
    () => STAFF_3D.find((s) => s.id === selectedId) || STAFF_3D[0],
    [selectedId]
  );

  const totalClicks = useMemo(
    () => products.reduce((sum, p) => sum + (Number(p.click_count) || 0), 0),
    [products]
  );

  useEffect(() => {
    setChats((prev) => {
      if (prev[selectedId].length > 0) return prev;
      const greet =
        schedule.period === "morning"
          ? selectedStaff.greetingMorning
          : schedule.period === "day"
          ? selectedStaff.greetingDay
          : selectedStaff.greetingEvening;

      const activityText =
        activeState === "fun"
          ? `Kebetulan lagi santai seru di Arena Hiburan (${selectedStaff.funStatus.toLowerCase()}).`
          : activeState === "lounge"
          ? `Lagi rehat sejenak di Sky VIP Lounge (${selectedStaff.loungeStatus.toLowerCase()}).`
          : `Lagi bertugas di ${selectedStaff.roomTitle} (${selectedStaff.workStatus.toLowerCase()}).`;

      return {
        ...prev,
        [selectedId]: [
          {
            id: `welcome-${selectedId}`,
            sender: "staff",
            staffId: selectedId,
            text: `${greet} ${activityText} Ada perintah atau mau ikut bergabung, MAS KU?`,
            time: schedule.timeText,
          },
        ],
      };
    });
  }, [selectedId, selectedStaff, schedule, activeState]);

  function focusStaff(staffId: StaffId) {
    setSelectedId(staffId);
    const angles: Record<StaffId, number> = {
      kau: -20,
      kami: -28,
      dia: -36,
      kamu: -16,
      saya: -40,
    };
    setRotateZ(angles[staffId]);
    setTiltX(53);
    setZoom(1.05);
  }

  function resetCamera() {
    setRotateZ(-26);
    setTiltX(55);
    setZoom(0.98);
  }

  async function sendMessage(customPrompt?: string) {
    const text = (customPrompt ?? input).trim();
    if (!text || sending) return;

    const currentHistory = chats[selectedId];
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      staffId: selectedId,
      text,
      time: schedule.timeText,
    };

    setChats((prev) => ({
      ...prev,
      [selectedId]: [...prev[selectedId], userMsg],
    }));
    if (!customPrompt) setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/office-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffId: selectedId,
          message: text,
          history: currentHistory.map((m) => ({
            sender: m.sender,
            text: m.text,
          })),
        }),
      });
      const data = await res.json();
      const replyMsg: ChatMessage = {
        id: `s-${Date.now()}`,
        sender: "staff",
        staffId: selectedId,
        text: data.reply || "Siap, MAS KU!",
        time: getWibSchedule(new Date()).timeText,
      };
      setChats((prev) => ({
        ...prev,
        [selectedId]: [...prev[selectedId], replyMsg],
      }));
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#03050b] text-slate-100">
      <style jsx global>{`
        @keyframes kauWorkBob {
          0%, 100% { transform: rotate(-2deg) translateY(0px); }
          50% { transform: rotate(2deg) translateY(-3px); }
        }
        @keyframes kauChillSway {
          0%, 100% { transform: rotate(-4deg) scale(1); }
          50% { transform: rotate(4deg) scale(1.04); }
        }
        @keyframes kauFunJump {
          0%, 100% { transform: translateY(0px) scale(1); }
          40% { transform: translateY(-7px) scale(1.07); }
          70% { transform: translateY(-2px) scale(0.98); }
        }
        @keyframes kauPulseRing {
          0% { transform: scale(0.85); opacity: 0.9; }
          100% { transform: scale(1.55); opacity: 0; }
        }
      `}</style>

      {/* Top Executive Header */}
      <header className="sticky top-0 z-30 border-b border-amber-500/20 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 font-extrabold text-slate-950 shadow-lg shadow-amber-500/25">
              K
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
                  KAU Tower — 3D Corporate HQ & Entertainment
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
                  Live 3D
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {schedule.timeText} • {schedule.label}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 4 Kontrol Suasana Gedung */}
            <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
              <button
                type="button"
                onClick={() => setMode("auto")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  mode === "auto"
                    ? "bg-amber-400 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Auto WIB
              </button>
              <button
                type="button"
                onClick={() => setMode("work")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  mode === "work"
                    ? "bg-cyan-400 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                💼 Kerja
              </button>
              <button
                type="button"
                onClick={() => setMode("lounge")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  mode === "lounge"
                    ? "bg-orange-400 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                ☕ Lounge
              </button>
              <button
                type="button"
                onClick={() => setMode("fun")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  mode === "fun"
                    ? "bg-fuchsia-400 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                🎮 Hiburan
              </button>
            </div>

            <a
              href="/products"
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-amber-400/50"
            >
              Control Center
            </a>
            <a
              href="/"
              className="rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-1.5 text-xs font-medium text-slate-400 transition hover:text-white"
            >
              Katalog
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-5 sm:px-6 lg:grid-cols-12">
        {/* KIRI (7 Kolom): Gedung Kantor 3D Berdinding + Furnitur + Arena Hiburan */}
        <section className="space-y-4 lg:col-span-7">
          {/* Bar Panggil Cepat Anggota */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {STAFF_3D.map((st) => {
                const active = st.id === selectedId;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => focusStaff(st.id)}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20"
                        : "border border-slate-800 bg-slate-950/80 text-slate-300 hover:border-slate-700 hover:text-white"
                    }`}
                  >
                    <span>{st.accessory}</span>
                    <span>{st.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="px-2 text-xs font-medium text-emerald-400">
              {products.length} Produk • {totalClicks} Klik
            </div>
          </div>

          {/* Viewport Arsitektur Gedung 3D */}
          <div className="relative h-[550px] w-full overflow-hidden rounded-3xl border border-amber-500/25 bg-[radial-gradient(circle_at_50%_25%,#162044_0%,#060917_65%,#020308_100%)] shadow-2xl">
            {/* HUD Kamera 3D */}
            <div className="absolute left-3.5 top-3.5 z-30 flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-800/90 bg-slate-950/85 p-1.5 text-[11px] backdrop-blur">
              <button
                type="button"
                onClick={() => setRotateZ((r) => r - 12)}
                className="rounded-lg bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-slate-800"
              >
                ↺ Putar
              </button>
              <button
                type="button"
                onClick={() => setRotateZ((r) => r + 12)}
                className="rounded-lg bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-slate-800"
              >
                ↻ Putar
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.2, +(z + 0.08).toFixed(2)))}
                className="rounded-lg bg-slate-900 px-2 py-1 text-slate-200 hover:bg-slate-800"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.78, +(z - 0.08).toFixed(2)))}
                className="rounded-lg bg-slate-900 px-2 py-1 text-slate-200 hover:bg-slate-800"
              >
                −
              </button>
              <button
                type="button"
                onClick={resetCamera}
                className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-200 hover:bg-amber-500/20"
              >
                Reset
              </button>
            </div>

            {/* Badge Status Lantai Gedung */}
            <div className="absolute right-3.5 top-3.5 z-30 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 text-right text-[11px] backdrop-blur">
              <p className="font-semibold text-white">
                {activeState === "fun"
                  ? "🎮 Arena Hiburan & Game Zone"
                  : activeState === "lounge"
                  ? "☕ Sky VIP Lounge & Espresso Bar"
                  : "🏢 5 Ruangan Kerja Eksekutif"}
              </p>
              <p className="text-slate-400">7 Zona Gedung Berdinding 3D</p>
            </div>

            {/* 3D Perspective Stage */}
            <div
              className="flex h-full w-full items-center justify-center"
              style={{ perspective: "1300px" }}
            >
              {/* Pelat Dasar Gedung KAU Tower */}
              <div
                className="relative h-[450px] w-[610px] rounded-[30px] border-2 border-amber-400/40 bg-slate-950/95 shadow-[0_40px_100px_rgba(0,0,0,0.95)] transition-transform duration-700 ease-out"
                style={{
                  transformStyle: "preserve-3d",
                  transform: `scale(${zoom}) rotateX(${tiltX}deg) rotateZ(${rotateZ}deg)`,
                  backgroundImage:
                    "linear-gradient(to right, rgba(251,191,36,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(251,191,36,0.06) 1px, transparent 1px)",
                  backgroundSize: "24px 24px",
                }}
              >
                {/* Pondasi Beton Tebal Gedung 3D */}
                <div
                  className="pointer-events-none absolute inset-0 rounded-[30px] border-b-[18px] border-r-[18px] border-slate-800"
                  style={{ transform: "translateZ(-16px)" }}
                />

                {/* DINDING KACA LUAR GEDUNG (Belakang & Kiri Tegak 3D) */}
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-11 origin-top border-b border-amber-400/40 bg-gradient-to-b from-amber-500/20 to-slate-900/80"
                  style={{ transform: "rotateX(-90deg)" }}
                />
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 w-11 origin-left border-r border-amber-400/40 bg-gradient-to-r from-amber-500/20 to-slate-900/80"
                  style={{ transform: "rotateY(90deg)" }}
                />

                {/* === BARIS ATAS: 3 RUANGAN KANTOR EKSEKUTIF === */}

                {/* 1. SUITE KAU (Kiri Atas) */}
                <div
                  onClick={() => focusStaff("kau")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(4px)",
                    borderColor: selectedId === "kau" ? "#fbbf24" : "rgba(251,191,36,0.45)",
                  }}
                  className="absolute left-3 top-3 h-[43%] w-[30.5%] cursor-pointer rounded-2xl border-2 bg-amber-500/10 p-2.5 transition hover:bg-amber-500/15"
                >
                  {/* Dinding Sekat Kaca Dalam */}
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-7 origin-top bg-amber-400/20 border-b border-amber-300/40"
                    style={{ transform: "rotateX(-90deg)" }}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-amber-300">
                      🏛️ Suite Kau
                    </span>
                    <span className="text-[8px] text-amber-200/70">COO</span>
                  </div>
                  {/* Furnitur 3D: Meja Mahoni & Layar Komando */}
                  <div
                    className="mt-2 rounded-lg border border-amber-300/50 bg-gradient-to-r from-amber-900/80 to-slate-900 px-2 py-1.5 shadow-lg"
                    style={{ transform: "translateZ(8px)" }}
                  >
                    <p className="text-[8px] font-semibold text-amber-200">
                      🖥️ Meja Mahoni & Wall-Screen
                    </p>
                  </div>
                </div>

                {/* 2. LAB KAMI (Tengah Atas) */}
                <div
                  onClick={() => focusStaff("kami")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(4px)",
                    borderColor: selectedId === "kami" ? "#22d3ee" : "rgba(34,211,238,0.45)",
                  }}
                  className="absolute left-[35%] top-3 h-[43%] w-[30%] cursor-pointer rounded-2xl border-2 bg-cyan-500/10 p-2.5 transition hover:bg-cyan-500/15"
                >
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-7 origin-top bg-cyan-400/20 border-b border-cyan-300/40"
                    style={{ transform: "rotateX(-90deg)" }}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-cyan-300">
                      💻 Lab Kami
                    </span>
                    <span className="text-[8px] text-cyan-200/70">CORE</span>
                  </div>
                  {/* Furnitur 3D: Rak Server & Dual Monitor */}
                  <div
                    className="mt-2 rounded-lg border border-cyan-300/50 bg-slate-900/90 px-2 py-1.5 shadow-lg"
                    style={{ transform: "translateZ(8px)" }}
                  >
                    <p className="text-[8px] font-semibold text-cyan-200">
                      🗄️ Rak Server & Dual-4K
                    </p>
                  </div>
                </div>

                {/* 3. STUDIO DIA (Kanan Atas) */}
                <div
                  onClick={() => focusStaff("dia")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(4px)",
                    borderColor: selectedId === "dia" ? "#f472b6" : "rgba(244,114,182,0.45)",
                  }}
                  className="absolute right-3 top-3 h-[43%] w-[30.5%] cursor-pointer rounded-2xl border-2 bg-pink-500/10 p-2.5 transition hover:bg-pink-500/15"
                >
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-7 origin-top bg-pink-400/20 border-b border-pink-300/40"
                    style={{ transform: "rotateX(-90deg)" }}
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-pink-300">
                      🎬 Studio Dia
                    </span>
                    <span className="text-[8px] text-pink-200/70">KONTEN</span>
                  </div>
                  {/* Furnitur 3D: Ring Light & Papan Ide */}
                  <div
                    className="mt-2 rounded-lg border border-pink-300/50 bg-slate-900/90 px-2 py-1.5 shadow-lg"
                    style={{ transform: "translateZ(8px)" }}
                  >
                    <p className="text-[8px] font-semibold text-pink-200">
                      💡 Ring-Light & Storyboard
                    </p>
                  </div>
                </div>

                {/* === BARIS BAWAH: 2 RUANG KERJA + VIP LOUNGE + ARENA HIBURAN === */}

                {/* 4. WAR-ROOM KAMU (Kiri Bawah) */}
                <div
                  onClick={() => focusStaff("kamu")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(4px)",
                    borderColor: selectedId === "kamu" ? "#34d399" : "rgba(52,211,153,0.45)",
                  }}
                  className="absolute bottom-3 left-3 h-[45%] w-[24%] cursor-pointer rounded-2xl border-2 bg-emerald-500/10 p-2 transition hover:bg-emerald-500/15"
                >
                  <span className="text-[8.5px] font-extrabold uppercase tracking-wider text-emerald-300">
                    🚀 War-Room Kamu
                  </span>
                  <div
                    className="mt-1.5 rounded-lg border border-emerald-300/40 bg-slate-900/90 px-1.5 py-1 shadow"
                    style={{ transform: "translateZ(7px)" }}
                  >
                    <p className="text-[7.5px] text-emerald-200">📈 Radar Meta Ads</p>
                  </div>
                </div>

                {/* 5. SKY VIP LOUNGE & ESPRESSO BAR (Tengah-Kiri Bawah) */}
                <div
                  onClick={() => setMode("lounge")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(4px)",
                    borderColor: activeState === "lounge" ? "#fb923c" : "rgba(251,146,60,0.4)",
                  }}
                  className={`absolute bottom-3 left-[28.2%] h-[45%] w-[22.5%] cursor-pointer rounded-2xl border-2 p-2 transition ${
                    activeState === "lounge" ? "bg-orange-500/20" : "bg-orange-500/10"
                  }`}
                >
                  <span className="text-[8.5px] font-extrabold uppercase tracking-wider text-orange-300">
                    ☕ VIP Lounge
                  </span>
                  <div
                    className="mt-1.5 space-y-1 rounded-lg border border-orange-300/40 bg-slate-900/90 px-1.5 py-1 shadow"
                    style={{ transform: "translateZ(7px)" }}
                  >
                    <p className="text-[7.5px] text-orange-200">🛋️ Sofa & Espresso</p>
                  </div>
                </div>

                {/* 6. ARENA HIBURAN & GAME ZONE (Tengah-Kanan Bawah — BARU!) */}
                <div
                  onClick={() => setMode("fun")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(4px)",
                    borderColor: activeState === "fun" ? "#e879f9" : "rgba(232,121,249,0.45)",
                  }}
                  className={`absolute bottom-3 left-[51.8%] h-[45%] w-[22.5%] cursor-pointer rounded-2xl border-2 p-2 transition ${
                    activeState === "fun" ? "bg-fuchsia-500/25" : "bg-fuchsia-500/10"
                  }`}
                >
                  <span className="text-[8.5px] font-extrabold uppercase tracking-wider text-fuchsia-300">
                    🎮 Arena Hiburan
                  </span>
                  <div
                    className="mt-1.5 space-y-0.5 rounded-lg border border-fuchsia-300/45 bg-slate-900/90 px-1.5 py-1 shadow"
                    style={{ transform: "translateZ(8px)" }}
                  >
                    <p className="text-[7px] text-fuchsia-200">🎱 Biliar • 🎮 PS5</p>
                    <p className="text-[7px] text-fuchsia-200">🎤 Karaoke • ⛳ Golf</p>
                  </div>
                </div>

                {/* 7. OBSERVATORY SAYA (Kanan Bawah) */}
                <div
                  onClick={() => focusStaff("saya")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(4px)",
                    borderColor: selectedId === "saya" ? "#a78bfa" : "rgba(167,139,250,0.45)",
                  }}
                  className="absolute bottom-3 right-3 h-[45%] w-[22.5%] cursor-pointer rounded-2xl border-2 bg-violet-500/10 p-2 transition hover:bg-violet-500/15"
                >
                  <span className="text-[8.5px] font-extrabold uppercase tracking-wider text-violet-300">
                    📊 Observatory Saya
                  </span>
                  <div
                    className="mt-1.5 rounded-lg border border-violet-300/40 bg-slate-900/90 px-1.5 py-1 shadow"
                    style={{ transform: "translateZ(7px)" }}
                  >
                    <p className="text-[7.5px] text-violet-200">
                      🔮 {totalClicks} Klik Live
                    </p>
                  </div>
                </div>

                {/* 5 KARAKTER 3D BERANIMASI (Berjalan otomatis antar Ruangan Kerja <-> Lounge <-> Arena Hiburan) */}
                {STAFF_3D.map((staff) => {
                  const pos =
                    activeState === "fun"
                      ? FUN_COORDS[staff.id]
                      : activeState === "lounge"
                      ? LOUNGE_COORDS[staff.id]
                      : WORK_COORDS[staff.id];
                  const isSelected = staff.id === selectedId;

                  const animStyle =
                    activeState === "fun"
                      ? "kauFunJump 1.6s ease-in-out infinite"
                      : activeState === "lounge"
                      ? "kauChillSway 2.8s ease-in-out infinite"
                      : "kauWorkBob 2.2s ease-in-out infinite";

                  const badgeIcon =
                    activeState === "fun"
                      ? staff.funIcon
                      : activeState === "lounge"
                      ? "☕"
                      : staff.accessory;

                  return (
                    <button
                      key={staff.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        focusStaff(staff.id);
                      }}
                      style={{
                        left: `${pos.x}%`,
                        top: `${pos.y}%`,
                        transformStyle: "preserve-3d",
                        transform: `translate(-50%, -50%) translateZ(28px) rotateZ(${-rotateZ}deg) rotateX(${-tiltX}deg)`,
                      }}
                      className="group absolute z-20 flex flex-col items-center transition-all duration-1000 ease-in-out focus:outline-none"
                    >
                      {/* Nama & Ikon Aktivitas */}
                      <div
                        className={`mb-1 flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold shadow-lg backdrop-blur transition ${
                          isSelected
                            ? "scale-110 border-amber-300 bg-amber-400 text-slate-950"
                            : "border-slate-700 bg-slate-950/90 text-white group-hover:border-amber-400"
                        }`}
                      >
                        <span>{staff.name}</span>
                        <span>{badgeIcon}</span>
                      </div>

                      {/* Figur 3D Berdiri */}
                      <div
                        className="relative flex flex-col items-center"
                        style={{ animation: animStyle }}
                      >
                        {/* Kepala */}
                        <div className="relative h-6 w-6 rounded-full border border-white/30 bg-gradient-to-b from-amber-100 to-amber-300 shadow-md">
                          <div
                            className={`absolute inset-x-0 top-0 h-2.5 rounded-t-full ${staff.hairColor}`}
                          />
                          <span className="absolute left-1.5 top-3 h-1 w-1 rounded-full bg-slate-900" />
                          <span className="absolute right-1.5 top-3 h-1 w-1 rounded-full bg-slate-900" />
                        </div>

                        {/* Badan */}
                        <div
                          className={`-mt-0.5 flex h-7 w-8 items-center justify-center rounded-t-xl rounded-b-md border border-white/25 bg-gradient-to-b ${staff.suitColor} text-[11px] shadow-xl`}
                        >
                          {badgeIcon}
                        </div>

                        {/* Aura Lantai 3D */}
                        <span
                          className="pointer-events-none absolute -bottom-1.5 h-4 w-9 rounded-full"
                          style={{
                            backgroundColor: staff.glowColor,
                            animation: isSelected
                              ? "kauPulseRing 1.8s infinite"
                              : undefined,
                          }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bar Status Ruangan di Bawah Panggung 3D */}
            <div className="absolute bottom-3 left-3.5 right-3.5 z-30 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-4 py-2 text-xs backdrop-blur">
              <div>
                <span className="font-bold text-amber-300">
                  {selectedStaff.name}
                </span>{" "}
                <span className="text-slate-400">
                  •{" "}
                  {activeState === "fun"
                    ? "Arena Hiburan & Game Zone"
                    : activeState === "lounge"
                    ? "Sky VIP Lounge & Espresso Bar"
                    : selectedStaff.roomTitle}
                </span>
              </div>
              <span className="text-[11px] text-slate-300">
                {activeState === "fun"
                  ? `${selectedStaff.funIcon} ${selectedStaff.funStatus}`
                  : activeState === "lounge"
                  ? `☕ ${selectedStaff.loungeStatus}`
                  : `⚡ ${selectedStaff.workStatus}`}
              </span>
            </div>
          </div>
        </section>

        {/* KANAN (5 Kolom): Panel Tegur Sapa & Interaksi Langsung */}
        <section className="flex h-[615px] flex-col overflow-hidden rounded-3xl border border-amber-500/25 bg-slate-900/80 shadow-2xl lg:col-span-5">
          <div className="border-b border-slate-800 bg-slate-950/80 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${selectedStaff.suitColor} text-2xl shadow-lg`}
                >
                  {activeState === "fun"
                    ? selectedStaff.funIcon
                    : selectedStaff.accessory}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-white">
                      {selectedStaff.name}
                    </h2>
                    <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                      {selectedStaff.division}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {selectedStaff.roomTitle}
                  </p>
                </div>
              </div>

              <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300">
                {activeState === "fun"
                  ? "🎮 Hiburan"
                  : activeState === "lounge"
                  ? "☕ Lounge"
                  : "💼 Kerja"}
              </span>
            </div>

            {/* Tombol Interaksi Cepat */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Halo ${selectedStaff.name}, gimana kabarmu sekarang?`
                  )
                }
                className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                👋 Tegur Sapa
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("work");
                  void sendMessage(
                    `Minta laporan singkat dari divisi ${selectedStaff.division} sekarang.`
                  );
                }}
                className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200"
              >
                📋 Minta Laporan Kerja
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("fun");
                  void sendMessage(
                    `Yuk ${selectedStaff.name}, kita istirahat main dan santai bareng di Arena Hiburan!`
                  );
                }}
                className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-300 transition hover:border-fuchsia-400/50 hover:text-fuchsia-200"
              >
                🎮 Ajak ke Arena Hiburan
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {chats[selectedId].map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.sender === "user"
                      ? "bg-amber-400 font-medium text-slate-950"
                      : "border border-slate-800 bg-slate-950/90 text-slate-200"
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>
                </div>
                <span className="mt-1 px-1 text-[10px] text-slate-500">
                  {msg.sender === "user" ? "MAS KU" : selectedStaff.name} •{" "}
                  {msg.time}
                </span>
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="h-2 w-2 animate-bounce rounded-full bg-amber-400" />
                <span>{selectedStaff.name} sedang merespons...</span>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="border-t border-slate-800 bg-slate-950/80 p-3.5"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={`Sapa atau ajak ngobrol ${selectedStaff.name}...`}
                className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/50 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:from-amber-300 hover:to-amber-400 disabled:opacity-50"
              >
                Kirim
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}