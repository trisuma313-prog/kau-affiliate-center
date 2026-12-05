"use client";

import { useEffect, useMemo, useState } from "react";
import { supabasePublic as supabase } from "../../src/lib/supabase";

type StaffId = "kau" | "raka" | "nadia" | "bima" | "sinta";
type RoomId = "command" | "workspace" | "meeting" | "lounge";

interface StaffMember {
  id: StaffId;
  name: string;
  role: string;
  division: string;
  avatar: string;
  accent: string;
  badgeColor: string;
  workRoom: RoomId;
  breakRoom: RoomId;
  workActivity: string;
  breakActivity: string;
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

const STAFF_LIST: StaffMember[] = [
  {
    id: "kau",
    name: "Kau",
    role: "Chief Operating Officer",
    division: "Komando Utama",
    avatar: "👔",
    accent: "from-amber-400 to-amber-600",
    badgeColor: "border-amber-400/40 bg-amber-500/15 text-amber-200",
    workRoom: "command",
    breakRoom: "lounge",
    workActivity: "Mengawasi seluruh divisi & menyaring laporan untuk MAS KU",
    breakActivity: "Menikmati espresso sambil menyiapkan agenda strategi esok",
    greetingMorning: "Selamat pagi, MAS KU! Semua meja divisi sudah siap operasi hari ini.",
    greetingDay: "Siang, MAS KU! Arus kerja kantor berjalan mulus sesuai target.",
    greetingEvening: "Malam, MAS KU! Saya tetap berjaga memantau sistem untuk MAS KU.",
  },
  {
    id: "raka",
    name: "Raka",
    role: "Lead Engineer",
    division: "KAU-Core",
    avatar: "👨‍💻",
    accent: "from-cyan-400 to-blue-600",
    badgeColor: "border-cyan-400/40 bg-cyan-500/15 text-cyan-200",
    workRoom: "workspace",
    breakRoom: "lounge",
    workActivity: "Memantau server Vercel, API Open Graph & trigger Supabase",
    breakActivity: "Rehat sejenak menyeruput kopi hitam di Sky Lounge",
    greetingMorning: "Pagi MAS KU! Server Vercel & database hijau semua tanpa error.",
    greetingDay: "Halo MAS KU! Rute redirect dan pencatat klik berjalan kilat.",
    greetingEvening: "Malam MAS KU! Lagi santai sebentar sambil ngecek log sistem.",
  },
  {
    id: "nadia",
    name: "Nadia",
    role: "Creative Strategist",
    division: "KAU-Konten",
    avatar: "👩‍🎨",
    accent: "from-pink-400 to-rose-600",
    badgeColor: "border-pink-400/40 bg-pink-500/15 text-pink-200",
    workRoom: "meeting",
    breakRoom: "lounge",
    workActivity: "Meracik naskah FB Pro & hook storytelling produk unggulan",
    breakActivity: "Cari inspirasi visual sambil ngemil croissant di Pantry",
    greetingMorning: "Pagi MAS KU! Ide konten hari ini udah aku siapkan biar interaksi naik!",
    greetingDay: "Siang MAS KU! Baru selesai poles caption promosi biar makin memikat.",
    greetingEvening: "Malam MAS KU! Lagi santai sambil nyatet ide produk viral besok.",
  },
  {
    id: "bima",
    name: "Bima",
    role: "Ads Specialist",
    division: "KAU-Ads",
    avatar: "🚀",
    accent: "from-emerald-400 to-teal-600",
    badgeColor: "border-emerald-400/40 bg-emerald-500/15 text-emerald-200",
    workRoom: "workspace",
    breakRoom: "lounge",
    workActivity: "Menyetel audiens Meta Ads & menjaga biaya per klik tetap hemat",
    breakActivity: "Peregangan ringan di Lounge setelah analisis grafik iklan",
    greetingMorning: "Pagi MAS KU! Siap panaskan mesin iklan dengan budget paling efisien.",
    greetingDay: "Siang MAS KU! Struktur Ad Set sudah siap kapan pun mau gas.",
    greetingEvening: "Malam MAS KU! Lagi mantau jam tayang terbaik audiens pembeli.",
  },
  {
    id: "sinta",
    name: "Sinta",
    role: "Data & Conversion Analyst",
    division: "KAU-Pantau",
    avatar: "📊",
    accent: "from-violet-400 to-purple-600",
    badgeColor: "border-violet-400/40 bg-violet-500/15 text-violet-200",
    workRoom: "command",
    breakRoom: "lounge",
    workActivity: "Merekap klik per sumber trafik (WA, FB Pro, Katalog, Ads)",
    breakActivity: "Istirahat minum teh hangat di Sky Pantry sambil baca tren",
    greetingMorning: "Pagi MAS KU! Dasbor analitik klik sudah sinkron sejak subuh.",
    greetingDay: "Siang MAS KU! Setiap klik masuk langsung tercatat otomatis di tabel.",
    greetingEvening: "Malam MAS KU! Rekap harian rapi dan siap dilaporkan kapan saja.",
  },
];

const ROOMS: {
  id: RoomId;
  title: string;
  subtitle: string;
  icon: string;
  facilities: string[];
}[] = [
  {
    id: "command",
    title: "Executive Command Suite",
    subtitle: "Ruang Pimpinan & Radar Data Real-Time",
    icon: "🏛️",
    facilities: ["Wall-Screen Analitik", "Meja Mahoni Eksekutif", "Jalur Prioritas MAS KU"],
  },
  {
    id: "workspace",
    title: "Tech & Performance Studio",
    subtitle: "Divisi Infrastruktur & Mesin Trafik",
    icon: "💻",
    facilities: ["Dual-Monitor 4K", "Kursi Ergonomis", "Server Monitor Live"],
  },
  {
    id: "meeting",
    title: "Glass War-Room & Creative Lab",
    subtitle: "Ruang Strategi Konten & Rapat Tim",
    icon: "GlassBoard",
    facilities: ["Smartboard Ide", "Studio Foto Produk", "Meja Rapat Kaca"],
  },
  {
    id: "lounge",
    title: "Sky Pantry & VIP Lounge",
    subtitle: "Area Kopi, Istirahat & Obrolan Santai",
    icon: "☕",
    facilities: ["Mesin Espresso Italia", "Sofa Panorama Kota", "Snack & Musik Santai"],
  },
];

function getOfficeSchedule(now: Date) {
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

  let scheduleLabel = "Jam Kerja Produktif";
  let period: "morning" | "day" | "evening" = "day";

  if (hour >= 5 && hour < 11) {
    period = "morning";
    scheduleLabel = hour < 8 ? "Persiapan Pagi & Kopi" : "Sesi Kerja Pagi";
  } else if (hour >= 11 && hour < 17) {
    period = "day";
    if (hour === 12) scheduleLabel = "Istirahat Makan Siang (Pantry)";
    else if (hour === 15) scheduleLabel = "Coffee Break Sore (VIP Lounge)";
    else scheduleLabel = "Sesi Kerja Fokus Siang";
  } else {
    period = "evening";
    scheduleLabel = hour >= 21 ? "Jam Santai Malam & Auto-Pilot" : "Sesi Evaluasi Malam";
  }

  return { timeText, isBreakTime, scheduleLabel, period };
}

export default function VirtualOfficePage() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedStaffId, setSelectedStaffId] = useState<StaffId>("kau");
  const [forceMode, setForceMode] = useState<"auto" | "work" | "break">("auto");
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [chats, setChats] = useState<Record<StaffId, ChatMessage[]>>({
    kau: [],
    raka: [],
    nadia: [],
    bima: [],
    sinta: [],
  });

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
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

  const schedule = useMemo(() => getOfficeSchedule(now), [now]);
  const isBreak =
    forceMode === "auto" ? schedule.isBreakTime : forceMode === "break";

  const selectedStaff = useMemo(
    () => STAFF_LIST.find((s) => s.id === selectedStaffId) || STAFF_LIST[0],
    [selectedStaffId]
  );

  const totalClicks = useMemo(
    () => products.reduce((sum, p) => sum + (Number(p.click_count) || 0), 0),
    [products]
  );

  // Sapaan otomatis saat MAS KU menghampiri meja/ruangan seorang anggota
  useEffect(() => {
    setChats((prev) => {
      if (prev[selectedStaffId].length > 0) return prev;
      const greet =
        schedule.period === "morning"
          ? selectedStaff.greetingMorning
          : schedule.period === "day"
          ? selectedStaff.greetingDay
          : selectedStaff.greetingEvening;

      const statusNote = isBreak
        ? `Kebetulan saya lagi santai sebentar di VIP Lounge (${selectedStaff.breakActivity.toLowerCase()}).`
        : `Saya sedang di pos kerja (${selectedStaff.workActivity.toLowerCase()}).`;

      return {
        ...prev,
        [selectedStaffId]: [
          {
            id: `welcome-${selectedStaffId}`,
            sender: "staff",
            staffId: selectedStaffId,
            text: `${greet} ${statusNote} Ada yang bisa langsung saya bantu, MAS KU?`,
            time: schedule.timeText,
          },
        ],
      };
    });
  }, [selectedStaffId, selectedStaff, schedule, isBreak]);

  async function sendMessage(customPrompt?: string) {
    const text = (customPrompt ?? input).trim();
    if (!text || sending) return;

    const currentHistory = chats[selectedStaffId];
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      staffId: selectedStaffId,
      text,
      time: schedule.timeText,
    };

    setChats((prev) => ({
      ...prev,
      [selectedStaffId]: [...prev[selectedStaffId], userMsg],
    }));
    if (!customPrompt) setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/office-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffId: selectedStaffId,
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
        staffId: selectedStaffId,
        text: data.reply || "Siap, MAS KU!",
        time: getOfficeSchedule(new Date()).timeText,
      };
      setChats((prev) => ({
        ...prev,
        [selectedStaffId]: [...prev[selectedStaffId], replyMsg],
      }));
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#04060d] text-slate-100">
      {/* Top Executive Bar */}
      <header className="sticky top-0 z-20 border-b border-amber-500/15 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 font-bold text-slate-950 shadow-lg shadow-amber-500/20">
              K
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                  KAU Executive Virtual Office
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
                  Live
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {schedule.timeText} • {schedule.scheduleLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Kontrol Suasana Kantor (Otomatis / Jam Kerja / Jam Santai) */}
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
                Mode Kerja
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
                Mode Santai
              </button>
            </div>

            <a
              href="/products"
              className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-400/40"
            >
              Control Center
            </a>
            <a
              href="/"
              className="rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-2 text-xs font-medium text-slate-400 transition hover:text-white"
            >
              Katalog
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* KIRI (7 Kolom): Denah Lantai Kantor Premium & Pergerakan Anggota */}
        <section className="space-y-5 lg:col-span-7">
          {/* Strip Indikator Kinerja Kantor Real-Time */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">
                Tim Bertugas
              </p>
              <p className="mt-1 text-xl font-bold text-white">5 / 5 Aktif</p>
            </div>
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">
                Produk Katalog
              </p>
              <p className="mt-1 text-xl font-bold text-amber-300">
                {products.length} Item
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">
                Total Klik Terpantau
              </p>
              <p className="mt-1 text-xl font-bold text-emerald-400">
                {totalClicks} Klik
              </p>
            </div>
          </div>

          {/* 4 Ruangan Kantor Eksekutif */}
          <div className="grid gap-4 sm:grid-cols-2">
            {ROOMS.map((room) => {
              const occupants = STAFF_LIST.filter((m) =>
                isBreak ? m.breakRoom === room.id : m.workRoom === room.id
              );

              return (
                <div
                  key={room.id}
                  className={`relative overflow-hidden rounded-3xl border p-4 transition duration-500 ${
                    room.id === "lounge" && isBreak
                      ? "border-amber-400/40 bg-gradient-to-b from-amber-500/10 to-slate-900/90"
                      : "border-slate-800 bg-gradient-to-b from-slate-900/80 to-slate-950/90"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-white">
                        {room.id === "meeting" ? "🪟" : room.icon} {room.title}
                      </h2>
                      <p className="text-[11px] text-slate-400">
                        {room.subtitle}
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-800/90 px-2.5 py-0.5 text-[10px] font-medium text-slate-300">
                      {occupants.length} Orang
                    </span>
                  </div>

                  {/* Fasilitas Premium Ruangan */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {room.facilities.map((fac) => (
                      <span
                        key={fac}
                        className="rounded-lg border border-slate-800 bg-slate-950/70 px-2 py-0.5 text-[10px] text-slate-400"
                      >
                        {fac}
                      </span>
                    ))}
                  </div>

                  {/* Avatar Pegawai di Ruangan Ini */}
                  <div className="mt-4 space-y-2.5">
                    {occupants.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                        {isBreak
                          ? "Tim sedang rehat di VIP Lounge ☕"
                          : "Ruangan dalam mode siaga otomatis"}
                      </div>
                    ) : (
                      occupants.map((staff) => {
                        const isSelected = staff.id === selectedStaffId;
                        return (
                          <button
                            key={staff.id}
                            type="button"
                            onClick={() => setSelectedStaffId(staff.id)}
                            className={`group flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                              isSelected
                                ? "border-amber-400 bg-amber-500/10 shadow-lg shadow-amber-500/10"
                                : "border-slate-800 bg-slate-900/80 hover:border-slate-700 hover:bg-slate-900"
                            }`}
                          >
                            <div className="relative">
                              <div
                                className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${staff.accent} text-xl shadow-md transition-transform duration-300 group-hover:scale-105 ${
                                  isBreak ? "animate-pulse" : "animate-bounce"
                                }`}
                                style={{ animationDuration: "3.2s" }}
                              >
                                {staff.avatar}
                              </div>
                              <span
                                className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-slate-950 ${
                                  isBreak ? "bg-amber-400" : "bg-emerald-400"
                                }`}
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-white">
                                  {staff.name}
                                </span>
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${staff.badgeColor}`}
                                >
                                  {staff.division}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-xs text-slate-400">
                                {isBreak
                                  ? `☕ ${staff.breakActivity}`
                                  : `⚡ ${staff.workActivity}`}
                              </p>
                            </div>

                            <span className="text-xs font-medium text-amber-300 opacity-80 group-hover:opacity-100">
                              Sapa →
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* KANAN (5 Kolom): Ruang Tegur Sapa & Interaksi Langsung */}
        <section className="flex h-[680px] flex-col overflow-hidden rounded-3xl border border-amber-500/20 bg-slate-900/75 shadow-2xl lg:col-span-5">
          {/* Header Anggota Terpilih */}
          <div className="border-b border-slate-800 bg-slate-950/70 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${selectedStaff.accent} text-2xl shadow-lg`}
                >
                  {selectedStaff.avatar}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-white">
                      {selectedStaff.name}
                    </h2>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${selectedStaff.badgeColor}`}
                    >
                      {selectedStaff.division}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{selectedStaff.role}</p>
                </div>
              </div>

              <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300">
                {isBreak ? "☕ Santai" : "💼 Bertugas"}
              </span>
            </div>

            {/* Tombol Sapa Cepat */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Halo ${selectedStaff.name}, gimana kabar dan progres kerjaan hari ini?`
                  )
                }
                className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                👋 Sapa & Tanya Kabar
              </button>
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Minta laporan singkat dari divisi ${selectedStaff.division} sekarang.`
                  )
                }
                className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                📋 Minta Laporan
              </button>
              <button
                type="button"
                onClick={() =>
                  void sendMessage(
                    `Yuk ngopi santai sebentar sambil diskusi ide selanjutnya.`
                  )
                }
                className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-300 transition hover:border-amber-400/50 hover:text-amber-200"
              >
                ☕ Ajak Ngobrol Santai
              </button>
            </div>
          </div>

          {/* Riwayat Percakapan */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {chats[selectedStaffId].map((msg) => (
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
                <span>{selectedStaff.name} sedang mengetik balasan...</span>
              </div>
            )}
          </div>

          {/* Kolom Ketik Tegur Sapa */}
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
                placeholder={`Sapa atau beri arahan ke ${selectedStaff.name}...`}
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