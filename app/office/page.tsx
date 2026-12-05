"use client";

import { useEffect, useMemo, useState } from "react";
import { supabasePublic as supabase } from "../../src/lib/supabase";

type StaffId = "kau" | "kami" | "dia" | "kamu" | "saya";
type OfficeMode = "auto" | "work" | "lounge" | "fun";

interface Staff3D {
  id: StaffId;
  name: string;
  role: string;
  division: string;
  roomTitle: string;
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
    accentHex: "#fbbf24",
    glowColor: "rgba(251, 191, 36, 0.55)",
    suitColor: "from-amber-400 to-amber-600",
    hairColor: "bg-slate-900",
    accessory: "👔",
    workStatus: "Memimpin koordinasi seluruh divisi dari meja direktur",
    loungeStatus: "Menikmati Espresso sambil meninjau agenda besok",
    funStatus: "Santai memantau tim di Arena Hiburan & Biliar",
    funIcon: "⛳",
    greetingMorning: "Selamat pagi, MAS KU! Seluruh ruangan di KAU Tower siap beroperasi.",
    greetingDay: "Siang, MAS KU! Setiap kepala divisi siaga di ruangannya masing-masing.",
    greetingEvening: "Malam, MAS KU! Silakan tinjau ruangan kerja atau area hiburan tim.",
  },
  {
    id: "kami",
    name: "Kami",
    role: "Lead Engineer",
    division: "KAU-Core",
    roomTitle: "Core Server & Dev Lab",
    accentHex: "#22d3ee",
    glowColor: "rgba(34, 211, 238, 0.55)",
    suitColor: "from-cyan-400 to-blue-600",
    hairColor: "bg-zinc-900",
    accessory: "💻",
    workStatus: "Menjaga rak server, API Open Graph & trigger Supabase",
    loungeStatus: "Ngopi hitam di sofa kulit Lounge setelah deploy mulus",
    funStatus: "Mabar PS5 Racing Simulator di Arena Hiburan",
    funIcon: "🎮",
    greetingMorning: "Pagi MAS KU! Rak server di Lab dingin dan stabil 100%.",
    greetingDay: "Halo MAS KU! Semua jalur API & database berjalan kilat.",
    greetingEvening: "Malam MAS KU! Lagi santai melepas penat setelah bereskan sistem.",
  },
  {
    id: "dia",
    name: "Dia",
    role: "Creative Strategist",
    division: "KAU-Konten",
    roomTitle: "Creative & Content Studio",
    accentHex: "#f472b6",
    glowColor: "rgba(244, 114, 182, 0.55)",
    suitColor: "from-pink-400 to-rose-600",
    hairColor: "bg-amber-950",
    accessory: "🎨",
    workStatus: "Produksi konten FB Pro & visual katalog di bawah Ring-Light",
    loungeStatus: "Ngemil croissant & cari inspirasi segar di VIP Lounge",
    funStatus: "Karaoke lagu hits di panggung mini Arena Hiburan",
    funIcon: "🎤",
    greetingMorning: "Pagi MAS KU! Lampu studio sudah nyala, ide konten siap jalan!",
    greetingDay: "Siang MAS KU! Baru selesai poles hook konten biar makin ramai klik.",
    greetingEvening: "Malam MAS KU! Lagi cari mood segar biar besok makin kreatif.",
  },
  {
    id: "kamu",
    name: "Kamu",
    role: "Ads Specialist",
    division: "KAU-Ads",
    roomTitle: "Performance Ads War-Room",
    accentHex: "#34d399",
    glowColor: "rgba(52, 211, 153, 0.55)",
    suitColor: "from-emerald-400 to-teal-600",
    hairColor: "bg-neutral-900",
    accessory: "🚀",
    workStatus: "Mengkalibrasi target audiens & efisiensi CPC Meta Ads",
    loungeStatus: "Istirahat di sofa Lounge sambil pantau tren pasar",
    funStatus: "Tanding Biliar 8-Ball di meja hijau Arena Hiburan",
    funIcon: "🎱",
    greetingMorning: "Pagi MAS KU! War-Room iklan siap tancap gas kapan pun MAS KU mau.",
    greetingDay: "Siang MAS KU! Struktur kampanye hemat budget sudah terkalibrasi.",
    greetingEvening: "Malam MAS KU! Lagi santai sebentar sebelum baca performa malam.",
  },
  {
    id: "saya",
    name: "Saya",
    role: "Data & Conversion Analyst",
    division: "KAU-Pantau",
    roomTitle: "Data & Analytics Observatory",
    accentHex: "#a78bfa",
    glowColor: "rgba(167, 139, 250, 0.55)",
    suitColor: "from-violet-400 to-purple-600",
    hairColor: "bg-stone-900",
    accessory: "📊",
    workStatus: "Membaca menara hologram klik per kanal (WA, FB, Katalog)",
    loungeStatus: "Menyeruput teh hangat di Espresso Bar Lounge",
    funStatus: "Nonton film pendek & musik santai di Mini Cinema",
    funIcon: "🍿",
    greetingMorning: "Pagi MAS KU! Hologram data klik di Observatory sudah sinkron penuh.",
    greetingDay: "Siang MAS KU! Setiap klik masuk langsung menyala di menara data.",
    greetingEvening: "Malam MAS KU! Rekap harian rapi dan sinkron 100% di semua tab.",
  },
];

// Posisi karakter berdiri di depan meja/furnitur tiap ruangan
const WORK_COORDS: Record<StaffId, { x: number; y: number }> = {
  kau: { x: 18, y: 31 },
  kami: { x: 50, y: 31 },
  dia: { x: 82, y: 31 },
  kamu: { x: 15, y: 78 },
  saya: { x: 85, y: 78 },
};

// Posisi duduk melingkar di sofa VIP Lounge
const LOUNGE_COORDS: Record<StaffId, { x: number; y: number }> = {
  kau: { x: 39, y: 66 },
  kami: { x: 33, y: 75 },
  dia: { x: 45, y: 75 },
  kamu: { x: 35, y: 84 },
  saya: { x: 44, y: 84 },
};

// Posisi bermain di sekitar Meja Biliar, PS5 & Karaoke Arena Hiburan
const FUN_COORDS: Record<StaffId, { x: number; y: number }> = {
  kau: { x: 63, y: 65 },
  kami: { x: 56, y: 74 },
  dia: { x: 70, y: 74 },
  kamu: { x: 58, y: 84 },
  saya: { x: 69, y: 84 },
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

export default function Architectural3DOfficePage() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedId, setSelectedId] = useState<StaffId>("kau");
  const [mode, setMode] = useState<OfficeMode>("auto");
  const [rotateZ, setRotateZ] = useState<number>(-32);
  const [tiltX, setTiltX] = useState<number>(58);
  const [zoom, setZoom] = useState<number>(0.96);
  const [panX, setPanX] = useState<number>(0);
  const [panY, setPanY] = useState<number>(12);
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
          ? `Lagi santai seru di Arena Hiburan (${selectedStaff.funStatus.toLowerCase()}).`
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
            text: `${greet} ${activityText} Ada perintah atau mau bergabung, MAS KU?`,
            time: schedule.timeText,
          },
        ],
      };
    });
  }, [selectedId, selectedStaff, schedule, activeState]);

  function enterRoom(staffId: StaffId) {
    setSelectedId(staffId);
    const camMap: Record<
      StaffId,
      { rot: number; px: number; py: number; z: number }
    > = {
      kau: { rot: -26, px: 95, py: 75, z: 1.24 },
      kami: { rot: -32, px: 0, py: 85, z: 1.24 },
      dia: { rot: -38, px: -95, py: 75, z: 1.24 },
      kamu: { rot: -24, px: 110, py: -55, z: 1.24 },
      saya: { rot: -40, px: -110, py: -55, z: 1.24 },
    };
    const target = camMap[staffId];
    setRotateZ(target.rot);
    setTiltX(56);
    setPanX(target.px);
    setPanY(target.py);
    setZoom(target.z);
  }

  function focusArea(area: "lounge" | "fun") {
    setMode(area);
    setRotateZ(-32);
    setTiltX(56);
    setPanX(area === "lounge" ? 35 : -35);
    setPanY(-65);
    setZoom(1.22);
  }

  function resetBuildingView() {
    setRotateZ(-32);
    setTiltX(58);
    setPanX(0);
    setPanY(12);
    setZoom(0.96);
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
          40% { transform: translateY(-8px) scale(1.08); }
          70% { transform: translateY(-2px) scale(0.98); }
        }
        @keyframes kauPulseRing {
          0% { transform: scale(0.85); opacity: 0.9; }
          100% { transform: scale(1.65); opacity: 0; }
        }
        @keyframes kauServerBlink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.35; }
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
                  KAU Tower — 3D Architectural HQ & Entertainment
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
                  3D Gedung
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
                onClick={() => focusArea("lounge")}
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
                onClick={() => focusArea("fun")}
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
        {/* KIRI (7 Kolom): Gedung 3D Cutaway dengan Dinding Tinggi & Furnitur Timbul */}
        <section className="space-y-4 lg:col-span-7">
          {/* Bar Navigasi Masuk Ruangan */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {STAFF_3D.map((st) => {
                const active = st.id === selectedId;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => enterRoom(st.id)}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20"
                        : "border border-slate-800 bg-slate-950/80 text-slate-300 hover:border-slate-700 hover:text-white"
                    }`}
                  >
                    <span>{st.accessory}</span>
                    <span>Ruang {st.name}</span>
                  </button>
                );
              })}
            </div>
            <div className="px-2 text-xs font-medium text-emerald-400">
              {products.length} Produk • {totalClicks} Klik
            </div>
          </div>

          {/* Viewport Bangunan 3D */}
          <div className="relative h-[565px] w-full overflow-hidden rounded-3xl border border-amber-500/25 bg-[radial-gradient(circle_at_50%_20%,#1b264f_0%,#070b1a_65%,#020308_100%)] shadow-2xl">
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
                onClick={() => setZoom((z) => Math.min(1.35, +(z + 0.1).toFixed(2)))}
                className="rounded-lg bg-slate-900 px-2 py-1 text-slate-200 hover:bg-slate-800"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.1).toFixed(2)))}
                className="rounded-lg bg-slate-900 px-2 py-1 text-slate-200 hover:bg-slate-800"
              >
                −
              </button>
              <button
                type="button"
                onClick={resetBuildingView}
                className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-200 hover:bg-amber-500/20"
              >
                🏢 Seluruh Gedung
              </button>
            </div>

            {/* Badge Status Gedung */}
            <div className="absolute right-3.5 top-3.5 z-30 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 text-right text-[11px] backdrop-blur">
              <p className="font-semibold text-white">
                {activeState === "fun"
                  ? "🎮 Arena Hiburan & Game Zone"
                  : activeState === "lounge"
                  ? "☕ Sky VIP Lounge & Espresso Bar"
                  : "🏢 Lantai Eksekutif KAU Tower"}
              </p>
              <p className="text-slate-400">Klik ruangan untuk zoom masuk</p>
            </div>

            {/* 3D Architectural Stage */}
            <div
              className="flex h-full w-full items-center justify-center"
              style={{ perspective: "1350px" }}
            >
              {/* Pelat Lantai Gedung KAU Tower */}
              <div
                className="relative h-[440px] w-[620px] rounded-[26px] border-2 border-amber-400/50 bg-[#0a1022] shadow-[0_50px_110px_rgba(0,0,0,0.98)] transition-transform duration-700 ease-out"
                style={{
                  transformStyle: "preserve-3d",
                  transform: `translate(${panX}px, ${panY}px) scale(${zoom}) rotateX(${tiltX}deg) rotateZ(${rotateZ}deg)`,
                  backgroundImage:
                    "radial-gradient(rgba(251,191,36,0.12) 1px, transparent 1px)",
                  backgroundSize: "18px 18px",
                }}
              >
                {/* Pondasi Beton Gedung Tebal (Extrude 24px ke bawah) */}
                <div
                  className="pointer-events-none absolute inset-0 rounded-[26px] border-b-[24px] border-r-[24px] border-slate-800 bg-slate-900"
                  style={{ transform: "translateZ(-22px)" }}
                />

                {/* === DINDING LUAR GEDUNG TINGGI 3D (Tinggi 58px Tegak Vertikal!) === */}
                {/* Dinding Belakang Utara dengan Jendela Panorama */}
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 flex h-[58px] origin-top items-center justify-around border-b-2 border-amber-400/60 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 px-6 shadow-inner"
                  style={{ transform: "rotateX(-90deg)" }}
                >
                  <div className="h-7 w-24 rounded border border-sky-400/30 bg-sky-950/50 shadow-[inset_0_0_12px_rgba(56,189,248,0.2)]" />
                  <div className="h-7 w-28 rounded border border-amber-400/40 bg-amber-950/30 px-2 flex items-center justify-center text-[8px] font-bold tracking-widest text-amber-300">
                    KAU TOWER HQ
                  </div>
                  <div className="h-7 w-24 rounded border border-sky-400/30 bg-sky-950/50 shadow-[inset_0_0_12px_rgba(56,189,248,0.2)]" />
                </div>

                {/* Dinding Samping Barat Tinggi dengan Jendela Kaca */}
                <div
                  className="pointer-events-none absolute inset-y-0 left-0 flex w-[58px] origin-left flex-col justify-around border-r-2 border-amber-400/60 bg-gradient-to-r from-slate-800 via-slate-900 to-slate-950 py-6"
                  style={{ transform: "rotateY(90deg)" }}
                >
                  <div className="mx-auto h-20 w-7 rounded border border-sky-400/30 bg-sky-950/50" />
                  <div className="mx-auto h-20 w-7 rounded border border-sky-400/30 bg-sky-950/50" />
                </div>

                {/* Dinding Sekat Tengah Horizontal (Memisahkan Zona Kerja Atas & Zona Bawah, ada Pintu Tengah) */}
                <div
                  className="pointer-events-none absolute left-3 top-[47%] h-[34px] w-[36%] origin-top border-b border-slate-500/50 bg-slate-800/90"
                  style={{ transform: "rotateX(-90deg)" }}
                />
                <div
                  className="pointer-events-none absolute right-3 top-[47%] h-[34px] w-[36%] origin-top border-b border-slate-500/50 bg-slate-800/90"
                  style={{ transform: "rotateX(-90deg)" }}
                />

                {/* === BARIS ATAS: 3 RUANGAN KERJA BERDINDING & BERFURNITUR 3D === */}

                {/* 1. SUITE KAU (Kiri Atas) */}
                <div
                  onClick={() => enterRoom("kau")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(2px)",
                    borderColor: selectedId === "kau" ? "#fbbf24" : "rgba(251,191,36,0.45)",
                  }}
                  className="absolute left-3 top-3 h-[43%] w-[30.5%] cursor-pointer rounded-xl border-2 bg-gradient-to-br from-amber-950/40 to-slate-900/90 p-2.5 transition hover:brightness-110"
                >
                  {/* Sekat Kaca Kanan Ruangan Kau */}
                  <div
                    className="pointer-events-none absolute inset-y-0 right-0 w-[36px] origin-right border-l border-amber-400/50 bg-amber-500/15"
                    style={{ transform: "rotateY(-90deg)" }}
                  />
                  <span className="text-[9px] font-extrabold uppercase tracking-wider text-amber-300">
                    🏛️ Suite Kau
                  </span>

                  {/* Meja Direktur Mahoni 3D Bervolume */}
                  <div
                    className="mt-2 h-8 w-24 rounded-md border border-amber-300/70 bg-gradient-to-b from-amber-700 to-amber-950 shadow-xl flex items-center justify-center"
                    style={{ transform: "translateZ(14px)" }}
                  >
                    <span className="text-[8px] font-bold text-amber-100">
                      🖥️ Meja Komando
                    </span>
                  </div>
                  {/* Kaki/Ketebalan Meja */}
                  <div
                    className="h-3 w-24 bg-amber-950/90 border-x border-b border-amber-500/40"
                    style={{ transform: "translateZ(6px)" }}
                  />
                </div>

                {/* 2. LAB KAMI (Tengah Atas) */}
                <div
                  onClick={() => enterRoom("kami")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(2px)",
                    borderColor: selectedId === "kami" ? "#22d3ee" : "rgba(34,211,238,0.45)",
                  }}
                  className="absolute left-[35%] top-3 h-[43%] w-[30%] cursor-pointer rounded-xl border-2 bg-gradient-to-br from-cyan-950/40 to-slate-900/90 p-2.5 transition hover:brightness-110"
                >
                  {/* Sekat Kaca Kanan Lab Kami */}
                  <div
                    className="pointer-events-none absolute inset-y-0 right-0 w-[36px] origin-right border-l border-cyan-400/50 bg-cyan-500/15"
                    style={{ transform: "rotateY(-90deg)" }}
                  />
                  <span className="text-[9px] font-extrabold uppercase tracking-wider text-cyan-300">
                    💻 Lab Kami
                  </span>

                  {/* 2 Menara Rak Server 3D Tinggi + Meja Dev */}
                  <div
                    className="mt-2 flex items-end gap-2"
                    style={{ transform: "translateZ(18px)" }}
                  >
                    <div className="h-11 w-9 rounded border border-cyan-300/70 bg-slate-900 p-1 shadow-xl">
                      <div
                        className="h-1.5 w-full rounded bg-emerald-400"
                        style={{ animation: "kauServerBlink 1.2s infinite" }}
                      />
                      <div className="mt-1 h-1.5 w-full rounded bg-cyan-400" />
                      <div className="mt-1 h-1.5 w-full rounded bg-amber-400" />
                    </div>
                    <div className="h-7 flex-1 rounded border border-cyan-400/50 bg-slate-800 px-1.5 py-1 text-[7.5px] font-semibold text-cyan-200 shadow-lg">
                      🖥️ Dual-4K API
                    </div>
                  </div>
                </div>

                {/* 3. STUDIO DIA (Kanan Atas) */}
                <div
                  onClick={() => enterRoom("dia")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(2px)",
                    borderColor: selectedId === "dia" ? "#f472b6" : "rgba(244,114,182,0.45)",
                  }}
                  className="absolute right-3 top-3 h-[43%] w-[30.5%] cursor-pointer rounded-xl border-2 bg-gradient-to-br from-pink-950/40 to-slate-900/90 p-2.5 transition hover:brightness-110"
                >
                  <span className="text-[9px] font-extrabold uppercase tracking-wider text-pink-300">
                    🎬 Studio Dia
                  </span>

                  {/* Ring-Light 3D Berdiri + Meja Konten */}
                  <div
                    className="mt-2 flex items-center gap-2"
                    style={{ transform: "translateZ(16px)" }}
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-full border-4 border-pink-300 bg-pink-500/20 shadow-[0_0_15px_rgba(244,114,182,0.7)] text-[10px]">
                      💡
                    </div>
                    <div className="h-8 flex-1 rounded border border-pink-300/60 bg-slate-900 px-1.5 py-1 text-[7.5px] font-semibold text-pink-200 shadow-lg">
                      🎨 Meja Ide
                    </div>
                  </div>
                </div>

                {/* === BARIS BAWAH: WAR-ROOM + VIP LOUNGE + ARENA HIBURAN + OBSERVATORY === */}

                {/* 4. WAR-ROOM KAMU (Kiri Bawah) */}
                <div
                  onClick={() => enterRoom("kamu")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(2px)",
                    borderColor: selectedId === "kamu" ? "#34d399" : "rgba(52,211,153,0.45)",
                  }}
                  className="absolute bottom-3 left-3 h-[45%] w-[23.5%] cursor-pointer rounded-xl border-2 bg-gradient-to-br from-emerald-950/40 to-slate-900/90 p-2 transition hover:brightness-110"
                >
                  <div
                    className="pointer-events-none absolute inset-y-0 right-0 w-[30px] origin-right border-l border-emerald-400/50 bg-emerald-500/15"
                    style={{ transform: "rotateY(-90deg)" }}
                  />
                  <span className="text-[8.5px] font-extrabold uppercase tracking-wider text-emerald-300">
                    🚀 War-Room Kamu
                  </span>
                  <div
                    className="mt-2 h-9 rounded border border-emerald-300/60 bg-slate-900 p-1.5 shadow-lg"
                    style={{ transform: "translateZ(14px)" }}
                  >
                    <p className="text-[7.5px] font-bold text-emerald-200">
                      📈 Konsol Ads
                    </p>
                  </div>
                </div>

                {/* 5. SKY VIP LOUNGE & SOFA KULIT 3D (Tengah-Kiri Bawah) */}
                <div
                  onClick={() => focusArea("lounge")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(2px)",
                    borderColor: activeState === "lounge" ? "#fb923c" : "rgba(251,146,60,0.45)",
                  }}
                  className="absolute bottom-3 left-[27.8%] h-[45%] w-[22.5%] cursor-pointer rounded-xl border-2 bg-gradient-to-br from-orange-950/45 to-slate-900/90 p-2 transition hover:brightness-110"
                >
                  <span className="text-[8.5px] font-extrabold uppercase tracking-wider text-orange-300">
                    ☕ VIP Lounge
                  </span>
                  {/* Sofa L-Shape 3D + Mesin Espresso */}
                  <div
                    className="mt-2 space-y-1.5"
                    style={{ transform: "translateZ(12px)" }}
                  >
                    <div className="h-6 rounded-lg border-2 border-amber-600/80 bg-gradient-to-r from-amber-800 to-orange-900 px-1.5 py-0.5 text-[7px] font-bold text-amber-100 shadow-lg">
                      🛋️ Sofa Kulit VIP
                    </div>
                    <div className="h-5 rounded border border-orange-300/50 bg-slate-900 px-1.5 py-0.5 text-[7px] text-orange-200">
                      ☕ Espresso Bar
                    </div>
                  </div>
                </div>

                {/* 6. ARENA HIBURAN & GAME ZONE 3D (Tengah-Kanan Bawah) */}
                <div
                  onClick={() => focusArea("fun")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(2px)",
                    borderColor: activeState === "fun" ? "#e879f9" : "rgba(232,121,249,0.5)",
                  }}
                  className="absolute bottom-3 left-[51.5%] h-[45%] w-[23%] cursor-pointer rounded-xl border-2 bg-gradient-to-br from-fuchsia-950/50 to-slate-900/90 p-2 transition hover:brightness-110"
                >
                  <span className="text-[8.5px] font-extrabold uppercase tracking-wider text-fuchsia-300">
                    🎮 Arena Hiburan
                  </span>
                  {/* Meja Biliar Hijau 3D + Panggung Karaoke/PS5 */}
                  <div
                    className="mt-2 space-y-1.5"
                    style={{ transform: "translateZ(14px)" }}
                  >
                    <div className="flex h-7 items-center justify-center rounded border-2 border-amber-700 bg-emerald-700 text-[7.5px] font-extrabold text-white shadow-lg">
                      🎱 Meja Biliar 3D
                    </div>
                    <div className="h-5 rounded border border-fuchsia-300/60 bg-slate-900 px-1.5 py-0.5 text-[7px] text-fuchsia-200">
                      🎮 PS5 & 🎤 Karaoke
                    </div>
                  </div>
                </div>

                {/* 7. OBSERVATORY SAYA (Kanan Bawah) */}
                <div
                  onClick={() => enterRoom("saya")}
                  style={{
                    transformStyle: "preserve-3d",
                    transform: "translateZ(2px)",
                    borderColor: selectedId === "saya" ? "#a78bfa" : "rgba(167,139,250,0.45)",
                  }}
                  className="absolute bottom-3 right-3 h-[45%] w-[22.5%] cursor-pointer rounded-xl border-2 bg-gradient-to-br from-violet-950/45 to-slate-900/90 p-2 transition hover:brightness-110"
                >
                  <span className="text-[8.5px] font-extrabold uppercase tracking-wider text-violet-300">
                    📊 Observatory Saya
                  </span>
                  <div
                    className="mt-2 h-9 rounded border border-violet-300/60 bg-slate-900 p-1.5 shadow-[0_0_16px_rgba(167,139,250,0.4)]"
                    style={{ transform: "translateZ(15px)" }}
                  >
                    <p className="text-[7.5px] font-bold text-violet-200">
                      🔮 {totalClicks} Klik Live
                    </p>
                  </div>
                </div>

                {/* 5 KARAKTER 3D BERANIMASI */}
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
                        enterRoom(staff.id);
                      }}
                      style={{
                        left: `${pos.x}%`,
                        top: `${pos.y}%`,
                        transformStyle: "preserve-3d",
                        transform: `translate(-50%, -50%) translateZ(34px) rotateZ(${-rotateZ}deg) rotateX(${-tiltX}deg)`,
                      }}
                      className="group absolute z-20 flex flex-col items-center transition-all duration-1000 ease-in-out focus:outline-none"
                    >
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

                        {/* Aura Lantai */}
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

            {/* Info Ruangan di Bawah Layar 3D */}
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

        {/* KANAN (5 Kolom): Panel Interaksi & Tegur Sapa Tatap Muka */}
        <section className="flex h-[630px] flex-col overflow-hidden rounded-3xl border border-amber-500/25 bg-slate-900/80 shadow-2xl lg:col-span-5">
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
                📋 Laporan Kerja
              </button>
              <button
                type="button"
                onClick={() => {
                  focusArea("fun");
                  void sendMessage(
                    `Yuk ${selectedStaff.name}, kita main biliar atau karaoke bareng di Arena Hiburan!`
                  );
                }}
                className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-300 transition hover:border-fuchsia-400/50 hover:text-fuchsia-200"
              >
                🎮 Ajak Main di Arena Hiburan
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