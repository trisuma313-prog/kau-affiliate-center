"use client";

import { useEffect, useMemo, useState } from "react";
import { supabasePublic as supabase } from "../../src/lib/supabase";

type StaffId = "kau" | "kami" | "dia" | "kamu" | "saya";
type ZoneId =
  | "suite-kau"
  | "lab-kami"
  | "studio-dia"
  | "warroom-kamu"
  | "obs-saya"
  | "vip-lounge";

interface Staff3D {
  id: StaffId;
  name: string;
  role: string;
  division: string;
  roomTitle: string;
  workZone: ZoneId;
  primaryColor: string;
  glowColor: string;
  suitColor: string;
  hairColor: string;
  accessory: string;
  deskItem: string;
  workStatus: string;
  breakStatus: string;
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
    primaryColor: "#fbbf24",
    glowColor: "rgba(251, 191, 36, 0.45)",
    suitColor: "from-amber-400 to-amber-600",
    hairColor: "bg-slate-900",
    accessory: "👔",
    deskItem: "🏛️ Papan Komando",
    workStatus: "Mengoordinasikan seluruh divisi & laporan MAS KU",
    breakStatus: "Menikmati Espresso & meninjau visi besok di Lounge",
    greetingMorning: "Selamat pagi, MAS KU! Seluruh ruangan 3D sudah aktif dan siap operasi.",
    greetingDay: "Siang, MAS KU! Semua kepala divisi siaga di ruangannya masing-masing.",
    greetingEvening: "Malam, MAS KU! Kau tetap memantau seluruh lantai kantor untuk MAS KU.",
  },
  {
    id: "kami",
    name: "Kami",
    role: "Lead Engineer",
    division: "KAU-Core",
    roomTitle: "Core Server & Dev Lab",
    workZone: "lab-kami",
    primaryColor: "#22d3ee",
    glowColor: "rgba(34, 211, 238, 0.45)",
    suitColor: "from-cyan-400 to-blue-600",
    hairColor: "bg-zinc-900",
    accessory: "💻",
    deskItem: "🖥️ Server & API 3D",
    workStatus: "Menjaga server Vercel, Open Graph & trigger Supabase",
    breakStatus: "Ngopi hitam santai di Sky Lounge setelah deploy mulus",
    greetingMorning: "Pagi MAS KU! Server Lab hijau semua, latency nol koma sekian detik.",
    greetingDay: "Halo MAS KU! Masuk aja ke Dev Lab, semua jalur API lagi kencang.",
    greetingEvening: "Malam MAS KU! Sistem auto-sync berjalan mulus sambil santai malam.",
  },
  {
    id: "dia",
    name: "Dia",
    role: "Creative Strategist",
    division: "KAU-Konten",
    roomTitle: "Creative & Content Studio",
    workZone: "studio-dia",
    primaryColor: "#f472b6",
    glowColor: "rgba(244, 114, 182, 0.45)",
    suitColor: "from-pink-400 to-rose-600",
    hairColor: "bg-amber-950",
    accessory: "🎨",
    deskItem: "🎬 Ring-Light & Storyboard",
    workStatus: "Meracik naskah FB Pro & visual katalog produk viral",
    breakStatus: "Ngemil croissant & cari inspirasi segar di VIP Lounge",
    greetingMorning: "Pagi MAS KU! Studio konten sudah terang, ide postingan siap tayang!",
    greetingDay: "Siang MAS KU! Baru selesai poles hook copywriting biar makin nendang.",
    greetingEvening: "Malam MAS KU! Lagi santai sebentar sambil nyusun jadwal konten besok.",
  },
  {
    id: "kamu",
    name: "Kamu",
    role: "Ads Specialist",
    division: "KAU-Ads",
    roomTitle: "Performance Ads War-Room",
    workZone: "warroom-kamu",
    primaryColor: "#34d399",
    glowColor: "rgba(52, 211, 153, 0.45)",
    suitColor: "from-emerald-400 to-teal-600",
    hairColor: "bg-neutral-900",
    accessory: "🚀",
    deskItem: "📈 Radar Meta Ads",
    workStatus: "Mengkalibrasi target audiens & efisiensi CPC Meta Ads",
    breakStatus: "Istirahat di sofa Lounge sambil pantau grafik ROAS",
    greetingMorning: "Pagi MAS KU! War-Room iklan siap tancap gas kapan pun MAS KU perintahkan.",
    greetingDay: "Siang MAS KU! Struktur Ad Set hemat budget sudah terkalibrasi rapi.",
    greetingEvening: "Malam MAS KU! Lagi santai sambil baca jam aktif pembeli terbaik.",
  },
  {
    id: "saya",
    name: "Saya",
    role: "Data & Conversion Analyst",
    division: "KAU-Pantau",
    roomTitle: "Data & Analytics Observatory",
    workZone: "obs-saya",
    primaryColor: "#a78bfa",
    glowColor: "rgba(167, 139, 250, 0.45)",
    suitColor: "from-violet-400 to-purple-600",
    hairColor: "bg-stone-900",
    accessory: "📊",
    deskItem: "🔮 Hologram Trafik",
    workStatus: "Menganalisis klik real-time per kanal (WA, FB, Katalog, Ads)",
    breakStatus: "Menyeruput teh hangat di Sky Pantry sambil baca tren pasar",
    greetingMorning: "Pagi MAS KU! Hologram data klik di Observatory sudah sinkron penuh.",
    greetingDay: "Siang MAS KU! Setiap klik masuk langsung menyala di radar Saya.",
    greetingEvening: "Malam MAS KU! Rekap harian bersih dan sinkron 100% di semua tab.",
  },
];

// Koordinat 3D (%) di atas lantai kantor isometrik (5 ruangan pribadi + 1 VIP Lounge tengah-bawah)
const ZONE_COORDS: Record<
  ZoneId,
  { x: number; y: number; label: string; floorTint: string; borderTint: string }
> = {
  "suite-kau": {
    x: 20,
    y: 22,
    label: "Executive Command Suite",
    floorTint: "rgba(245, 158, 11, 0.14)",
    borderTint: "rgba(251, 191, 36, 0.55)",
  },
  "lab-kami": {
    x: 52,
    y: 20,
    label: "Core Server & Dev Lab",
    floorTint: "rgba(6, 182, 212, 0.14)",
    borderTint: "rgba(34, 211, 238, 0.5)",
  },
  "studio-dia": {
    x: 82,
    y: 24,
    label: "Creative & Content Studio",
    floorTint: "rgba(236, 72, 153, 0.14)",
    borderTint: "rgba(244, 114, 182, 0.5)",
  },
  "warroom-kamu": {
    x: 22,
    y: 66,
    label: "Performance Ads War-Room",
    floorTint: "rgba(16, 185, 129, 0.14)",
    borderTint: "rgba(52, 211, 153, 0.5)",
  },
  "obs-saya": {
    x: 80,
    y: 66,
    label: "Data & Analytics Observatory",
    floorTint: "rgba(139, 92, 246, 0.14)",
    borderTint: "rgba(167, 139, 250, 0.5)",
  },
  "vip-lounge": {
    x: 51,
    y: 68,
    label: "Sky VIP Lounge & Espresso Bar",
    floorTint: "rgba(251, 191, 36, 0.10)",
    borderTint: "rgba(253, 224, 71, 0.45)",
  },
};

// Posisi duduk melingkar di Sky VIP Lounge saat mode santai
const LOUNGE_SEATS: Record<StaffId, { x: number; y: number }> = {
  kau: { x: 51, y: 60 },
  kami: { x: 43, y: 68 },
  dia: { x: 59, y: 68 },
  kamu: { x: 45, y: 77 },
  saya: { x: 57, y: 77 },
};

function getWibSchedule(now: Date) {
  const wibStr = now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" });
  const wib = new Date(wibStr);
  const hour = wib.getHours();
  const minute = String(wib.getMinutes()).padStart(2, "0");
  const timeText = `${String(hour).padStart(2, "0")}:${minute} WIB`;

  const isBreakTime =
    (hour >= 12 && hour < 13) ||
    (hour >= 15 && hour < 16) ||
    hour >= 21 ||
    hour < 7;

  let label = "Jam Kerja Produktif";
  let period: "morning" | "day" | "evening" = "day";

  if (hour >= 5 && hour < 11) {
    period = "morning";
    label = hour < 8 ? "Persiapan Pagi & Kopi" : "Sesi Kerja Pagi";
  } else if (hour >= 11 && hour < 17) {
    period = "day";
    if (hour === 12) label = "Istirahat Makan Siang (VIP Lounge)";
    else if (hour === 15) label = "Coffee Break Sore (Espresso Bar)";
    else label = "Sesi Kerja Fokus Siang";
  } else {
    period = "evening";
    label = hour >= 21 ? "Jam Santai Malam & Auto-Pilot" : "Sesi Evaluasi Malam";
  }

  return { timeText, isBreakTime, label, period };
}

export default function VirtualOffice3DPage() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedId, setSelectedId] = useState<StaffId>("kau");
  const [forceMode, setForceMode] = useState<"auto" | "work" | "break">("auto");
  const [rotateZ, setRotateZ] = useState<number>(-28);
  const [tiltX, setTiltX] = useState<number>(54);
  const [zoom, setZoom] = useState<number>(1);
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
  const isBreak =
    forceMode === "auto" ? schedule.isBreakTime : forceMode === "break";

  const selectedStaff = useMemo(
    () => STAFF_3D.find((s) => s.id === selectedId) || STAFF_3D[0],
    [selectedId]
  );

  const totalClicks = useMemo(
    () => products.reduce((sum, p) => sum + (Number(p.click_count) || 0), 0),
    [products]
  );

  // Sapaan otomatis saat MAS KU memasuki ruangan anggota tertentu
  useEffect(() => {
    setChats((prev) => {
      if (prev[selectedId].length > 0) return prev;
      const greet =
        schedule.period === "morning"
          ? selectedStaff.greetingMorning
          : schedule.period === "day"
          ? selectedStaff.greetingDay
          : selectedStaff.greetingEvening;

      const locationNote = isBreak
        ? `Saat ini sedang santai di Sky VIP Lounge (${selectedStaff.breakStatus.toLowerCase()}).`
        : `Saat ini berada di ${selectedStaff.roomTitle} (${selectedStaff.workStatus.toLowerCase()}).`;

      return {
        ...prev,
        [selectedId]: [
          {
            id: `welcome-${selectedId}`,
            sender: "staff",
            staffId: selectedId,
            text: `${greet} ${locationNote} Ada perintah atau obrolan untuk ${selectedStaff.name}, MAS KU?`,
            time: schedule.timeText,
          },
        ],
      };
    });
  }, [selectedId, selectedStaff, schedule, isBreak]);

  function focusCameraOnStaff(staffId: StaffId) {
    setSelectedId(staffId);
    const angleMap: Record<StaffId, number> = {
      kau: -22,
      kami: -30,
      dia: -38,
      kamu: -18,
      saya: -42,
    };
    setRotateZ(angleMap[staffId]);
    setTiltX(52);
    setZoom(1.08);
  }

  function resetCamera() {
    setRotateZ(-28);
    setTiltX(54);
    setZoom(1);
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
      {/* Custom Keyframes untuk Animasi Karakter & Hologram 3D */}
      <style jsx global>{`
        @keyframes kauFloat {
          0%, 100% {
            transform: translateZ(26px) translateY(0px);
          }
          50% {
            transform: translateZ(34px) translateY(-4px);
          }
        }
        @keyframes kauPulseRing {
          0% {
            transform: scale(0.9);
            opacity: 0.85;
          }
          70% {
            transform: scale(1.45);
            opacity: 0;
          }
          100% {
            transform: scale(1.45);
            opacity: 0;
          }
        }
        @keyframes kauWorkBob {
          0%, 100% {
            transform: rotate(-2deg) translateY(0px);
          }
          50% {
            transform: rotate(2deg) translateY(-3px);
          }
        }
        @keyframes kauChillSway {
          0%, 100% {
            transform: rotate(-4deg) scale(1);
          }
          50% {
            transform: rotate(4deg) scale(1.04);
          }
        }
      `}</style>

      {/* Top Executive Navigation */}
      <header className="sticky top-0 z-30 border-b border-amber-500/20 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 font-extrabold text-slate-950 shadow-lg shadow-amber-500/25">
              K
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
                  KAU Executive 3D Virtual Office
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
                  3D Live
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {schedule.timeText} • {schedule.label}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Switch Mode Kerja / Santai */}
            <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
              <button
                type="button"
                onClick={() => setForceMode("auto")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  forceMode === "auto"
                    ? "bg-amber-400 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Auto WIB
              </button>
              <button
                type="button"
                onClick={() => setForceMode("work")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  forceMode === "work"
                    ? "bg-cyan-400 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                💼 Kerja
              </button>
              <button
                type="button"
                onClick={() => setForceMode("break")}
                className={`rounded-lg px-2.5 py-1 transition ${
                  forceMode === "break"
                    ? "bg-pink-400 font-semibold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                ☕ Santai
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
        {/* KIRI (7 Kolom): Panggung Kantor 3D Isometrik & Kontrol Kamera */}
        <section className="space-y-4 lg:col-span-7">
          {/* Bar Panggil Cepat Anggota (1 Klik Terbang ke Ruangannya) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {STAFF_3D.map((st) => {
                const active = st.id === selectedId;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => focusCameraOnStaff(st.id)}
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

            <div className="text-xs font-medium text-emerald-400 px-2">
              {products.length} Produk • {totalClicks} Klik
            </div>
          </div>

          {/* Viewport Panggung 3D */}
          <div className="relative h-[530px] w-full overflow-hidden rounded-3xl border border-amber-500/20 bg-[radial-gradient(circle_at_50%_30%,#111936_0%,#050814_65%,#020308_100%)] shadow-2xl">
            {/* HUD Kamera 3D di Pojok Kiri Atas */}
            <div className="absolute left-3.5 top-3.5 z-20 flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-800/90 bg-slate-950/85 p-1.5 text-[11px] backdrop-blur">
              <button
                type="button"
                onClick={() => setRotateZ((r) => r - 12)}
                title="Putar Kiri"
                className="rounded-lg bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-slate-800"
              >
                ↺ Putar
              </button>
              <button
                type="button"
                onClick={() => setRotateZ((r) => r + 12)}
                title="Putar Kanan"
                className="rounded-lg bg-slate-900 px-2.5 py-1 text-slate-200 hover:bg-slate-800"
              >
                ↻ Putar
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.25, +(z + 0.1).toFixed(2)))}
                title="Perbesar"
                className="rounded-lg bg-slate-900 px-2 py-1 text-slate-200 hover:bg-slate-800"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.1).toFixed(2)))}
                title="Perkecil"
                className="rounded-lg bg-slate-900 px-2 py-1 text-slate-200 hover:bg-slate-800"
              >
                −
              </button>
              <button
                type="button"
                onClick={resetCamera}
                className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-200 hover:bg-amber-500/20"
              >
                Reset 3D
              </button>
            </div>

            {/* Indikator Status Lantai di Pojok Kanan Atas */}
            <div className="absolute right-3.5 top-3.5 z-20 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 text-right text-[11px] backdrop-blur">
              <p className="font-semibold text-white">
                {isBreak ? "☕ Mode Santai VIP Lounge" : "⚡ Mode Kerja 5 Ruangan"}
              </p>
              <p className="text-slate-400">Klik karakter 3D untuk berinteraksi</p>
            </div>

            {/* Dunia 3D Perspective Container */}
            <div
              className="flex h-full w-full items-center justify-center"
              style={{ perspective: "1200px" }}
            >
              {/* Lantai Utama Gedung 3D */}
              <div
                className="relative h-[430px] w-[560px] rounded-[34px] border-2 border-amber-400/30 bg-slate-950/95 shadow-[0_35px_90px_rgba(0,0,0,0.95)] transition-transform duration-700 ease-out"
                style={{
                  transformStyle: "preserve-3d",
                  transform: `scale(${zoom}) rotateX(${tiltX}deg) rotateZ(${rotateZ}deg)`,
                  backgroundImage:
                    "linear-gradient(to right, rgba(148,163,184,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.08) 1px, transparent 1px)",
                  backgroundSize: "28px 28px",
                }}
              >
                {/* Ketebalan Lantai 3D (Extrude Edge) */}
                <div
                  className="pointer-events-none absolute inset-0 rounded-[34px] border-b-[14px] border-r-[14px] border-slate-800/90"
                  style={{ transform: "translateZ(-12px)" }}
                />

                {/* 5 RUANGAN PRIBADI ANGGOTA + 1 VIP LOUNGE TENGAH-BAWAH */}
                {/* 1. Ruangan Kau (Kiri Atas) */}
                <div
                  onClick={() => focusCameraOnStaff("kau")}
                  className="absolute left-3 top-3 h-[42%] w-[31%] cursor-pointer rounded-2xl border-2 p-2.5 transition hover:brightness-125"
                  style={{
                    backgroundColor: ZONE_COORDS["suite-kau"].floorTint,
                    borderColor:
                      selectedId === "kau"
                        ? "#fbbf24"
                        : ZONE_COORDS["suite-kau"].borderTint,
                    transform: "translateZ(6px)",
                  }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-wider text-amber-300">
                    🏛️ Suite Kau
                  </p>
                  <div className="mt-1 rounded-lg border border-amber-400/30 bg-slate-950/80 px-1.5 py-1 text-[8px] text-amber-200">
                    Meja Komando Emas
                  </div>
                </div>

                {/* 2. Ruangan Kami (Tengah Atas) */}
                <div
                  onClick={() => focusCameraOnStaff("kami")}
                  className="absolute left-[35.5%] top-3 h-[42%] w-[30%] cursor-pointer rounded-2xl border-2 p-2.5 transition hover:brightness-125"
                  style={{
                    backgroundColor: ZONE_COORDS["lab-kami"].floorTint,
                    borderColor:
                      selectedId === "kami"
                        ? "#22d3ee"
                        : ZONE_COORDS["lab-kami"].borderTint,
                    transform: "translateZ(6px)",
                  }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                    💻 Lab Kami
                  </p>
                  <div className="mt-1 rounded-lg border border-cyan-400/30 bg-slate-950/80 px-1.5 py-1 text-[8px] text-cyan-200">
                    Server Rack & API 3D
                  </div>
                </div>

                {/* 3. Ruangan Dia (Kanan Atas) */}
                <div
                  onClick={() => focusCameraOnStaff("dia")}
                  className="absolute right-3 top-3 h-[42%] w-[30%] cursor-pointer rounded-2xl border-2 p-2.5 transition hover:brightness-125"
                  style={{
                    backgroundColor: ZONE_COORDS["studio-dia"].floorTint,
                    borderColor:
                      selectedId === "dia"
                        ? "#f472b6"
                        : ZONE_COORDS["studio-dia"].borderTint,
                    transform: "translateZ(6px)",
                  }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-wider text-pink-300">
                    🎬 Studio Dia
                  </p>
                  <div className="mt-1 rounded-lg border border-pink-400/30 bg-slate-950/80 px-1.5 py-1 text-[8px] text-pink-200">
                    Ring-Light & Storyboard
                  </div>
                </div>

                {/* 4. Ruangan Kamu (Kiri Bawah) */}
                <div
                  onClick={() => focusCameraOnStaff("kamu")}
                  className="absolute bottom-3 left-3 h-[44%] w-[30%] cursor-pointer rounded-2xl border-2 p-2.5 transition hover:brightness-125"
                  style={{
                    backgroundColor: ZONE_COORDS["warroom-kamu"].floorTint,
                    borderColor:
                      selectedId === "kamu"
                        ? "#34d399"
                        : ZONE_COORDS["warroom-kamu"].borderTint,
                    transform: "translateZ(6px)",
                  }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                    🚀 War-Room Kamu
                  </p>
                  <div className="mt-1 rounded-lg border border-emerald-400/30 bg-slate-950/80 px-1.5 py-1 text-[8px] text-emerald-200">
                    Radar Meta Ads Live
                  </div>
                </div>

                {/* 5. VIP Lounge & Espresso Bar (Tengah Bawah — Area Santai Bersama) */}
                <div
                  className="absolute bottom-3 left-[34.5%] h-[44%] w-[32%] rounded-2xl border-2 p-2.5 transition"
                  style={{
                    backgroundColor: isBreak
                      ? "rgba(251, 191, 36, 0.22)"
                      : ZONE_COORDS["vip-lounge"].floorTint,
                    borderColor: isBreak
                      ? "#fbbf24"
                      : ZONE_COORDS["vip-lounge"].borderTint,
                    transform: "translateZ(6px)",
                  }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-wider text-amber-200">
                    ☕ Sky VIP Lounge
                  </p>
                  <div className="mt-1 rounded-lg border border-amber-300/30 bg-slate-950/80 px-1.5 py-1 text-[8px] text-amber-100">
                    Espresso Bar & Sofa VIP
                  </div>
                </div>

                {/* 6. Ruangan Saya (Kanan Bawah) */}
                <div
                  onClick={() => focusCameraOnStaff("saya")}
                  className="absolute bottom-3 right-3 h-[44%] w-[30%] cursor-pointer rounded-2xl border-2 p-2.5 transition hover:brightness-125"
                  style={{
                    backgroundColor: ZONE_COORDS["obs-saya"].floorTint,
                    borderColor:
                      selectedId === "saya"
                        ? "#a78bfa"
                        : ZONE_COORDS["obs-saya"].borderTint,
                    transform: "translateZ(6px)",
                  }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-wider text-violet-300">
                    📊 Observatory Saya
                  </p>
                  <div className="mt-1 rounded-lg border border-violet-400/30 bg-slate-950/80 px-1.5 py-1 text-[8px] text-violet-200">
                    Hologram {totalClicks} Klik
                  </div>
                </div>

                {/* 5 KARAKTER 3D BERANIMASI (Berjalan otomatis antara Ruangan Pribadi <-> VIP Lounge) */}
                {STAFF_3D.map((staff) => {
                  const pos = isBreak
                    ? LOUNGE_SEATS[staff.id]
                    : {
                        x: ZONE_COORDS[staff.workZone].x,
                        y: ZONE_COORDS[staff.workZone].y + 8,
                      };
                  const isSelected = staff.id === selectedId;

                  return (
                    <button
                      key={staff.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        focusCameraOnStaff(staff.id);
                      }}
                      style={{
                        left: `${pos.x}%`,
                        top: `${pos.y}%`,
                        transformStyle: "preserve-3d",
                        transform: `translate(-50%, -50%) translateZ(26px) rotateZ(${-rotateZ}deg) rotateX(${-tiltX}deg)`,
                      }}
                      className="group absolute z-20 flex flex-col items-center transition-all duration-1000 ease-in-out focus:outline-none"
                    >
                      {/* Label Nama & Balon Aktivitas Melayang */}
                      <div
                        className={`mb-1 flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold shadow-lg backdrop-blur transition ${
                          isSelected
                            ? "border-amber-300 bg-amber-400 text-slate-950 scale-110"
                            : "border-slate-700 bg-slate-950/90 text-white group-hover:border-amber-400"
                        }`}
                      >
                        <span>{staff.name}</span>
                        <span>{isBreak ? "☕" : staff.accessory}</span>
                      </div>

                      {/* Figur Karakter 3D (Kepala + Badan + Aura Lantai) */}
                      <div
                        className="relative flex flex-col items-center"
                        style={{
                          animation: isBreak
                            ? "kauChillSway 2.8s ease-in-out infinite"
                            : "kauWorkBob 2.2s ease-in-out infinite",
                        }}
                      >
                        {/* Kepala Karakter */}
                        <div className="relative h-6 w-6 rounded-full border border-white/30 bg-gradient-to-b from-amber-100 to-amber-300 shadow-md">
                          <div
                            className={`absolute inset-x-0 top-0 h-2.5 rounded-t-full ${staff.hairColor}`}
                          />
                          {/* Mata */}
                          <span className="absolute left-1.5 top-3 h-1 w-1 rounded-full bg-slate-900" />
                          <span className="absolute right-1.5 top-3 h-1 w-1 rounded-full bg-slate-900" />
                        </div>

                        {/* Badan / Jas Eksekutif 3D */}
                        <div
                          className={`-mt-0.5 flex h-7 w-8 items-center justify-center rounded-t-xl rounded-b-md bg-gradient-to-b ${staff.suitColor} text-[11px] shadow-xl border border-white/25`}
                        >
                          {isBreak ? "☕" : staff.accessory}
                        </div>

                        {/* Cincin Aura 3D di Bawah Kaki */}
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

            {/* Info Ruangan Aktif di Bawah Layar 3D */}
            <div className="absolute bottom-3 left-3.5 right-3.5 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-4 py-2 text-xs backdrop-blur">
              <div>
                <span className="font-bold text-amber-300">
                  {selectedStaff.name}
                </span>{" "}
                <span className="text-slate-400">
                  •{" "}
                  {isBreak
                    ? "Sky VIP Lounge & Espresso Bar"
                    : selectedStaff.roomTitle}
                </span>
              </div>
              <span className="text-[11px] text-slate-300">
                {isBreak
                  ? `☕ ${selectedStaff.breakStatus}`
                  : `⚡ ${selectedStaff.workStatus}`}
              </span>
            </div>
          </div>
        </section>

        {/* KANAN (5 Kolom): Panel Interaksi & Tegur Sapa Tatap Muka */}
        <section className="flex h-[595px] flex-col overflow-hidden rounded-3xl border border-amber-500/25 bg-slate-900/80 shadow-2xl lg:col-span-5">
          {/* Header Anggota Terpilih */}
          <div className="border-b border-slate-800 bg-slate-950/80 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${selectedStaff.suitColor} text-2xl shadow-lg`}
                >
                  {selectedStaff.accessory}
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
                {isBreak ? "☕ Santai" : "💼 Bertugas"}
              </span>
            </div>

            {/* Tombol Tegur Sapa Cepat */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Halo ${selectedStaff.name}, gimana suasana di ${selectedStaff.roomTitle} hari ini?`
                  )
                }
                className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                👋 Sapa di Ruangan
              </button>
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Minta laporan singkat progres kerja divisi ${selectedStaff.division} sekarang.`
                  )
                }
                className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                📋 Minta Laporan
              </button>
              <button
                type="button"
                onClick={() => {
                  setForceMode("break");
                  void sendMessage(
                    `Yuk ${selectedStaff.name}, kita kumpul ngopi santai sebentar di Sky VIP Lounge!`
                  );
                }}
                className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                ☕ Ajak ke VIP Lounge
              </button>
            </div>
          </div>

          {/* Riwayat Obrolan */}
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

          {/* Kolom Kirim Pesan */}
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
                placeholder={`Tegur sapa atau beri tugas ke ${selectedStaff.name}...`}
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