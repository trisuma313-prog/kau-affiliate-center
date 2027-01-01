"use client";
import { MobileSelect } from "@/src/components/MobileSelect";


import AgentBusInbox from "../../src/components/AgentBusInbox";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { supabase } from "../../src/lib/supabase";
import { loadOfficeBriefings, saveOfficeBriefing, exportBriefingsMarkdown } from "../../src/lib/office-history";
import {
  KAU_TOWER_SOP_RULES,
  DAILY_AGENDA_TIMELINE,
  STAFF_JUKNIS_LIST,
} from "../../src/lib/officeJuknis";

type StaffId = "kau" | "kami" | "dia" | "kamu" | "saya";
type OfficeActivityMode =
  | "auto"
  | "briefing"
  | "work"
  | "ishoma"
  | "pantry"
  | "musholla"
  | "lounge"
  | "fun";
type SceneLighting = "daylight" | "night";
type ZoneId = StaffId | "lounge" | "fun" | "pantry" | "musholla";
type MissionTrack = "all" | "fbpro" | "affiliate";

type PoseAction =
  | "type_desk"
  | "sip_coffee_desk"
  | "present_board"
  | "inspect_server"
  | "studio_acting"
  | "stretch_break"
  | "take_notes"
  | "briefing_lead"
  | "briefing_listen"
  | "pray_jamaah"
  | "pantry_pour"
  | "pantry_eat"
  | "lounge_sofa"
  | "lounge_chat"
  | "billiard_shoot"
  | "cinema_cheer";

interface PatrolWaypoint {
  pos: [number, number];
  action: PoseAction;
  lookAt?: [number, number];
  emote: string;
}

interface Staff3D {
  id: StaffId;
  name: string;
  role: string;
  division: string;
  roomTitle: string;
  suitColor: number;
  shirtColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor: number;
  badgeHex: string;
  accessory: string;
  isFemale?: boolean;
  briefingWaypoints: PatrolWaypoint[];
  workWaypoints: PatrolWaypoint[];
  pantryWaypoints: PatrolWaypoint[];
  mushollaWaypoints: PatrolWaypoint[];
  loungeWaypoints: PatrolWaypoint[];
  funWaypoints: PatrolWaypoint[];
  camFocus: [number, number, number];
  camPos: [number, number, number];
  briefingBubble: string;
  workBubble: string;
  pantryBubble: string;
  mushollaBubble: string;
  loungeBubble: string;
  funBubble: string;
  quickReplies: string[];
}

interface BriefingEntry {
  id: string;
  command: string;
  trackLabel: string;
  time: string;
  responses: {
    staffId: StaffId;
    name: string;
    division: string;
    accessory: string;
    text: string;
  }[];
}

interface ProductSummary {
  id: number;
  name: string;
  marketplace: string | null;
  click_count: number | null;
}

const STAFF_3D: Staff3D[] = [
  {
    id: "kau",
    name: "Kau",
    role: "Chief Operating Officer",
    division: "Komando Utama",
    roomTitle: "Executive Command Suite",
    suitColor: 0x1e293b,
    shirtColor: 0xf8fafc,
    pantsColor: 0x0f172a,
    skinColor: 0xe8b88a,
    hairColor: 0x18181b,
    badgeHex: "#fbbf24",
    accessory: "👔",
    briefingWaypoints: [
      { pos: [-8.5, -5.95], action: "briefing_lead", lookAt: [-8.5, -3.5], emote: "📢 Pimpin Briefing" },
    ],
    workWaypoints: [
      { pos: [-8.5, -5.72], action: "type_desk", lookAt: [-8.5, -7.2], emote: "⌨️ Review Laporan" },
      { pos: [-8.5, -5.72], action: "sip_coffee_desk", lookAt: [-8.5, -7.2], emote: "☕ Minum Kopi" },
      { pos: [-10.3, -4.6], action: "present_board", lookAt: [-8.5, -8.5], emote: "📊 Cek Target KPI" },
      { pos: [-6.8, -4.4], action: "take_notes", lookAt: [-8.5, -6.5], emote: "📝 Catat Strategi" },
    ],
    pantryWaypoints: [
      { pos: [-9.8, 11.9], action: "pantry_pour", lookAt: [-9.8, 10.8], emote: "☕ Seduh Kopi" },
      { pos: [-8.4, 12.4], action: "pantry_eat", lookAt: [-7.2, 13.3], emote: "🍽️ Makan Siang" },
      { pos: [-6.6, 12.4], action: "lounge_chat", lookAt: [-8.2, 12.4], emote: "💬 Ngobrol Tim" },
    ],
    mushollaWaypoints: [
      { pos: [4.2, 11.8], action: "pray_jamaah", lookAt: [11.9, 11.8], emote: "🤲 Sholat Jamaah" },
    ],
    loungeWaypoints: [
      { pos: [-3.4, 3.55], action: "lounge_sofa", lookAt: [-2.6, 4.6], emote: "🛋️ Santai di Sofa" },
      { pos: [-2.1, 4.9], action: "lounge_chat", lookAt: [-3.4, 3.8], emote: "☕ Coffee Break" },
    ],
    funWaypoints: [
      { pos: [2.2, 4.6], action: "cinema_cheer", lookAt: [3.2, 1.1], emote: "🎬 Nonton Cinema" },
      { pos: [1.8, 3.3], action: "billiard_shoot", lookAt: [3.2, 3.3], emote: "🎱 Giliran Biliar" },
    ],
    camFocus: [-8.5, 1.2, -5.2],
    camPos: [-8.5, 7.2, 2.2],
    briefingBubble:
      "Pagi tim! Hari ini kita bagi fokus: FB Pro Tri SuMa kejar watch time murni, dan KAU Center kejar klik produk!",
    workBubble:
      "Halo MAS KU! Jalur monetisasi FB Pro Tri SuMa dan jalur penjualan produk KAU Center berjalan terpisah & terkendali.",
    pantryBubble:
      "Lagi seduh kopi hitam dan makan siang bareng tim di Pantry dulu sebelum lanjut cek laporan, MAS KU!",
    mushollaBubble:
      "Alhamdulillah, sedang menunaikan sholat berjamaah di Musholla kantor, MAS KU.",
    loungeBubble:
      "Siang MAS KU! Lagi santai di sofa Sky Lounge sambil menyelaraskan jadwal produksi animasi.",
    funBubble:
      "Santai nonton layar cinema & main biliar di Arena Hiburan, MAS KU! Siap terima perintah kapan pun.",
    quickReplies: [
      "Siap MAS KU! Jalur FB Pro murni edukasi dan jalur penjualan produk sudah dipisahkan.",
    ],
  },
  {
    id: "kami",
    name: "Kami",
    role: "Lead Engineer",
    division: "KAU-Core",
    roomTitle: "Core Server & Dev Lab",
    suitColor: 0x0284c7,
    shirtColor: 0xf0f9ff,
    pantsColor: 0x1e293b,
    skinColor: 0xdba678,
    hairColor: 0x090d16,
    badgeHex: "#22d3ee",
    accessory: "💻",
    briefingWaypoints: [
      { pos: [-10.0, -4.3], action: "briefing_listen", lookAt: [-8.5, -5.95], emote: "👂 Simak Briefing" },
    ],
    workWaypoints: [
      { pos: [0, -5.72], action: "type_desk", lookAt: [0, -7.2], emote: "💻 Coding API" },
      { pos: [-2.0, -7.1], action: "inspect_server", lookAt: [-2.7, -7.6], emote: "🖥️ Cek Rak Server" },
      { pos: [0, -5.72], action: "sip_coffee_desk", lookAt: [0, -7.2], emote: "☕ Kopi Developer" },
      { pos: [2.0, -7.1], action: "inspect_server", lookAt: [2.7, -7.6], emote: "⚡ Audit Database" },
    ],
    pantryWaypoints: [
      { pos: [-5.6, 11.9], action: "pantry_pour", lookAt: [-5.6, 11.1], emote: "💧 Isi Air Minum" },
      { pos: [-7.4, 12.4], action: "pantry_eat", lookAt: [-7.2, 13.3], emote: "🍱 Makan Siang" },
    ],
    mushollaWaypoints: [
      { pos: [4.2, 13.2], action: "pray_jamaah", lookAt: [11.9, 13.2], emote: "🤲 Sholat Jamaah" },
    ],
    loungeWaypoints: [
      { pos: [-4.05, 4.4], action: "lounge_sofa", lookAt: [-2.6, 4.5], emote: "🛋️ Rehat Sejenak" },
      { pos: [-3.1, 5.5], action: "lounge_chat", lookAt: [-2.1, 4.9], emote: "💬 Diskusi Santai" },
    ],
    funWaypoints: [
      { pos: [4.6, 3.3], action: "billiard_shoot", lookAt: [3.2, 3.3], emote: "🎱 Bidik 8-Ball" },
      { pos: [3.8, 4.7], action: "cinema_cheer", lookAt: [3.2, 1.1], emote: "🎮 Nonton Pertandingan" },
    ],
    camFocus: [0, 1.2, -5.2],
    camPos: [0, 7.2, 2.2],
    briefingBubble:
      "Laporan pagi: Server Vercel & database Supabase hijau 100%, siap menampung trafik hari ini!",
    workBubble:
      "Halo MAS KU! Lagi coding & mengecek lampu rak server KAU Center—semua jalur pelacakan /go/ aktif!",
    pantryBubble:
      "Isi ulang air mineral & makan siang di Pantry dulu biar fokus coding lagi, MAS KU!",
    mushollaBubble:
      "Sedang rehat sejenak untuk sholat berjamaah di Musholla kantor, MAS KU.",
    loungeBubble:
      "Server dingin & API stabil, MAS KU! Lagi rehat di sofa Sky Lounge.",
    funBubble:
      "Lagi tanding biliar 8-ball melawan Kamu di Arena Hiburan, MAS KU!",
    quickReplies: [
      "Seluruh sistem KAU Center siap mendukung baik konten publik maupun penjualan produk.",
    ],
  },
  {
    id: "dia",
    name: "Dia",
    role: "Creative & Animation",
    division: "KAU-Konten",
    roomTitle: "Creative & Animation Studio",
    suitColor: 0xbe185d,
    shirtColor: 0xfdf2f8,
    pantsColor: 0x1e1b4b,
    skinColor: 0xf3cbb0,
    hairColor: 0x2d1810,
    badgeHex: "#f472b6",
    accessory: "🎨",
    isFemale: true,
    briefingWaypoints: [
      { pos: [-7.0, -4.3], action: "briefing_listen", lookAt: [-8.5, -5.95], emote: "✍️ Catat Arahan" },
    ],
    workWaypoints: [
      { pos: [8.5, -5.72], action: "type_desk", lookAt: [8.5, -7.2], emote: "🎨 Render Animasi" },
      { pos: [10.6, -6.8], action: "studio_acting", lookAt: [10.6, -5.5], emote: "🎬 Acting Green Screen" },
      { pos: [8.5, -5.72], action: "sip_coffee_desk", lookAt: [8.5, -7.2], emote: "🍵 Teh Hangat Studio" },
      { pos: [6.8, -4.6], action: "take_notes", lookAt: [8.5, -6.5], emote: "📖 Susun Storyboard" },
    ],
    pantryWaypoints: [
      { pos: [-7.5, 11.9], action: "pantry_pour", lookAt: [-7.5, 10.9], emote: "🍵 Seduh Teh Melati" },
      { pos: [-6.2, 12.4], action: "pantry_eat", lookAt: [-7.2, 13.3], emote: "🥗 Makan Siang" },
    ],
    mushollaWaypoints: [
      { pos: [7.8, 12.0], action: "pray_jamaah", lookAt: [11.9, 12.0], emote: "🤲 Sholat Dzuhur" },
    ],
    loungeWaypoints: [
      { pos: [-2.5, 3.55], action: "lounge_sofa", lookAt: [-2.6, 4.6], emote: "💡 Cari Ide Cerita" },
      { pos: [-1.8, 5.4], action: "lounge_chat", lookAt: [-3.1, 5.5], emote: "💬 Brainstorming" },
    ],
    funWaypoints: [
      { pos: [3.2, 2.0], action: "studio_acting", lookAt: [3.2, 4.5], emote: "🎤 Nyanyi Karaoke" },
      { pos: [4.4, 5.6], action: "cinema_cheer", lookAt: [3.2, 1.1], emote: "👏 Tepuk Tangan" },
    ],
    camFocus: [8.5, 1.2, -5.2],
    camPos: [8.5, 7.2, 2.2],
    briefingBubble:
      "Siap Briefing! Hari ini Studio akan merampungkan 2 storyboard animasi edukasi 9:16 untuk FB Pro Tri SuMa!",
    workBubble:
      "Hai MAS KU! Studio lagi merender visual & latihan pose gerakan di depan Green Screen Ring Light!",
    pantryBubble:
      "Lagi bikin teh melati hangat & makan siang di Pantry biar ide visual makin segar, MAS KU!",
    mushollaBubble:
      "Sedang sholat & berdoa di area Musholla putri, MAS KU.",
    loungeBubble:
      "Lagi merancang ide cerita animasi keluarga yang seru di sofa Lounge, MAS KU!",
    funBubble:
      "Lagi latihan vokal & musik latar animasi di panggung Arena Hiburan, MAS KU!",
    quickReplies: [
      "Naskah & prompt animasi edukasi 9:16 murni tanpa jualan siap dirender untuk FB Pro Tri SuMa!",
    ],
  },
  {
    id: "kamu",
    name: "Kamu",
    role: "Ads & Growth Specialist",
    division: "KAU-Ads",
    roomTitle: "Performance Ads War-Room",
    suitColor: 0x065f46,
    shirtColor: 0xecfdf5,
    pantsColor: 0x0f172a,
    skinColor: 0xdfa878,
    hairColor: 0x18181b,
    badgeHex: "#34d399",
    accessory: "🚀",
    briefingWaypoints: [
      { pos: [-9.6, -3.1], action: "briefing_listen", lookAt: [-8.5, -5.95], emote: "🚀 Siap Eksekusi" },
    ],
    workWaypoints: [
      { pos: [-9.5, 4.38], action: "type_desk", lookAt: [-9.5, 2.8], emote: "📈 Optimasi Trafik" },
      { pos: [-10.8, 6.2], action: "stretch_break", lookAt: [-9.5, 4.0], emote: "🙆 Peregangan Bahu" },
      { pos: [-9.5, 4.38], action: "sip_coffee_desk", lookAt: [-9.5, 2.8], emote: "☕ Kopi Semangat" },
      { pos: [-8.1, 6.1], action: "take_notes", lookAt: [-9.5, 4.0], emote: "🗓️ Jadwal Tayang" },
    ],
    pantryWaypoints: [
      { pos: [-9.2, 12.4], action: "pantry_eat", lookAt: [-7.2, 13.3], emote: "🍛 Makan Siang" },
      { pos: [-8.2, 11.9], action: "lounge_chat", lookAt: [-9.8, 11.9], emote: "💬 Cerita Seru" },
    ],
    mushollaWaypoints: [
      { pos: [6.0, 11.8], action: "pray_jamaah", lookAt: [11.9, 11.8], emote: "🤲 Sholat Jamaah" },
    ],
    loungeWaypoints: [
      { pos: [-2.6, 5.2], action: "sip_coffee_desk", lookAt: [-2.6, 4.5], emote: "☕ Seduh Espresso" },
      { pos: [-3.9, 6.2], action: "lounge_chat", lookAt: [-2.5, 3.8], emote: "💬 Ngobrol Santai" },
    ],
    funWaypoints: [
      { pos: [1.8, 3.3], action: "billiard_shoot", lookAt: [3.2, 3.3], emote: "🎱 Sodok Bola Biliar" },
      { pos: [3.2, 4.4], action: "cinema_cheer", lookAt: [4.6, 3.3], emote: "🙌 Sorak Kemenangan" },
    ],
    camFocus: [-9.5, 1.2, 5.4],
    camPos: [-9.5, 7.2, 12.2],
    briefingBubble:
      "Pagi MAS KU! Jadwal posting jam tayang emas FB Pro & kampanye produk sudah masuk papan target.",
    workBubble:
      "Siap MAS KU! Strategi organik FB Pro (tanpa link jualan) dipisah total dari kampanye iklan produk!",
    pantryBubble:
      "Makan siang bareng tim di Pantry dulu, MAS KU—biar energi nge-boost konten penuh lagi!",
    mushollaBubble:
      "Lagi menunaikan sholat berjamaah di Musholla kantor, MAS KU.",
    loungeBubble:
      "Lagi menikmati espresso hangat sambil analisis jam tayang emas di Sky Lounge, MAS KU!",
    funBubble:
      "Lagi membidik bola biliar 8-ball di meja hijau Arena Hiburan, MAS KU!",
    quickReplies: [
      "Untuk FB Pro murni fokus watch time & interaksi tanpa link; untuk produk baru kita arahkan ke link KAU.",
    ],
  },
  {
    id: "saya",
    name: "Saya",
    role: "Data & Conversion Analyst",
    division: "KAU-Pantau",
    roomTitle: "Data & Analytics Observatory",
    suitColor: 0x4c1d95,
    shirtColor: 0xf5f3ff,
    pantsColor: 0x1e1b4b,
    skinColor: 0xe8b88a,
    hairColor: 0x27272a,
    badgeHex: "#a78bfa",
    accessory: "📊",
    briefingWaypoints: [
      { pos: [-7.4, -3.1], action: "briefing_listen", lookAt: [-8.5, -5.95], emote: "📊 Bawa Data" },
    ],
    workWaypoints: [
      { pos: [9.5, 4.58], action: "type_desk", lookAt: [9.5, 3.0], emote: "📊 Audit Konversi" },
      { pos: [10.8, 3.6], action: "present_board", lookAt: [9.5, 3.5], emote: "🔮 Cek Hologram Data" },
      { pos: [9.5, 4.58], action: "sip_coffee_desk", lookAt: [9.5, 3.0], emote: "☕ Kopi Analis" },
      { pos: [8.1, 6.2], action: "take_notes", lookAt: [9.5, 4.2], emote: "📋 Rekap Metrik" },
    ],
    pantryWaypoints: [
      { pos: [-6.4, 13.9], action: "pantry_eat", lookAt: [-7.2, 13.3], emote: "🍽️ Makan Siang" },
      { pos: [-5.6, 12.1], action: "pantry_pour", lookAt: [-5.6, 11.1], emote: "💧 Minum Air" },
    ],
    mushollaWaypoints: [
      { pos: [6.0, 13.2], action: "pray_jamaah", lookAt: [11.9, 13.2], emote: "🤲 Sholat Jamaah" },
    ],
    loungeWaypoints: [
      { pos: [-4.05, 5.1], action: "lounge_sofa", lookAt: [-2.6, 4.5], emote: "🛋️ Santai Sejenak" },
      { pos: [-2.2, 6.1], action: "lounge_chat", lookAt: [-3.9, 6.2], emote: "💬 Evaluasi Santai" },
    ],
    funWaypoints: [
      { pos: [2.7, 5.4], action: "cinema_cheer", lookAt: [3.2, 1.1], emote: "🍿 Nonton Animasi" },
      { pos: [4.3, 4.7], action: "cinema_cheer", lookAt: [3.2, 3.3], emote: "👏 Dukung Tim Biliar" },
    ],
    camFocus: [9.5, 1.2, 5.4],
    camPos: [9.5, 7.2, 12.2],
    briefingBubble:
      "Data semalam sudah direkap: sumber klik dari WhatsApp masih memimpin konversi tertinggi!",
    workBubble:
      "Halo MAS KU! Saya memantau metrik pertumbuhan FB Pro dan metrik klik produk secara terpisah di Observatory.",
    pantryBubble:
      "Rehat makan siang sebentar di Pantry sebelum audit statistik sore, MAS KU!",
    mushollaBubble:
      "Sedang sholat berjamaah di Musholla kantor, MAS KU.",
    loungeBubble:
      "Data klik sinkron aman, MAS KU! Lagi santai di sofa Sky Lounge.",
    funBubble:
      "Lagi review tayangan animasi di layar Mini Cinema Arena Hiburan, MAS KU!",
    quickReplies: [
      "Laporan klik produk dan progres target FB Pro tercatat rapi dalam dua jalur terpisah.",
    ],
  },
];

function getWibSchedule(now: Date) {
  const wibStr = now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" });
  const wib = new Date(wibStr);
  const hour = wib.getHours();
  const minNum = wib.getMinutes();
  const totalMinutes = hour * 60 + minNum;
  const minute = String(minNum).padStart(2, "0");
  const timeText = `${String(hour).padStart(2, "0")}:${minute} WIB`;

  let autoState: Exclude<OfficeActivityMode, "auto"> = "work";
  let label = "Jam Kerja Produktif (5 Divisi Aktif Bekerja)";

  if (totalMinutes >= 7 * 60 && totalMinutes < 7 * 60 + 30) {
    autoState = "pantry";
    label = "Sarapan & Kopi Pagi di Pantry";
  } else if (totalMinutes >= 7 * 60 + 30 && totalMinutes < 8 * 60) {
    autoState = "briefing";
    label = "Morning Briefing Tim (Ruang Komando)";
  } else if (totalMinutes >= 11 * 60 + 45 && totalMinutes < 12 * 60 + 15) {
    autoState = "musholla";
    label = "Waktu Sholat Dzuhur (Musholla Kantor)";
  } else if (totalMinutes >= 12 * 60 + 15 && totalMinutes < 13 * 60) {
    autoState = "pantry";
    label = "Istirahat Makan Siang (Pantry & Kitchenette)";
  } else if (totalMinutes >= 15 * 60 && totalMinutes < 15 * 60 + 25) {
    autoState = "musholla";
    label = "Waktu Sholat Ashar (Musholla Kantor)";
  } else if (totalMinutes >= 15 * 60 + 25 && totalMinutes < 15 * 60 + 45) {
    autoState = "lounge";
    label = "Coffee Break Sore (Sky VIP Lounge)";
  } else if (totalMinutes >= 18 * 60 && totalMinutes < 18 * 60 + 30) {
    autoState = "musholla";
    label = "Waktu Sholat Maghrib (Musholla Kantor)";
  } else if (hour >= 21 || hour < 7) {
    autoState = "fun";
    label = "Jam Hiburan & Rekreasi Malam";
  }

  return { timeText, autoState, label };
}

function drawBadgeCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  borderHex: string,
  isDay: boolean,
  subText?: string
) {
  ctx.clearRect(0, 0, 360, 92);
  ctx.fillStyle = isDay
    ? "rgba(255, 255, 255, 0.94)"
    : "rgba(9, 13, 24, 0.92)";
  ctx.beginPath();
  ctx.roundRect(10, 8, 340, subText ? 76 : 58, 26);
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = borderHex;
  ctx.stroke();

  ctx.fillStyle = isDay ? "#0f172a" : "#f8fafc";
  ctx.font = "bold 24px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 180, subText ? 34 : 38);

  if (subText) {
    ctx.fillStyle = isDay ? "#0369a1" : "#fbbf24";
    ctx.font = "bold 17px sans-serif";
    ctx.fillText(subText, 180, 62);
  }
}

function makeNameBadgeSprite(
  text: string,
  borderHex: string,
  isDay: boolean,
  subText?: string
) {
  const canvas = document.createElement("canvas");
  canvas.width = 360;
  canvas.height = 92;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    drawBadgeCanvas(ctx, text, borderHex, isDay, subText);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.45, subText ? 0.66 : 0.54, 1);
  return { sprite, canvas, texture };
}

function createHerringboneWoodTexture(
  c1: string,
  c2: string,
  c3: string,
  repeatX = 10,
  repeatY = 10
) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, 512, 512);
    const rows = 12;
    const cols = 6;
    const rowH = 512 / rows;
    const colW = 512 / cols;
    const palette = [c1, c2, c3];
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * colW + offset;
        const y = r * rowH;
        ctx.fillStyle = palette[(r * 3 + c + 6) % palette.length];
        ctx.fillRect(x + 1.5, y + 1.5, colW - 3, rowH - 3);
        ctx.strokeStyle = "rgba(55, 30, 12, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 0.5, y + 0.5, colW - 1, rowH - 1);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTileTexture(c1: string, c2: string, repeatX = 10, repeatY = 6) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = c2;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillRect(128, 128, 128, 128);
    ctx.strokeStyle = "rgba(100,116,139,0.2)";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 128, 128);
    ctx.strokeRect(128, 128, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMonitorDashboardTexture(accentHex: string, title: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 280;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#0b1222";
    ctx.fillRect(0, 0, 512, 280);
    ctx.fillStyle = "#17253f";
    ctx.fillRect(14, 14, 484, 34);
    ctx.fillStyle = accentHex;
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(title, 26, 37);

    const bars = [70, 120, 95, 155, 135, 180, 165, 200];
    bars.forEach((h, i) => {
      ctx.fillStyle = i % 2 === 0 ? accentHex : "#38bdf8";
      ctx.fillRect(34 + i * 34, 240 - h, 22, h);
    });

    ctx.fillStyle = "#131e33";
    ctx.fillRect(320, 62, 174, 80);
    ctx.fillRect(320, 156, 174, 84);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("LIVE STATUS: OK", 334, 96);
    ctx.fillStyle = accentHex;
    ctx.fillText("WIB SYNC ACTIVE", 334, 192);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrandSignTexture(label: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#29180d";
    ctx.fillRect(0, 0, 640, 160);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 620, 140);
    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 60px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 320, 82);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCitySkylineTexture(isDay: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    if (isDay) {
      grad.addColorStop(0, "#60a5fa");
      grad.addColorStop(0.55, "#bae6fd");
      grad.addColorStop(1, "#fef3c7");
    } else {
      grad.addColorStop(0, "#020617");
      grad.addColorStop(0.6, "#0f172a");
      grad.addColorStop(1, "#1e1b4b");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 384);

    const towers = [
      { x: 20, w: 90, h: 210 },
      { x: 120, w: 110, h: 260 },
      { x: 245, w: 80, h: 185 },
      { x: 340, w: 130, h: 290 },
      { x: 485, w: 95, h: 225 },
      { x: 595, w: 120, h: 270 },
      { x: 730, w: 85, h: 195 },
      { x: 830, w: 115, h: 250 },
      { x: 955, w: 60, h: 170 },
    ];
    towers.forEach((b) => {
      ctx.fillStyle = isDay ? "#64748b" : "#1e293b";
      ctx.fillRect(b.x, 384 - b.h, b.w, b.h);
      ctx.fillStyle = isDay ? "rgba(255,255,255,0.5)" : "rgba(251,191,36,0.6)";
      for (let wy = 384 - b.h + 16; wy < 365; wy += 22) {
        for (let wx = b.x + 12; wx < b.x + b.w - 16; wx += 20) {
          ctx.fillRect(wx, wy, 10, 12);
        }
      }
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function WebGL3DOfficePage() {
  const [isOfficePremium, setIsOfficePremium] = useState(false);
  const [officeCooldownSec, setOfficeCooldownSec] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    async function initOfficeAccess() {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!user) {
        window.location.replace("/login");
        return;
      }

      const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();
      if (adminEmail && (user.email ?? "").toLowerCase() === adminEmail) {
        setIsOfficePremium(true);
        return;
      }

      const { data: access } = await supabase
        .from("user_access")
        .select("is_approved, expires_at, access_type, plan_name, last_free_office_at")
        .eq("user_id", user.id)
        .maybeSingle();

      const accType = String(access?.access_type ?? "").trim().toLowerCase();
      const accPlan = String(access?.plan_name ?? "").trim().toLowerCase();
      const isVipTier =
        accType === "vip" ||
        accType === "family_vip" ||
        accType === "paid" ||
        accPlan.includes("vip");
      const validPaid =
        access?.is_approved &&
        isVipTier &&
        (!access.expires_at || new Date(access.expires_at).getTime() > Date.now());

      if (validPaid) {
        setIsOfficePremium(true);
        return;
      }

      if (access?.last_free_office_at) {
        const elapsed = Math.floor(
          (Date.now() - new Date(access.last_free_office_at).getTime()) / 1000
        );
        const rem = 30 * 60 - elapsed;
        if (rem > 0) {
          setOfficeCooldownSec(rem);
          timer = setInterval(() => {
            setOfficeCooldownSec((prev) => (prev > 1 ? prev - 1 : 0));
          }, 1000);
        }
      }
    }
    initOfficeAccess();
    return () => {
      if (timer) clearInterval(timer);
    };
  }, []);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const desiredCamPosRef = useRef<THREE.Vector3 | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);
  const cinematicTourRef = useRef<boolean>(false);

  const [now, setNow] = useState<Date | null>(null);
  const [mode, setMode] = useState<OfficeActivityMode>("auto");
  const [sceneLight, setSceneLight] = useState<SceneLighting>("daylight");
  const [isCinematicTour, setIsCinematicTour] = useState(false);
  const [activeZoneLabel, setActiveZoneLabel] = useState<string>(
    "🏢 Seluruh Gedung KAU Tower (9 Zona Lengkap)"
  );

  const [hoveredStaffId, setHoveredStaffId] = useState<StaffId | null>(null);
  const [pinnedStaffId, setPinnedStaffId] = useState<StaffId | null>(null);
  const [bubbleScreenPos, setBubbleScreenPos] = useState<{
    x: number;
    y: number;
    visible: boolean;
  }>({ x: 0, y: 0, visible: false });
  const [bubbleCustomReply, setBubbleCustomReply] = useState<
    Partial<Record<StaffId, string>>
  >({});
  const [bubbleInput, setBubbleInput] = useState("");
  const [bubbleLoading, setBubbleLoading] = useState(false);

  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [missionTrack, setMissionTrack] = useState<MissionTrack>("all");
  const [commandInput, setCommandInput] = useState("");
  const [loadingByTrack, setLoadingByTrack] = useState<
    Record<MissionTrack, boolean>
  >({
    all: false,
    fbpro: false,
    affiliate: false,
  });
  const [briefingsByTrack, setBriefingsByTrack] = useState<
    Record<MissionTrack, BriefingEntry[]>
  >({
    all: [],
    fbpro: [],
    affiliate: [],
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showJuknisModal, setShowJuknisModal] = useState(false);
  const [juknisTab, setJuknisTab] = useState<"roles" | "timeline" | "sop">("roles");

  const activeBriefings = briefingsByTrack[missionTrack];

  useEffect(() => {
    let cancelled = false;
    async function hydrateHistory() {
      const rows = await loadOfficeBriefings(missionTrack);
      if (cancelled || rows.length === 0) return;
      const mapped: BriefingEntry[] = rows.map((r, idx) => ({
        id: r.id || `db-${missionTrack}-${idx}`,
        command: r.command,
        trackLabel:
          missionTrack === "fbpro"
            ? "FB Pro Murni"
            : missionTrack === "affiliate"
            ? "Jual Produk"
            : "Semua Jalur",
        time: r.created_at
          ? new Date(r.created_at).toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
            }) + " WIB"
          : "Tersimpan",
        responses: Array.isArray(r.responses)
          ? (r.responses as BriefingEntry["responses"])
          : [],
      }));
      setBriefingsByTrack((prev) =>
        prev[missionTrack].length > 0
          ? prev
          : { ...prev, [missionTrack]: mapped }
      );
    }
    void hydrateHistory();
    return () => {
      cancelled = true;
    };
  }, [missionTrack]);
  const isTrackLoading = loadingByTrack[missionTrack];

  const isDay = sceneLight === "daylight";
  const schedule = useMemo(
    () =>
      now
        ? getWibSchedule(now)
        : {
            timeText: "Aktif WIB",
            autoState: "work" as const,
            label: "5 Divisi Aktif Bekerja",
          },
    [now]
  );

  const activeState: Exclude<OfficeActivityMode, "auto"> =
    mode === "auto" ? schedule.autoState : mode;

  const activeBubbleStaffId = pinnedStaffId || hoveredStaffId;
  const activeBubbleStaff = useMemo(
    () => STAFF_3D.find((s) => s.id === activeBubbleStaffId) || null,
    [activeBubbleStaffId]
  );

  const activeStateRef = useRef<Exclude<OfficeActivityMode, "auto">>(activeState);
  const activeBubbleIdRef = useRef<StaffId | null>(activeBubbleStaffId);

  useEffect(() => {
    activeStateRef.current = activeState;
  }, [activeState]);

  useEffect(() => {
    activeBubbleIdRef.current = activeBubbleStaffId;
  }, [activeBubbleStaffId]);

  useEffect(() => {
    cinematicTourRef.current = isCinematicTour;
  }, [isCinematicTour]);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    supabase
      .from("products")
      .select("id, name, marketplace, click_count")
      .order("click_count", { ascending: false })
      .then(({ data }) => {
        if (data) setProducts(data as ProductSummary[]);
      });
  }, []);

  const totalClicks = useMemo(
    () => products.reduce((sum, p) => sum + (Number(p.click_count) || 0), 0),
    [products]
  );

  function getStaffStatusBadge(st: Staff3D, idx: number) {
    if (activeState === "briefing") return "🤝 Morning Briefing";
    if (activeState === "musholla") return "🕌 Sholat di Musholla";
    if (activeState === "pantry") return "🍽️ Makan & Kopi (Pantry)";
    if (activeState === "ishoma") {
      return idx % 2 === 0 ? "🕌 Sholat di Musholla" : "🍽️ Makan Siang (Pantry)";
    }
    if (activeState === "lounge") return "☕ Rehat di Sky Lounge";
    if (activeState === "fun") return "🎱 Hiburan & Biliar";
    return `💼 Kerja (${st.division})`;
  }

  function enterZoneDirectly(zoneId: ZoneId) {
    setIsCinematicTour(false);
    if (zoneId === "pantry") {
      setMode("pantry");
      setActiveZoneLabel("🍽️ Pantry, Kitchenette & Ruang Makan Siang");
      desiredTargetRef.current = new THREE.Vector3(-7.2, 1.0, 12.6);
      desiredCamPosRef.current = new THREE.Vector3(-7.2, 7.6, 20.0);
      return;
    }
    if (zoneId === "musholla") {
      setMode("musholla");
      setActiveZoneLabel("🕌 Musholla & Ruang Ibadah Hening");
      desiredTargetRef.current = new THREE.Vector3(6.2, 1.0, 12.6);
      desiredCamPosRef.current = new THREE.Vector3(6.2, 7.6, 20.0);
      return;
    }
    if (zoneId === "lounge") {
      setMode("lounge");
      setActiveZoneLabel("☕ Sky VIP Lounge & Espresso Bar");
      desiredTargetRef.current = new THREE.Vector3(-2.8, 1.0, 6.2);
      desiredCamPosRef.current = new THREE.Vector3(-2.8, 7.0, 13.0);
      return;
    }
    if (zoneId === "fun") {
      setMode("fun");
      setActiveZoneLabel("🎱 Arena Hiburan, Biliar & Mini Cinema");
      desiredTargetRef.current = new THREE.Vector3(3.2, 1.0, 6.2);
      desiredCamPosRef.current = new THREE.Vector3(3.2, 7.0, 13.0);
      return;
    }

    const staff = STAFF_3D.find((s) => s.id === zoneId);
    if (!staff) return;
    setMode("work");
    setPinnedStaffId(staff.id);
    setActiveZoneLabel(`${staff.accessory} ${staff.roomTitle} (${staff.name})`);
    desiredTargetRef.current = new THREE.Vector3(...staff.camFocus);
    desiredCamPosRef.current = new THREE.Vector3(...staff.camPos);
  }

  function resetWholeBuilding() {
    setIsCinematicTour(false);
    setActiveZoneLabel("🏢 Seluruh Gedung KAU Tower (9 Zona Lengkap)");
    desiredTargetRef.current = new THREE.Vector3(0, 0.8, 2.8);
    desiredCamPosRef.current = new THREE.Vector3(0, 21.5, 25.5);
  }

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 700;
    const height = container.clientHeight || 620;

    const scene = new THREE.Scene();
    const bgHex = isDay ? 0xcbd5e1 : 0x050814;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, isDay ? 0.004 : 0.01);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 160);
    camera.position.set(0, 21.5, 25.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDay ? 1.08 : 1.02;
    container.replaceChildren(renderer.domElement);

    // PMREM Studio Environment untuk kilau PBR kaca & logam realistis
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = isDay ? 0.55 : 0.3;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.12;
    controls.minDistance = 5.0;
    controls.maxDistance = 42;
    controls.target.set(0, 0.8, 2.8);
    controlsRef.current = controls;

    const hemiLight = new THREE.HemisphereLight(
      isDay ? 0xfffbeb : 0xcbd5e1,
      isDay ? 0xd6c7b2 : 0x0f172a,
      isDay ? 1.15 : 0.85
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(
      isDay ? 0xfff7ed : 0x93c5fd,
      isDay ? 2.2 : 1.15
    );
    sunLight.position.set(16, 28, 18);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const warmBulbPositions: [number, number, number, number][] = [
      [-8.5, 3.6, -5.2, 0xffedd5],
      [0, 3.6, -5.2, 0xe0f2fe],
      [8.5, 3.6, -5.2, 0xfce7f3],
      [-9.5, 3.6, 5.4, 0xd1fae5],
      [-3.0, 3.6, 5.4, 0xfed7aa],
      [3.2, 3.6, 5.4, 0xf5d0fe],
      [9.5, 3.6, 5.4, 0xddd6fe],
      [-7.2, 3.6, 12.6, 0xfef3c7],
      [6.2, 3.6, 12.6, 0xa7f3d0],
    ];
    warmBulbPositions.forEach(([lx, ly, lz, lcol]) => {
      const pLight = new THREE.PointLight(lcol, isDay ? 0.75 : 1.65, 11);
      pLight.position.set(lx, ly, lz);
      scene.add(pLight);

      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.7, 6),
        new THREE.MeshStandardMaterial({ color: 0x1e293b })
      );
      cord.position.set(lx, ly + 0.45, lz);
      scene.add(cord);

      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.3, 0.22, 16, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          side: THREE.DoubleSide,
          metalness: 0.75,
          roughness: 0.25,
        })
      );
      shade.position.set(lx, ly + 0.1, lz);
      scene.add(shade);
    });

    const oakWoodTex = createHerringboneWoodTexture(
      isDay ? "#cca074" : "#5c3d24",
      isDay ? "#ba8a5c" : "#4a301b",
      isDay ? "#d6ae84" : "#694629",
      12,
      12
    );
    const warmLoungeWoodTex = createHerringboneWoodTexture(
      isDay ? "#a8784c" : "#4a2e18",
      isDay ? "#96663c" : "#3a2210",
      isDay ? "#b88658" : "#59381f",
      8,
      8
    );
    const ceramicTileTex = createTileTexture(
      isDay ? "#f1f5f9" : "#1e293b",
      isDay ? "#e2e8f0" : "#0f172a",
      8,
      4
    );
    const prayerCarpetTex = createTileTexture(
      isDay ? "#047857" : "#064e3b",
      isDay ? "#059669" : "#065f46",
      10,
      4
    );
    const skylineTex = createCitySkylineTexture(isDay);
    const brandTex = createBrandSignTexture("KAU TOWER");

    const roomFloorMeshes: THREE.Object3D[] = [];

    function createBox(
      w: number,
      h: number,
      d: number,
      color: number,
      x: number,
      y: number,
      z: number,
      opts?: {
        emissive?: number;
        opacity?: number;
        metalness?: number;
        roughness?: number;
        zoneId?: ZoneId;
        map?: THREE.Texture;
      }
    ) {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshStandardMaterial({
        color: opts?.map ? 0xffffff : color,
        map: opts?.map ?? null,
        emissive: opts?.emissive ?? 0x000000,
        emissiveIntensity: opts?.emissive ? (isDay ? 0.22 : 0.42) : 0,
        transparent: (opts?.opacity ?? 1) < 1,
        opacity: opts?.opacity ?? 1,
        metalness: opts?.metalness ?? 0.16,
        roughness: opts?.roughness ?? 0.55,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (opts?.zoneId) {
        mesh.userData = { zoneId: opts.zoneId };
        roomFloorMeshes.push(mesh);
      }
      scene.add(mesh);
      return mesh;
    }

    function buildWorkstation(
      x: number,
      z: number,
      rotY: number,
      accentHex: string,
      screenTitle: string,
      zoneId: ZoneId
    ) {
      const ws = new THREE.Group();
      ws.position.set(x, 0, z);
      ws.rotation.y = rotY;

      const top = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.09, 1.22),
        new THREE.MeshStandardMaterial({
          color: 0x8b5a2b,
          roughness: 0.35,
          metalness: 0.08,
        })
      );
      top.position.y = 0.82;
      top.castShadow = true;
      top.receiveShadow = true;
      top.userData = { zoneId };
      roomFloorMeshes.push(top);
      ws.add(top);

      const legMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.78,
        roughness: 0.25,
      });
      [
        [-1.15, -0.48],
        [1.15, -0.48],
        [-1.15, 0.48],
        [1.15, 0.48],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, 0.8, 0.07),
          legMat
        );
        leg.position.set(lx, 0.4, lz);
        ws.add(leg);
      });

      const scrTex = createMonitorDashboardTexture(accentHex, screenTitle);
      const scrMat = new THREE.MeshBasicMaterial({ map: scrTex });
      const bezelMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.28,
        metalness: 0.4,
      });

      [-0.56, 0.56].forEach((mx, mIdx) => {
        const stand = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.28, 0.11),
          legMat
        );
        stand.position.set(mx, 0.98, -0.32);
        ws.add(stand);

        const monitor = new THREE.Mesh(
          new THREE.BoxGeometry(1.04, 0.62, 0.05),
          [bezelMat, bezelMat, bezelMat, bezelMat, scrMat, bezelMat]
        );
        monitor.position.set(mx, 1.32, -0.28);
        monitor.rotation.y = mIdx === 0 ? 0.15 : -0.15;
        ws.add(monitor);
      });

      const kb = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.025, 0.22),
        bezelMat
      );
      kb.position.set(0, 0.88, 0.15);
      ws.add(kb);

      // Lampu Meja Arsitek & Mug Keramik di Meja Kerja
      const lampBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 0.04, 12),
        legMat
      );
      lampBase.position.set(1.02, 0.89, -0.25);
      ws.add(lampBase);

      const lampArm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8),
        legMat
      );
      lampArm.position.set(1.02, 1.1, -0.2);
      lampArm.rotation.x = 0.25;
      ws.add(lampArm);

      const deskMug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.05, 0.13, 12),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 })
      );
      deskMug.position.set(-0.92, 0.93, 0.22);
      ws.add(deskMug);

      // Kursi Kerja Eksekutif Putar dengan Roda Bintang
      const chairMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.55,
      });
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.66, 0.09, 0.62),
        chairMat
      );
      seat.position.set(0, 0.52, 0.78);
      ws.add(seat);

      const back = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.78, 0.09),
        chairMat
      );
      back.position.set(0, 0.92, 1.06);
      ws.add(back);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.45, 8),
        legMat
      );
      pole.position.set(0, 0.28, 0.78);
      ws.add(pole);

      const starBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.34, 0.05, 5),
        legMat
      );
      starBase.position.set(0, 0.14, 0.78);
      ws.add(starBase);

      scene.add(ws);
    }

    function buildIndoorPlant(px: number, pz: number) {
      const plant = new THREE.Group();
      plant.position.set(px, 0.12, pz);

      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.28, 0.54, 18),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28 })
      );
      pot.position.y = 0.27;
      pot.castShadow = true;
      plant.add(pot);

      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16),
        new THREE.MeshStandardMaterial({ color: 0x3f2e21 })
      );
      soil.position.y = 0.52;
      plant.add(soil);

      const leafMat = new THREE.MeshStandardMaterial({
        color: 0x166534,
        roughness: 0.48,
      });
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.27, 10, 8),
          leafMat
        );
        leaf.scale.set(1.25, 0.32, 0.72);
        leaf.position.set(
          Math.cos(angle) * 0.26,
          0.74 + (i % 3) * 0.16,
          Math.sin(angle) * 0.26
        );
        leaf.rotation.y = -angle;
        leaf.rotation.z = 0.45;
        leaf.castShadow = true;
        plant.add(leaf);
      }

      scene.add(plant);
    }

    // Fondasi & Lantai Parket Herringbone
    createBox(26.8, 0.75, 25.2, isDay ? 0x94a3b8 : 0x090d16, 0, -0.38, 3.0, {
      metalness: 0.35,
    });
    createBox(26.0, 0.12, 24.4, 0xffffff, 0, 0.06, 3.0, {
      map: oakWoodTex,
      roughness: 0.36,
      metalness: 0.06,
    });

    createBox(26.2, 0.2, 0.2, 0x334155, 0, 0.14, -9.15);
    createBox(26.2, 0.2, 0.2, 0x334155, 0, 0.14, 15.15);
    createBox(0.2, 0.2, 24.4, 0x334155, -12.95, 0.14, 3.0);
    createBox(0.2, 0.2, 24.4, 0x334155, 12.95, 0.14, 3.0);

    const wallColor = isDay ? 0xf8fafc : 0x1e293b;
    createBox(26.2, 3.8, 0.35, wallColor, 0, 1.9, -9.1);
    createBox(0.35, 3.8, 24.4, wallColor, -12.9, 1.9, 3.0);
    createBox(0.35, 3.8, 24.4, wallColor, 12.9, 1.9, 3.0);

    [-8.5, 0, 8.5].forEach((wx) => {
      createBox(7.2, 2.35, 0.08, 0xffffff, wx, 2.05, -8.88, {
        map: skylineTex,
        emissive: isDay ? 0x38bdf8 : 0x1e3a8a,
      });
      createBox(7.3, 0.1, 0.14, 0x1e293b, wx, 3.22, -8.86);
      createBox(7.3, 0.1, 0.14, 0x1e293b, wx, 0.88, -8.86);
      createBox(0.08, 2.35, 0.14, 0x1e293b, wx - 2.4, 2.05, -8.86);
      createBox(0.08, 2.35, 0.14, 0x1e293b, wx + 2.4, 2.05, -8.86);
    });

    [-4.5, 5.2].forEach((wz) => {
      createBox(0.08, 2.2, 6.2, 0xffffff, -12.68, 2.0, wz, {
        map: skylineTex,
        emissive: isDay ? 0x38bdf8 : 0x1e3a8a,
      });
      createBox(0.08, 2.2, 6.2, 0xffffff, 12.68, 2.0, wz, {
        map: skylineTex,
        emissive: isDay ? 0x38bdf8 : 0x1e3a8a,
      });
    });

    // Kaca Partisi Aluminium Reflektif
    const glassTint = isDay ? 0xe0f2fe : 0x475569;
    [
      [-4.3, -5.0, 0.12, 2.7, 7.6],
      [4.3, -5.0, 0.12, 2.7, 7.6],
      [-6.2, 5.4, 0.12, 2.5, 8.8],
      [0.2, 5.4, 0.12, 2.3, 8.8],
      [6.2, 5.4, 0.12, 2.5, 8.8],
    ].forEach(([gx, gz, gw, gh, gd]) => {
      createBox(gw, gh, gd, glassTint, gx, gh / 2, gz, {
        opacity: 0.28,
        metalness: 0.65,
        roughness: 0.08,
      });
      createBox(gw + 0.06, 0.08, gd, 0x1e293b, gx, gh, gz);
      createBox(gw + 0.06, 0.08, gd, 0x1e293b, gx, 0.14, gz);
    });

    const midWall = isDay ? 0xf1f5f9 : 0x263248;
    createBox(9.5, 2.4, 0.22, midWall, -8.1, 1.2, 0.4);
    createBox(9.5, 2.4, 0.22, midWall, 8.1, 1.2, 0.4);
    createBox(9.6, 2.1, 0.22, midWall, -7.8, 1.05, 10.1);
    createBox(9.6, 2.1, 0.22, midWall, 7.8, 1.05, 10.1);
    createBox(0.22, 2.6, 4.8, 0x059669, 0.4, 1.3, 12.6, { opacity: 0.45 });

    [
      [-11.8, -0.5],
      [11.8, -0.5],
      [-5.6, 1.2],
      [5.6, 1.2],
      [-12.0, 10.7],
      [12.0, 10.7],
    ].forEach(([px, pz]) => buildIndoorPlant(px, pz));

    // ZONA 1: EXECUTIVE COMMAND (KAU)
    createBox(7.8, 0.08, 7.2, 0xffffff, -8.5, 0.13, -5.1, {
      map: warmLoungeWoodTex,
      zoneId: "kau",
    });
    createBox(4.4, 2.4, 0.14, 0x451a03, -8.5, 1.5, -8.78, { zoneId: "kau" });
    createBox(3.4, 0.85, 0.16, 0xffffff, -8.5, 2.1, -8.7, {
      map: brandTex,
      emissive: 0xd97706,
      zoneId: "kau",
    });
    buildWorkstation(-8.5, -6.5, 0, "#fbbf24", "KAU COMMAND HQ", "kau");

    // ZONA 2: CORE SERVER (KAMI)
    createBox(7.8, 0.08, 7.2, 0xffffff, 0, 0.13, -5.1, {
      map: oakWoodTex,
      zoneId: "kami",
    });
    createBox(1.1, 2.7, 1.1, 0x0f172a, -2.7, 1.4, -7.6, { zoneId: "kami" });
    createBox(1.1, 2.7, 1.1, 0x0f172a, 2.7, 1.4, -7.6, { zoneId: "kami" });
    const serverLed1 = createBox(0.8, 0.14, 0.08, 0x22d3ee, -2.7, 2.1, -7.02, {
      emissive: 0x06b6d4,
    });
    const serverLed2 = createBox(0.8, 0.14, 0.08, 0x34d399, 2.7, 2.1, -7.02, {
      emissive: 0x10b981,
    });
    buildWorkstation(0, -6.5, 0, "#22d3ee", "KAU-CORE API & DB", "kami");

    // ZONA 3: STUDIO ANIMASI (DIA)
    createBox(7.8, 0.08, 7.2, 0xffffff, 8.5, 0.13, -5.1, {
      map: oakWoodTex,
      zoneId: "dia",
    });
    buildWorkstation(8.5, -6.5, 0, "#f472b6", "STUDIO RENDER 9:16", "dia");
    createBox(2.8, 2.1, 0.12, 0x16a34a, 10.6, 1.15, -7.6, {
      emissive: 0x15803d,
      zoneId: "dia",
    });
    createBox(0.1, 2.0, 0.1, 0x334155, 10.6, 1.05, -5.2);
    const ringGeo = new THREE.TorusGeometry(0.42, 0.07, 12, 24);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfdf2f8,
      emissiveIntensity: 0.95,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(10.6, 2.15, -5.2);
    scene.add(ringMesh);

    // ZONA 4: ADS WAR-ROOM (KAMU)
    createBox(5.8, 0.08, 8.2, 0xffffff, -9.5, 0.13, 5.5, {
      map: oakWoodTex,
      zoneId: "kamu",
    });
    buildWorkstation(-9.5, 3.6, 0, "#34d399", "FB PRO & ADS TRAFFIC", "kamu");

    // ZONA 5: SKY VIP LOUNGE
    createBox(5.6, 0.08, 8.2, 0xffffff, -3.0, 0.13, 5.5, {
      map: warmLoungeWoodTex,
      zoneId: "lounge",
    });
    createBox(4.2, 0.04, 4.4, isDay ? 0xe7e5e4 : 0x57534e, -3.0, 0.18, 4.4, {
      zoneId: "lounge",
    });
    createBox(3.6, 0.55, 1.05, 0x78350f, -3.0, 0.42, 2.8, { zoneId: "lounge" });
    createBox(3.6, 0.65, 0.3, 0x5c2d16, -3.0, 0.95, 2.42, { zoneId: "lounge" });
    createBox(1.05, 0.55, 2.6, 0x78350f, -4.4, 0.42, 4.4, { zoneId: "lounge" });
    createBox(1.7, 0.42, 1.0, 0xd97706, -2.6, 0.36, 4.5, { zoneId: "lounge" });
    createBox(0.65, 0.6, 0.55, 0xe2e8f0, -2.6, 0.85, 4.5, {
      metalness: 0.85,
      zoneId: "lounge",
    });

    // ZONA 6: ARENA HIBURAN & BILIAR
    createBox(5.4, 0.08, 8.2, 0xffffff, 3.2, 0.13, 5.5, {
      map: warmLoungeWoodTex,
      zoneId: "fun",
    });
    createBox(3.0, 0.75, 1.8, 0x78350f, 3.2, 0.45, 3.3, { zoneId: "fun" });
    createBox(2.6, 0.1, 1.4, 0x15803d, 3.2, 0.85, 3.3, {
      emissive: 0x166534,
      zoneId: "fun",
    });
    const ballWhite = createBox(0.14, 0.14, 0.14, 0xffffff, 2.6, 0.95, 3.3);
    const ballRed = createBox(0.14, 0.14, 0.14, 0xef4444, 3.5, 0.95, 3.2);
    const ballYellow = createBox(0.14, 0.14, 0.14, 0xfacc15, 3.65, 0.95, 3.4);
    createBox(3.2, 1.6, 0.12, 0x1e1b4b, 3.2, 1.8, 1.1, {
      emissive: 0x7e22ce,
      zoneId: "fun",
    });

    // ZONA 7: DATA OBSERVATORY (SAYA)
    createBox(5.8, 0.08, 8.2, 0xffffff, 9.5, 0.13, 5.5, {
      map: oakWoodTex,
      zoneId: "saya",
    });
    buildWorkstation(9.5, 3.8, 0, "#a78bfa", "CONVERSION ANALYTICS", "saya");
    const holoGeo = new THREE.OctahedronGeometry(0.55, 0);
    const holoMat = new THREE.MeshStandardMaterial({
      color: 0xc4b5fd,
      emissive: 0x8b5cf6,
      emissiveIntensity: 0.9,
      wireframe: true,
    });
    const holoMesh = new THREE.Mesh(holoGeo, holoMat);
    holoMesh.position.set(9.5, 2.25, 3.5);
    scene.add(holoMesh);

    // ZONA 8: PANTRY & RUANG MAKAN SIANG
    createBox(12.2, 0.08, 4.4, 0xffffff, -6.3, 0.13, 12.6, {
      map: ceramicTileTex,
      zoneId: "pantry",
    });
    createBox(5.2, 0.9, 1.1, isDay ? 0xf8fafc : 0x334155, -8.8, 0.5, 11.1, {
      zoneId: "pantry",
    });
    createBox(5.4, 0.12, 1.25, 0xb45309, -8.8, 0.98, 11.1, {
      zoneId: "pantry",
    });
    createBox(1.1, 2.3, 1.0, 0xe2e8f0, -11.9, 1.2, 11.2, {
      metalness: 0.65,
      zoneId: "pantry",
    });
    createBox(0.6, 1.1, 0.6, 0xffffff, -5.6, 0.6, 11.1, { zoneId: "pantry" });
    createBox(0.45, 0.65, 0.45, 0x38bdf8, -5.6, 1.45, 11.1, {
      opacity: 0.78,
      zoneId: "pantry",
    });
    createBox(4.4, 0.75, 1.4, 0x78350f, -7.2, 0.42, 13.3, {
      zoneId: "pantry",
    });
    [-8.4, -7.4, -6.2].forEach((px) => {
      createBox(0.42, 0.05, 0.42, 0xffffff, px, 0.82, 13.0);
      createBox(0.24, 0.06, 0.24, 0xf97316, px, 0.86, 13.0);
    });

    // ZONA 9: MUSHOLLA & RUANG IBADAH HENING
    createBox(11.6, 0.08, 4.4, isDay ? 0xf0fdf4 : 0x052e16, 6.4, 0.13, 12.6, {
      zoneId: "musholla",
    });
    createBox(8.6, 0.06, 3.2, 0xffffff, 6.2, 0.19, 12.7, {
      map: prayerCarpetTex,
      zoneId: "musholla",
    });
    createBox(2.2, 2.2, 0.2, 0x059669, 11.9, 1.4, 12.6, {
      emissive: 0x047857,
      zoneId: "musholla",
    });
    createBox(0.9, 1.6, 1.2, 0x78350f, 1.4, 0.85, 11.2, {
      zoneId: "musholla",
    });

    // Papan Nama 9 Ruangan
    const roomSigns: {
      text: string;
      pos: [number, number, number];
      color: string;
    }[] = [
      { text: "👔 Ruang Kau", pos: [-8.5, 0.35, -2.0], color: "#f59e0b" },
      { text: "💻 Ruang Kami", pos: [0, 0.35, -2.0], color: "#06b6d4" },
      { text: "🎨 Studio Dia", pos: [8.5, 0.35, -2.0], color: "#ec4899" },
      { text: "🚀 Ruang Kamu", pos: [-9.5, 0.35, 9.0], color: "#10b981" },
      { text: "☕ VIP Lounge", pos: [-3.0, 0.35, 9.0], color: "#f97316" },
      { text: "🎱 Hiburan", pos: [3.2, 0.35, 9.0], color: "#d946ef" },
      { text: "📊 Ruang Saya", pos: [9.5, 0.35, 9.0], color: "#8b5cf6" },
      { text: "🍽️ Pantry & Makan", pos: [-7.2, 0.35, 14.7], color: "#eab308" },
      { text: "🕌 Musholla", pos: [6.4, 0.35, 14.7], color: "#10b981" },
    ];
    roomSigns.forEach((rs) => {
      const sign = makeNameBadgeSprite(rs.text, rs.color, isDay);
      sign.sprite.scale.set(2.05, 0.5, 1);
      sign.sprite.position.set(...rs.pos);
      scene.add(sign.sprite);
    });

    // === KARAKTER MANUSIA ANATOMIS + LOADER GLTF (.glb) OTOMATIS ===
    const characterGroups: Record<
      StaffId,
      {
        group: THREE.Group;
        torso: THREE.Group;
        headGroup: THREE.Group;
        leftLeg: THREE.Mesh;
        rightLeg: THREE.Mesh;
        leftArm: THREE.Group;
        rightArm: THREE.Group;
        coffeeCup: THREE.Mesh;
        clipboard: THREE.Mesh;
        cueStick: THREE.Mesh;
        ring: THREE.Mesh;
        badgeCanvas: HTMLCanvasElement;
        badgeTexture: THREE.CanvasTexture;
        lastEmote: string;
        targetPos: THREE.Vector3;
        customMixer?: THREE.AnimationMixer;
      }
    > = {} as Record<
      StaffId,
      {
        group: THREE.Group;
        torso: THREE.Group;
        headGroup: THREE.Group;
        leftLeg: THREE.Mesh;
        rightLeg: THREE.Mesh;
        leftArm: THREE.Group;
        rightArm: THREE.Group;
        coffeeCup: THREE.Mesh;
        clipboard: THREE.Mesh;
        cueStick: THREE.Mesh;
        ring: THREE.Mesh;
        badgeCanvas: HTMLCanvasElement;
        badgeTexture: THREE.CanvasTexture;
        lastEmote: string;
        targetPos: THREE.Vector3;
        customMixer?: THREE.AnimationMixer;
      }
    >;

    const staffHitMeshes: THREE.Object3D[] = [];
    const gltfLoader = new GLTFLoader();

    STAFF_3D.forEach((st) => {
      const group = new THREE.Group();
      group.userData = { staffId: st.id };

      // Hitbox tak kasat mata agar klik/hover selalu akurat bahkan jika memakai model .glb
      const hitBox = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.35, 1.35, 4, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.y = 1.05;
      hitBox.userData = { staffId: st.id };
      group.add(hitBox);
      staffHitMeshes.push(hitBox);

      const proceduralRig = new THREE.Group();
      group.add(proceduralRig);

      const pantsMat = new THREE.MeshStandardMaterial({
        color: st.pantsColor,
        roughness: 0.62,
      });
      const shoeMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.28,
        metalness: 0.2,
      });
      const suitMat = new THREE.MeshStandardMaterial({
        color: st.suitColor,
        roughness: 0.46,
      });
      const shirtMat = new THREE.MeshStandardMaterial({
        color: st.shirtColor,
        roughness: 0.42,
      });
      const skinMat = new THREE.MeshStandardMaterial({
        color: st.skinColor,
        roughness: 0.48,
      });

      const legGeo = new THREE.CapsuleGeometry(0.105, 0.52, 8, 12);
      const leftLeg = new THREE.Mesh(legGeo, pantsMat);
      leftLeg.position.set(-0.145, 0.44, 0);
      leftLeg.castShadow = true;
      proceduralRig.add(leftLeg);

      const rightLeg = new THREE.Mesh(legGeo, pantsMat);
      rightLeg.position.set(0.145, 0.44, 0);
      rightLeg.castShadow = true;
      proceduralRig.add(rightLeg);

      const shoeGeo = new THREE.BoxGeometry(0.16, 0.09, 0.29);
      const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
      leftShoe.position.set(0, -0.3, 0.05);
      leftLeg.add(leftShoe);

      const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
      rightShoe.position.set(0, -0.3, 0.05);
      rightLeg.add(rightShoe);

      // Pinggul & Sabuk Kulit
      const pelvis = new THREE.Mesh(
        new THREE.CylinderGeometry(0.23, 0.21, 0.16, 16),
        pantsMat
      );
      pelvis.position.y = 0.78;
      proceduralRig.add(pelvis);

      const torso = new THREE.Group();
      torso.position.y = 1.12;
      proceduralRig.add(torso);

      // Badan atas anatomis (Capsule silinder halus + kerah + dasi/ID card)
      const jacket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.22, 0.62, 16),
        suitMat
      );
      jacket.scale.set(1.08, 1, 0.68);
      jacket.castShadow = true;
      torso.add(jacket);

      const shirtV = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.54, 0.31),
        shirtMat
      );
      shirtV.position.y = 0.02;
      torso.add(shirtV);

      const tieMat = new THREE.MeshStandardMaterial({
        color: st.badgeHex,
        roughness: 0.35,
      });
      const tie = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.38, 0.325),
        tieMat
      );
      tie.position.y = 0.04;
      torso.add(tie);

      function buildArm(sideX: number) {
        const armPivot = new THREE.Group();
        armPivot.position.set(sideX, 0.25, 0);

        const shoulder = new THREE.Mesh(
          new THREE.SphereGeometry(0.105, 12, 12),
          suitMat
        );
        armPivot.add(shoulder);

        const sleeve = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.082, 0.44, 8, 12),
          suitMat
        );
        sleeve.position.y = -0.24;
        sleeve.castShadow = true;
        armPivot.add(sleeve);

        const cuff = new THREE.Mesh(
          new THREE.CylinderGeometry(0.072, 0.072, 0.05, 12),
          shirtMat
        );
        cuff.position.y = -0.47;
        armPivot.add(cuff);

        const hand = new THREE.Mesh(
          new THREE.SphereGeometry(0.078, 12, 12),
          skinMat
        );
        hand.scale.set(0.9, 1.15, 0.75);
        hand.position.y = -0.53;
        armPivot.add(hand);
        return armPivot;
      }

      const leftArm = buildArm(-0.33);
      const rightArm = buildArm(0.33);
      torso.add(leftArm);
      torso.add(rightArm);

      const coffeeCup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.05, 0.13, 12),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 })
      );
      coffeeCup.position.set(0, -0.55, 0.08);
      coffeeCup.visible = false;
      rightArm.add(coffeeCup);

      const clipboard = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.025, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 })
      );
      clipboard.position.set(0, -0.53, 0.12);
      clipboard.visible = false;
      leftArm.add(clipboard);

      const cueStick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.024, 1.55, 8),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35 })
      );
      cueStick.rotation.x = Math.PI / 2;
      cueStick.position.set(0, -0.5, 0.45);
      cueStick.visible = false;
      rightArm.add(cueStick);

      // Kepala & Fitur Wajah Realistis (Mata, Alis, Hidung)
      const headGroup = new THREE.Group();
      headGroup.position.y = 0.38;
      torso.add(headGroup);

      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.098, 0.14, 12),
        skinMat
      );
      headGroup.add(neck);

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.235, 24, 24),
        skinMat
      );
      head.scale.set(0.92, 1.05, 0.96);
      head.position.y = 0.24;
      head.castShadow = true;
      headGroup.add(head);

      const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
      [-0.075, 0.075].forEach((ex) => {
        const eye = new THREE.Mesh(
          new THREE.SphereGeometry(0.024, 8, 8),
          eyeMat
        );
        eye.position.set(ex, 0.26, 0.205);
        headGroup.add(eye);
      });

      const nose = new THREE.Mesh(
        new THREE.ConeGeometry(0.025, 0.065, 8),
        skinMat
      );
      nose.rotation.x = Math.PI / 2.2;
      nose.position.set(0, 0.23, 0.235);
      headGroup.add(nose);

      const hairMat = new THREE.MeshStandardMaterial({
        color: st.hairColor,
        roughness: 0.72,
      });
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(
          0.248,
          20,
          16,
          0,
          Math.PI * 2,
          0,
          Math.PI * 0.58
        ),
        hairMat
      );
      hair.scale.set(0.94, 1.04, 0.98);
      hair.position.y = 0.26;
      hair.rotation.x = -0.18;
      headGroup.add(hair);

      if (st.isFemale) {
        const backHair = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.21, 0.32, 14),
          hairMat
        );
        backHair.position.set(0, 0.14, -0.12);
        headGroup.add(backHair);
      }

      const ringGeo = new THREE.RingGeometry(0.45, 0.56, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: st.badgeHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.15;
      group.add(ring);

      const initialEmote = st.workWaypoints[0].emote;
      const badge = makeNameBadgeSprite(
        `${st.accessory} ${st.name}`,
        st.badgeHex,
        isDay,
        initialEmote
      );
      badge.sprite.position.y = 2.48;
      group.add(badge.sprite);

      const startPos = st.workWaypoints[0].pos;
      group.position.set(startPos[0], 0, startPos[1]);
      scene.add(group);

      characterGroups[st.id] = {
        group,
        torso,
        headGroup,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        coffeeCup,
        clipboard,
        cueStick,
        ring,
        badgeCanvas: badge.canvas,
        badgeTexture: badge.texture,
        lastEmote: initialEmote,
        targetPos: new THREE.Vector3(startPos[0], 0, startPos[1]),
      };

      // Coba muat model manusia realistis .glb jika tersedia di /public/models/{id}.glb
      gltfLoader.load(
        `/models/${st.id}.glb`,
        (gltf) => {
          proceduralRig.visible = false;
          const model = gltf.scene;
          model.scale.set(1.05, 1.05, 1.05);
          model.traverse((node) => {
            if ((node as THREE.Mesh).isMesh) {
              node.castShadow = true;
              node.receiveShadow = true;
            }
          });
          group.add(model);
          if (gltf.animations && gltf.animations.length > 0) {
            const mixer = new THREE.AnimationMixer(model);
            mixer.clipAction(gltf.animations[0]).play();
            characterGroups[st.id].customMixer = mixer;
          }
        },
        undefined,
        () => {
          // Gunakan karakter anatomis procedural jika file .glb kustom belum diunggah
        }
      );
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downClientX = 0;
    let downClientY = 0;

    function updatePointer(clientX: number, clientY: number) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    }

    function handlePointerMove(event: PointerEvent) {
      updatePointer(event.clientX, event.clientY);
      raycaster.setFromCamera(pointer, camera);

      const staffHits = raycaster.intersectObjects(staffHitMeshes, false);
      if (staffHits.length > 0) {
        const hitId = staffHits[0].object.userData?.staffId as
          | StaffId
          | undefined;
        if (hitId) {
          renderer.domElement.style.cursor = "pointer";
          setHoveredStaffId(hitId);
          return;
        }
      }

      const roomHits = raycaster.intersectObjects(roomFloorMeshes, false);
      renderer.domElement.style.cursor =
        roomHits.length > 0 ? "pointer" : "grab";
      setHoveredStaffId(null);
    }

    function handlePointerDown(event: PointerEvent) {
      downClientX = event.clientX;
      downClientY = event.clientY;
    }

    function handlePointerUp(event: PointerEvent) {
      const moved = Math.hypot(
        event.clientX - downClientX,
        event.clientY - downClientY
      );
      if (moved > 6) return;

      updatePointer(event.clientX, event.clientY);
      raycaster.setFromCamera(pointer, camera);

      const staffHits = raycaster.intersectObjects(staffHitMeshes, false);
      if (staffHits.length > 0) {
        const hitId = staffHits[0].object.userData?.staffId as
          | StaffId
          | undefined;
        if (hitId) {
          setPinnedStaffId((prev) => (prev === hitId ? null : hitId));
          return;
        }
      }

      const roomHits = raycaster.intersectObjects(roomFloorMeshes, false);
      if (roomHits.length > 0) {
        const zoneId = roomHits[0].object.userData?.zoneId as
          | ZoneId
          | undefined;
        if (zoneId) {
          enterZoneDirectly(zoneId);
        }
      }
    }

    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    function handleResize() {
      if (!container) return;
      const w = container.clientWidth || 700;
      const h = container.clientHeight || 620;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener("resize", handleResize);

    let frameId = 0;
    const clock = new THREE.Clock();
    const headWorldVec = new THREE.Vector3();

    function updateEmoteLabel(
      st: Staff3D,
      entry: (typeof characterGroups)[StaffId],
      newEmote: string
    ) {
      if (entry.lastEmote === newEmote) return;
      entry.lastEmote = newEmote;
      const ctx = entry.badgeCanvas.getContext("2d");
      if (ctx) {
        drawBadgeCanvas(
          ctx,
          `${st.accessory} ${st.name}`,
          st.badgeHex,
          isDay,
          newEmote
        );
        entry.badgeTexture.needsUpdate = true;
      }
    }

    function animate() {
      frameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const elapsed = clock.getElapsedTime();

      holoMesh.rotation.y = elapsed * 1.4;
      holoMesh.position.y = 2.25 + Math.sin(elapsed * 2.2) * 0.12;
      ringMesh.rotation.y = Math.sin(elapsed * 1.2) * 0.35;
      serverLed1.visible = Math.floor(elapsed * 3) % 2 === 0;
      serverLed2.visible = Math.floor(elapsed * 2.3) % 2 === 0;

      const shotPulse = Math.max(0, Math.sin(elapsed * 1.6));
      ballWhite.position.x = 2.55 + shotPulse * 0.55;
      ballRed.position.x = 3.5 + Math.max(0, Math.sin(elapsed * 1.6 - 0.5)) * 0.45;
      ballYellow.position.z = 3.4 + Math.max(0, Math.cos(elapsed * 1.6 - 0.5)) * 0.35;

      const currentMode = activeStateRef.current;
      const focusedStaffId = activeBubbleIdRef.current;

      STAFF_3D.forEach((st, idx) => {
        const entry = characterGroups[st.id];
        if (!entry) return;

        if (entry.customMixer) {
          entry.customMixer.update(delta);
        }

        entry.coffeeCup.visible = false;
        entry.clipboard.visible = false;
        entry.cueStick.visible = false;

        const isInteracting = st.id === focusedStaffId;

        if (isInteracting) {
          updateEmoteLabel(st, entry, "💬 Bicara dgn MAS KU");
          entry.group.position.y = 0;
          entry.torso.rotation.set(0, 0, Math.sin(elapsed * 3.5) * 0.03);
          entry.headGroup.rotation.set(Math.sin(elapsed * 4) * 0.08, 0, 0);
          entry.leftLeg.rotation.x = 0;
          entry.rightLeg.rotation.x = 0;
          entry.leftArm.rotation.set(-0.35 + Math.sin(elapsed * 5) * 0.2, 0, 0);
          entry.rightArm.rotation.set(-0.55 - Math.sin(elapsed * 5) * 0.25, 0, 0);
          const lookAngle = Math.atan2(
            camera.position.x - entry.group.position.x,
            camera.position.z - entry.group.position.z
          );
          entry.group.rotation.y +=
            (lookAngle - entry.group.rotation.y) * 0.14;
          entry.ring.scale.set(1.22, 1.22, 1);
          return;
        }

        let list: PatrolWaypoint[] = st.workWaypoints;
        let cycleSec = 7.5;

        if (currentMode === "briefing") {
          list = st.briefingWaypoints;
        } else if (currentMode === "musholla") {
          list = st.mushollaWaypoints;
        } else if (currentMode === "pantry") {
          list = st.pantryWaypoints;
          cycleSec = 6.5;
        } else if (currentMode === "ishoma") {
          list = idx % 2 === 0 ? st.mushollaWaypoints : st.pantryWaypoints;
          cycleSec = 6.5;
        } else if (currentMode === "lounge") {
          list = st.loungeWaypoints;
          cycleSec = 6.5;
        } else if (currentMode === "fun") {
          list = st.funWaypoints;
          cycleSec = 6.0;
        }

        const stepIdx = Math.floor((elapsed + idx * 2.3) / cycleSec) % list.length;
        const wp = list[stepIdx];

        entry.targetPos.set(wp.pos[0], 0, wp.pos[1]);

        const dx = entry.targetPos.x - entry.group.position.x;
        const dz = entry.targetPos.z - entry.group.position.z;
        const dist = Math.hypot(dx, dz);

        entry.group.position.x += dx * 0.03;
        entry.group.position.z += dz * 0.03;

        if (dist > 0.12) {
          updateEmoteLabel(st, entry, "🚶 Berjalan");
          const stride = Math.sin(elapsed * 7.8 + idx);
          entry.group.position.y = Math.abs(stride) * 0.045;
          entry.torso.rotation.set(0.05, 0, stride * 0.035);
          entry.headGroup.rotation.set(0, 0, 0);
          entry.leftLeg.rotation.x = stride * 0.48;
          entry.rightLeg.rotation.x = -stride * 0.48;
          entry.leftArm.rotation.set(-stride * 0.38, 0, 0);
          entry.rightArm.rotation.set(stride * 0.38, 0, 0);
          const targetAngle = Math.atan2(dx, dz);
          entry.group.rotation.y +=
            (targetAngle - entry.group.rotation.y) * 0.12;
        } else {
          updateEmoteLabel(st, entry, wp.emote);

          if (wp.lookAt) {
            const faceAngle = Math.atan2(
              wp.lookAt[0] - entry.group.position.x,
              wp.lookAt[1] - entry.group.position.z
            );
            entry.group.rotation.y +=
              (faceAngle - entry.group.rotation.y) * 0.12;
          }

          entry.group.position.y = 0;
          entry.torso.rotation.set(0, 0, 0);
          entry.headGroup.rotation.set(0, 0, 0);
          entry.leftLeg.rotation.x = 0;
          entry.rightLeg.rotation.x = 0;
          entry.leftArm.rotation.set(0, 0, 0);
          entry.rightArm.rotation.set(0, 0, 0);

          switch (wp.action) {
            case "type_desk": {
              entry.group.position.y = -0.16;
              entry.leftLeg.rotation.x = -1.15;
              entry.rightLeg.rotation.x = -1.15;
              entry.torso.rotation.x = 0.08;
              entry.headGroup.rotation.y = Math.sin(elapsed * 1.1 + idx) * 0.18;
              entry.leftArm.rotation.x = -0.85 + Math.sin(elapsed * 16 + idx) * 0.12;
              entry.rightArm.rotation.x = -0.85 - Math.sin(elapsed * 16 + idx) * 0.12;
              break;
            }
            case "sip_coffee_desk": {
              entry.coffeeCup.visible = true;
              const sipCycle = Math.max(0, Math.sin(elapsed * 1.4 + idx));
              entry.rightArm.rotation.x = -0.55 - sipCycle * 0.95;
              entry.rightArm.rotation.z = 0.25 * sipCycle;
              entry.headGroup.rotation.x = -0.15 * sipCycle;
              entry.leftArm.rotation.x = -0.25;
              break;
            }
            case "present_board": {
              entry.rightArm.rotation.x = -1.25 + Math.sin(elapsed * 3.2) * 0.28;
              entry.rightArm.rotation.z = -0.2;
              entry.leftArm.rotation.x = -0.35 + Math.cos(elapsed * 2.4) * 0.15;
              entry.headGroup.rotation.y = Math.sin(elapsed * 1.8) * 0.22;
              break;
            }
            case "inspect_server": {
              entry.torso.rotation.x = 0.12;
              entry.rightArm.rotation.x = -1.05 + Math.sin(elapsed * 4) * 0.12;
              entry.headGroup.rotation.x = Math.sin(elapsed * 3.5) * 0.14;
              break;
            }
            case "studio_acting": {
              entry.group.position.y = Math.abs(Math.sin(elapsed * 3.2)) * 0.06;
              entry.torso.rotation.z = Math.sin(elapsed * 2.5) * 0.1;
              entry.leftArm.rotation.x = -0.9 + Math.sin(elapsed * 3.8) * 0.45;
              entry.leftArm.rotation.z = -0.35;
              entry.rightArm.rotation.x = -0.9 - Math.sin(elapsed * 3.8) * 0.45;
              entry.rightArm.rotation.z = 0.35;
              entry.headGroup.rotation.y = Math.sin(elapsed * 2.2) * 0.25;
              break;
            }
            case "stretch_break": {
              const stretch = Math.max(0, Math.sin(elapsed * 1.5));
              entry.leftArm.rotation.x = -2.4 * stretch;
              entry.rightArm.rotation.x = -2.4 * stretch;
              entry.torso.rotation.x = -0.12 * stretch;
              break;
            }
            case "take_notes": {
              entry.clipboard.visible = true;
              entry.leftArm.rotation.x = -0.75;
              entry.leftArm.rotation.z = 0.2;
              entry.rightArm.rotation.x = -0.82 + Math.sin(elapsed * 10) * 0.1;
              entry.headGroup.rotation.x = 0.22;
              break;
            }
            case "briefing_lead": {
              entry.leftArm.rotation.x = -0.45 + Math.sin(elapsed * 2.8) * 0.25;
              entry.rightArm.rotation.x = -0.85 - Math.cos(elapsed * 3.2) * 0.35;
              entry.headGroup.rotation.y = Math.sin(elapsed * 1.4) * 0.35;
              break;
            }
            case "briefing_listen": {
              entry.clipboard.visible = idx % 2 === 1;
              entry.leftArm.rotation.x = idx % 2 === 1 ? -0.65 : -0.15;
              entry.rightArm.rotation.x = -0.2;
              entry.headGroup.rotation.x = Math.max(0, Math.sin(elapsed * 2.5 + idx)) * 0.18;
              break;
            }
            case "pray_jamaah": {
              const prayerPhase = (elapsed * 0.45) % 4;
              if (prayerPhase < 1.4) {
                entry.group.position.y = 0;
                entry.leftArm.rotation.x = -0.65;
                entry.leftArm.rotation.z = 0.35;
                entry.rightArm.rotation.x = -0.7;
                entry.rightArm.rotation.z = -0.35;
                entry.headGroup.rotation.x = 0.18;
              } else if (prayerPhase < 2.2) {
                entry.torso.rotation.x = 1.1;
                entry.leftArm.rotation.x = -1.1;
                entry.rightArm.rotation.x = -1.1;
              } else if (prayerPhase < 3.2) {
                entry.group.position.y = -0.42;
                entry.leftLeg.rotation.x = -1.45;
                entry.rightLeg.rotation.x = -1.45;
                entry.torso.rotation.x = 1.35;
                entry.leftArm.rotation.x = -1.45;
                entry.rightArm.rotation.x = -1.45;
              } else {
                entry.group.position.y = -0.28;
                entry.leftLeg.rotation.x = -1.4;
                entry.rightLeg.rotation.x = -1.4;
                entry.leftArm.rotation.x = -0.45;
                entry.rightArm.rotation.x = -0.45;
              }
              break;
            }
            case "pantry_pour": {
              entry.coffeeCup.visible = true;
              entry.rightArm.rotation.x = -0.95 + Math.sin(elapsed * 3) * 0.12;
              entry.leftArm.rotation.x = -0.6;
              break;
            }
            case "pantry_eat": {
              entry.group.position.y = -0.14;
              entry.leftLeg.rotation.x = -1.1;
              entry.rightLeg.rotation.x = -1.1;
              const eatCycle = Math.max(0, Math.sin(elapsed * 2.2 + idx));
              entry.rightArm.rotation.x = -0.65 - eatCycle * 0.75;
              entry.leftArm.rotation.x = -0.55;
              entry.headGroup.rotation.y = Math.sin(elapsed * 1.3 + idx) * 0.2;
              break;
            }
            case "lounge_sofa": {
              entry.coffeeCup.visible = true;
              entry.group.position.y = -0.18;
              entry.leftLeg.rotation.x = -1.2;
              entry.rightLeg.rotation.x = -1.2;
              entry.torso.rotation.x = -0.1;
              const loungeSip = Math.max(0, Math.sin(elapsed * 1.2 + idx));
              entry.rightArm.rotation.x = -0.5 - loungeSip * 0.85;
              entry.headGroup.rotation.y = Math.sin(elapsed * 0.9 + idx) * 0.25;
              break;
            }
            case "lounge_chat": {
              entry.coffeeCup.visible = idx % 2 === 0;
              entry.rightArm.rotation.x = idx % 2 === 0 ? -0.65 : -0.45 + Math.sin(elapsed * 3.5) * 0.25;
              entry.leftArm.rotation.x = -0.35 + Math.cos(elapsed * 3.0) * 0.2;
              entry.headGroup.rotation.y = Math.sin(elapsed * 2.0 + idx) * 0.28;
              entry.headGroup.rotation.x = Math.sin(elapsed * 3.2) * 0.1;
              break;
            }
            case "billiard_shoot": {
              entry.cueStick.visible = true;
              entry.torso.rotation.x = 0.52;
              entry.headGroup.rotation.x = -0.38;
              entry.leftArm.rotation.x = -1.15;
              entry.rightArm.rotation.x = -0.55 + Math.sin(elapsed * 3.2) * 0.32;
              break;
            }
            case "cinema_cheer": {
              entry.group.position.y = Math.abs(Math.sin(elapsed * 3.6 + idx)) * 0.08;
              const clap = Math.sin(elapsed * 10 + idx) * 0.22;
              entry.leftArm.rotation.x = -0.95;
              entry.leftArm.rotation.z = 0.35 + clap;
              entry.rightArm.rotation.x = -0.95;
              entry.rightArm.rotation.z = -0.35 - clap;
              break;
            }
          }
        }

        entry.ring.scale.set(0.95, 0.95, 1);
      });

      if (cinematicTourRef.current) {
        const angle = elapsed * 0.22;
        camera.position.x = Math.sin(angle) * 21.5;
        camera.position.z = 2.8 + Math.cos(angle) * 21.5;
        camera.position.y = 14.5 + Math.sin(elapsed * 0.35) * 2.5;
        controls.target.set(0, 1.0, 2.8);
      } else if (desiredCamPosRef.current && desiredTargetRef.current) {
        camera.position.lerp(desiredCamPosRef.current, 0.075);
        controls.target.lerp(desiredTargetRef.current, 0.075);
        if (camera.position.distanceTo(desiredCamPosRef.current) < 0.2) {
          desiredCamPosRef.current = null;
          desiredTargetRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (focusedStaffId && characterGroups[focusedStaffId] && container) {
        const g = characterGroups[focusedStaffId].group;
        headWorldVec.set(g.position.x, g.position.y + 2.85, g.position.z);
        headWorldVec.project(camera);

        const cw = container.clientWidth;
        const ch = container.clientHeight;
        const sx = (headWorldVec.x * 0.5 + 0.5) * cw;
        const sy = (-headWorldVec.y * 0.5 + 0.5) * ch;

        setBubbleScreenPos({
          x: Math.max(150, Math.min(cw - 150, sx)),
          y: Math.max(85, Math.min(ch - 75, sy)),
          visible: headWorldVec.z < 1,
        });
      } else {
        setBubbleScreenPos((prev) =>
          prev.visible ? { ...prev, visible: false } : prev
        );
      }
    }

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      controls.dispose();
      envRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
    };
  }, [isDay]);

  async function handleCopyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      window.prompt("Salin teks hasil divisi:", text);
    }
  }

  async function handleBubbleChat(staff: Staff3D, customQuestion?: string) {
    const q = (customQuestion ?? bubbleInput).trim();
    if (!q || bubbleLoading) return;
    setPinnedStaffId(staff.id);
    if (!customQuestion) setBubbleInput("");
    setBubbleLoading(true);

    try {
      const { data: bubbleSess } = await supabase.auth.getSession();
      const bubbleToken = bubbleSess.session?.access_token || "";
      const res = await fetch("/api/office-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(bubbleToken ? { Authorization: `Bearer ${bubbleToken}` } : {}),
        },
        body: JSON.stringify({
          staffId: staff.id,
          message: q,
          history: [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBubbleCustomReply((prev) => ({
          ...prev,
          [staff.id]: data?.error || "Fitur AI Office khusus akun VIP aktif. Silakan upgrade di /sewa.",
        }));
        return;
      }
      setBubbleCustomReply((prev) => ({
        ...prev,
        [staff.id]: data.reply || staff.quickReplies[0],
      }));
    } catch {
      setBubbleCustomReply((prev) => ({
        ...prev,
        [staff.id]: staff.quickReplies[0],
      }));
    } finally {
      setBubbleLoading(false);
    }
  }

  async function sendAllDivisionsCommand(
    presetCommand?: string,
    overrideTrack?: MissionTrack
  ) {
    const track = overrideTrack ?? missionTrack;
    const cmd = (presetCommand ?? commandInput).trim();
    if (!cmd || loadingByTrack[track]) return;

    if (!presetCommand) setCommandInput("");
    setLoadingByTrack((prev) => ({ ...prev, [track]: true }));

    const timeNow = getWibSchedule(new Date()).timeText;

    const trackDirective =
      track === "fbpro"
        ? "[JALUR KHUSUS: MONETISASI & PERTUMBUHAN ORGANIK FB PRO 'Tri SuMa' — DILARANG menyertakan atau memaksakan link afiliasi / jualan produk. Fokus 100% pada kualitas cerita animasi, edukasi, hiburan, watch time, komentar, dan share organik.]"
        : track === "affiliate"
        ? "[JALUR KHUSUS: PENJUALAN PRODUK & AFFILIATE KAU CENTER — Fokus 100% pada konversi klik link pintar /go/, penawaran produk terbaik, dan peningkatan penjualan.]"
        : "[JALUR LINTAS PROYEK — Pisahkan dengan jelas antara tugas konten organik FB Pro (tanpa link jualan) dan tugas penjualan produk affiliate.]";

    const trackBadge =
      track === "fbpro"
        ? "🎬 Ruang FB Pro Murni (Tanpa Jualan)"
        : track === "affiliate"
        ? "🛍️ Ruang Jual Produk Affiliate"
        : "🌐 Ruang Lintas Proyek";

    try {
      const results = await Promise.all(
        STAFF_3D.map(async (st) => {
          try {
            const { data: staffSess } = await supabase.auth.getSession();
            const staffToken = staffSess.session?.access_token || "";
            const res = await fetch("/api/office-chat", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(staffToken ? { Authorization: `Bearer ${staffToken}` } : {}),
              },
              body: JSON.stringify({
                staffId: st.id,
                message: `${trackDirective}\nPerintah dari MAS KU: "${cmd}". Berikan jawaban/laporan singkat dan siap aksi dari sudut pandang divisimu (${st.division}) maksimal 2-3 kalimat.`,
                history: [],
              }),
            });
            const data = await res.json();
            return {
              staffId: st.id,
              name: st.name,
              division: st.division,
              accessory: st.accessory,
              text: res.ok ? (data.reply || st.quickReplies[0]) : (data?.error || "Fitur AI Office khusus akun VIP aktif. Silakan upgrade di /sewa."),
            };
          } catch {
            return {
              staffId: st.id,
              name: st.name,
              division: st.division,
              accessory: st.accessory,
              text: st.quickReplies[0],
            };
          }
        })
      );

      setBriefingsByTrack((prev) => ({
        ...prev,
        [track]: [
          {
            id: `brief-${Date.now()}`,
            command: cmd,
            trackLabel: trackBadge,
            time: timeNow,
            responses: results,
          },
          ...prev[track],
        ],
      }));
    } finally {
    setLoadingByTrack((prev) => ({ ...prev, [track]: false }));
    }
  }

  function clearCurrentTrackChat() {
    setBriefingsByTrack((prev) => ({
      ...prev,
      [missionTrack]: [],
    }));
  }

  function getBubbleDefaultText(staff: Staff3D, idx: number) {
    if (activeState === "briefing") return staff.briefingBubble;
    if (activeState === "musholla") return staff.mushollaBubble;
    if (activeState === "pantry") return staff.pantryBubble;
    if (activeState === "ishoma") {
      return idx % 2 === 0 ? staff.mushollaBubble : staff.pantryBubble;
    }
    if (activeState === "fun") return staff.funBubble;
    if (activeState === "lounge") return staff.loungeBubble;
    return staff.workBubble;
  }

  return (
    <main className="min-h-screen bg-[#03050b] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-amber-500/20 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 font-extrabold text-slate-950 shadow-lg shadow-amber-500/25">
              K
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
                  KAU Tower — 3D Corporate, Animation &amp; Entertainment HQ
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
                  9 Zona Live
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {schedule.timeText} • {schedule.label} • {products.length}{" "}
                Produk ({totalClicks} Klik)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSceneLight(isDay ? "night" : "daylight")}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:border-amber-400/50"
            >
              {isDay ? "☀️ Gedung Cerah" : "🌙 Gedung Malam"}
            </button>

            <MobileSelect
              value={mode}
              onChange={(v) => {
                const nextMode = v as OfficeActivityMode;
                setMode(nextMode);
                if (nextMode === "pantry") enterZoneDirectly("pantry");
                else if (nextMode === "musholla") enterZoneDirectly("musholla");
                else if (nextMode === "lounge") enterZoneDirectly("lounge");
                else if (nextMode === "fun") enterZoneDirectly("fun");
                else if (nextMode === "briefing") enterZoneDirectly("kau");
                else resetWholeBuilding();
              }}
              placeholder="Pilih Jadwal / Aktivitas Kantor"
              className="py-1.5 text-xs"
              options={[
                { value: "auto", label: "🕒 Jadwal Otomatis WIB" },
                { value: "briefing", label: "🤝 Morning Briefing Tim" },
                { value: "pantry", label: "☕ Istirahat Pantry" },
                { value: "musholla", label: "🕌 Waktu Sholat Musholla" },
                { value: "lounge", label: "🛋️ Santai di Lounge" },
                { value: "fun", label: "🎉 Hiburan / Fun Zone" },
              ]}
            />

            <button
              type="button"
              onClick={() => setShowJuknisModal(true)}
              className="rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              📜 Buku Juknis &amp; SOP
            </button>
            <a
              href="/autopilot"
              className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
            >
              ⚡ Auto-Pilot Studio
            </a>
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
            <button
              type="button"
              onClick={() => window.location.reload()}
              title="Muat ulang data Kantor 3D"
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/50 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-700 backdrop-blur-md transition hover:bg-sky-500/25 active:scale-95"
            >
              <span>🔄</span>
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </header>

      {!isOfficePremium && officeCooldownSec > 0 && (
        <div className="mx-auto mt-4 max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <span>
              ⏳ <strong>Mode Gratis Kantor 3D (1x Pakai / 30 Menit):</strong> Kesempatan berikutnya terbuka dalam{" "}
              <strong>{Math.floor(officeCooldownSec / 60)} menit {officeCooldownSec % 60} detik</strong>.
            </span>
            <a
              href="/sewa"
              className="rounded-xl bg-amber-400 px-3 py-1.5 font-bold text-slate-950 hover:bg-amber-300"
            >
              👑 Buka Unlimited (Sewa / Kode VIP) →
            </a>
          </div>
        </div>
      )}

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-5 sm:px-6 lg:grid-cols-12">
        <section className="space-y-3 lg:col-span-7">
          <div className="relative h-[600px] w-full overflow-hidden rounded-3xl border border-amber-500/25 bg-[#040712] shadow-2xl">
            <div className="absolute left-3.5 top-3.5 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 text-[11px] backdrop-blur">
              <button
                type="button"
                onClick={resetWholeBuilding}
                className="rounded-lg border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                🏢 Seluruh Gedung
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !isCinematicTour;
                  setIsCinematicTour(next);
                  setActiveZoneLabel(
                    next
                      ? "🎥 Tur Sinematik Keliling KAU Tower"
                      : "🏢 Seluruh Gedung KAU Tower (9 Zona Lengkap)"
                  );
                }}
                className={`rounded-lg border px-2.5 py-1 font-semibold transition ${
                  isCinematicTour
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400/50"
                }`}
              >
                {isCinematicTour ? "⏹️ Stop Tur" : "🎥 Tur Sinematik"}
              </button>
              <span className="hidden text-slate-300 sm:inline">
                Klik Ruangan • Sentuh Anggota untuk Obrolan
              </span>
            </div>

            <div className="hidden sm:block absolute right-3.5 top-3.5 z-20 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 text-right text-[11px] backdrop-blur">
              <p className="font-semibold text-white">{activeZoneLabel}</p>
              <p className="text-slate-400">Seret 360° • Scroll Zoom</p>
            </div>

            {activeBubbleStaff && bubbleScreenPos.visible && (
              <div
                style={{
                  left: `${bubbleScreenPos.x}px`,
                  top: `${bubbleScreenPos.y}px`,
                  transform: "translate(-50%, -100%)",
                }}
                className="absolute z-30 w-72 rounded-2xl border-2 border-amber-400 bg-slate-950/95 p-3 text-xs text-slate-100 shadow-2xl backdrop-blur"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-base">
                      {activeBubbleStaff.accessory}
                    </span>
                    <span className="font-bold text-amber-300">
                      {activeBubbleStaff.name}
                    </span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                      {activeBubbleStaff.division}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {bubbleCustomReply[activeBubbleStaff.id] && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText(
                            `bubble-${activeBubbleStaff.id}`,
                            bubbleCustomReply[activeBubbleStaff.id] || ""
                          )
                        }
                        className="rounded-md px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800 hover:text-amber-300"
                        title="Salin jawaban"
                      >
                        {copiedKey === `bubble-${activeBubbleStaff.id}`
                          ? "✅"
                          : "📋"}
                      </button>
                    )}
                    {bubbleCustomReply[activeBubbleStaff.id] && (
                      <button
                        type="button"
                        onClick={() =>
                          setBubbleCustomReply((prev) => {
                            const copy = { ...prev };
                            delete copy[activeBubbleStaff.id];
                            return copy;
                          })
                        }
                        className="rounded-md px-1.5 py-0.5 text-[10px] text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                        title="Reset obrolan balon"
                      >
                        🗑️
                      </button>
                    )}
                    {pinnedStaffId && (
                      <button
                        type="button"
                        onClick={() => setPinnedStaffId(null)}
                        className="rounded-md px-1.5 py-0.5 text-[11px] text-slate-400 hover:bg-slate-800 hover:text-white"
                        title="Tutup balon obrolan"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-2 leading-relaxed text-slate-200">
                  {bubbleLoading
                    ? `${activeBubbleStaff.name} sedang mengetik...`
                    : bubbleCustomReply[activeBubbleStaff.id] ||
                      getBubbleDefaultText(
                        activeBubbleStaff,
                        STAFF_3D.findIndex(
                          (s) => s.id === activeBubbleStaff.id
                        )
                      )}
                </p>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      void handleBubbleChat(
                        activeBubbleStaff,
                        `Laporan singkat tugas divisimu (${activeBubbleStaff.division}) saat ini untuk MAS KU.`
                      )
                    }
                    className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-300"
                  >
                    📋 Laporan
                  </button>
                  <button
                    type="button"
                    onClick={() => enterZoneDirectly(activeBubbleStaff.id)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-200 hover:border-amber-400/50"
                  >
                    🚪 Masuk Ruangan
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleBubbleChat(activeBubbleStaff);
                  }}
                  className="mt-2 flex gap-1"
                >
                  <input
                    type="text"
                    value={bubbleInput}
                    onChange={(e) => setBubbleInput(e.target.value)}
                    onFocus={() => setPinnedStaffId(activeBubbleStaff.id)}
                    placeholder={`Tanya ${activeBubbleStaff.name}...`}
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={bubbleLoading || !bubbleInput.trim()}
                    className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 disabled:opacity-50"
                  >
                    Kirim
                  </button>
                </form>

                <div className="absolute -bottom-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-amber-400 bg-slate-950" />
              </div>
            )}

            <div ref={mountRef} className="h-full w-full" />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {STAFF_3D.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setPinnedStaffId(st.id)}
                className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-2.5 text-left transition hover:border-amber-400/40"
              >
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>
                    {st.accessory} {st.name}
                  </span>
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                </div>
                <p className="mt-1 truncate text-[10px] text-slate-300">
                  {getStaffStatusBadge(st, idx)}
                </p>
              </button>
            ))}
          </div>
        </section>

        <section className="flex h-[680px] flex-col overflow-hidden rounded-3xl border border-amber-500/25 bg-slate-900/80 shadow-2xl lg:col-span-5">
          <div className="border-b border-slate-800 bg-slate-950/85 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  Pusat Komando Semua Proyek
                </span>
                <h2 className="mt-1 text-base font-bold text-white">
                  Briefing Kau &amp; Seluruh Divisi
                </h2>
              </div>

              {activeBriefings.length > 0 && (
                <button
                  type="button"
                  onClick={clearCurrentTrackChat}
                  className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/20"
                  title="Bersihkan chat di ruang tab yang sedang aktif"
                >
                  🗑️ Bersihkan Ruang Ini
                </button>
              )}
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setMissionTrack("all")}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 font-medium transition ${
                  missionTrack === "all"
                    ? "bg-amber-400 font-bold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <span>🌐 Semua Jalur</span>
                {briefingsByTrack.all.length > 0 && (
                  <span className="rounded-full bg-black/20 px-1.5 text-[10px]">
                    {briefingsByTrack.all.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setMissionTrack("fbpro")}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 font-medium transition ${
                  missionTrack === "fbpro"
                    ? "bg-fuchsia-400 font-bold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <span>🎬 FB Pro Murni</span>
                {briefingsByTrack.fbpro.length > 0 && (
                  <span className="rounded-full bg-black/20 px-1.5 text-[10px]">
                    {briefingsByTrack.fbpro.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setMissionTrack("affiliate")}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 font-medium transition ${
                  missionTrack === "affiliate"
                    ? "bg-emerald-400 font-bold text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <span>🛍️ Jual Produk</span>
                {briefingsByTrack.affiliate.length > 0 && (
                  <span className="rounded-full bg-black/20 px-1.5 text-[10px]">
                    {briefingsByTrack.affiliate.length}
                  </span>
                )}
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {missionTrack === "fbpro" && (
                <>
                  <button
                    type="button"
                    disabled={isTrackLoading}
                    onClick={() =>
                      void sendAllDivisionsCommand(
                        "Buatkan ide, naskah singkat, dan prompt animasi edukasi murni untuk akun FB Pro Tri SuMa agar mengejar syarat monetisasi (tanpa link jualan).",
                        "fbpro"
                      )
                    }
                    className="rounded-full border border-fuchsia-500/35 bg-fuchsia-500/10 px-3 py-1 text-[11px] text-fuchsia-800 font-semibold transition hover:bg-fuchsia-500/20 disabled:opacity-50"
                  >
                    🎬 Buat Naskah &amp; Prompt Animasi
                  </button>
                  <button
                    type="button"
                    disabled={isTrackLoading}
                    onClick={() =>
                      void sendAllDivisionsCommand(
                        "Susun jadwal & ide cerita hiburan keluarga untuk kejar target 8 postingan dan 14 cerita FB Pro minggu ini.",
                        "fbpro"
                      )
                    }
                    className="rounded-full border border-fuchsia-500/35 bg-fuchsia-500/10 px-3 py-1 text-[11px] text-fuchsia-800 font-semibold transition hover:bg-fuchsia-500/20 disabled:opacity-50"
                  >
                    📅 Rencana Target 8/8 &amp; 14/14
                  </button>
                </>
              )}

              {missionTrack === "affiliate" && (
                <>
                  <button
                    type="button"
                    disabled={isTrackLoading}
                    onClick={() =>
                      void sendAllDivisionsCommand(
                        "Siapkan sudut pandang promosi & copywriting untuk produk pilihan KAU Center agar segera pecah telor penjualan.",
                        "affiliate"
                      )
                    }
                    className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
                  >
                    🛍️ Racik Promosi Produk
                  </button>
                  <button
                    type="button"
                    disabled={isTrackLoading}
                    onClick={() =>
                      void sendAllDivisionsCommand(
                        "Analisis produk dengan klik tertinggi dan saran langkah iklan/sebar link tercepat.",
                        "affiliate"
                      )
                    }
                    className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-50"
                  >
                    📈 Evaluasi Klik &amp; Konversi
                  </button>
                </>
              )}

              {missionTrack === "all" && (
                <>
                  <button
                    type="button"
                    disabled={isTrackLoading}
                    onClick={() =>
                      void sendAllDivisionsCommand(
                        "Laporkan status masing-masing divisi saat ini secara ringkas.",
                        "all"
                      )
                    }
                    className="rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 text-[11px] text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
                  >
                    📋 Laporan Semua Divisi
                  </button>
                  <button
                    type="button"
                    disabled={isTrackLoading}
                    onClick={() =>
                      void sendAllDivisionsCommand(
                        "Susun prioritas kerja hari ini untuk menyeimbangkan produksi animasi FB Pro dan promosi produk KAU Center.",
                        "all"
                      )
                    }
                    className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[11px] text-slate-200 transition hover:border-amber-400/50 disabled:opacity-50"
                  >
                    🎯 Prioritas Hari Ini
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {isTrackLoading && (
              <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                ⏳ Kau &amp; seluruh kepala divisi sedang menyusun jawaban di
                ruang{" "}
                <strong>
                  {missionTrack === "fbpro"
                    ? "🎬 FB Pro Murni"
                    : missionTrack === "affiliate"
                    ? "🛍️ Jual Produk"
                    : "🌐 Semua Jalur"}
                </strong>
                ...
              </div>
            )}

            {activeBriefings.length === 0 && !isTrackLoading ? (
              <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 p-6 text-center">
                <span className="text-3xl">
                  {missionTrack === "fbpro"
                    ? "🎬"
                    : missionTrack === "affiliate"
                    ? "🛍️"
                    : "🌐"}
                </span>
            <AgentBusInbox />
                <p className="mt-2 text-xs font-semibold text-slate-200">
                  {missionTrack === "fbpro"
                    ? "Ruang Chat Khusus Animasi & Monetisasi FB Pro"
                    : missionTrack === "affiliate"
                    ? "Ruang Chat Khusus Penjualan Produk & Affiliate"
                    : "Ruang Chat Komando Lintas Proyek"}
                </p>
                <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-slate-400">
                  {missionTrack === "fbpro"
                    ? "Chat di ruang ini terpisah dari ruang jualan produk dan difokuskan 100% pada konten animasi edukasi/hiburan FB Pro Tri SuMa."
                    : missionTrack === "affiliate"
                    ? "Chat di ruang ini terpisah dari ruang FB Pro murni dan difokuskan pada penjualan produk & komisi KAU Center."
                    : "Gunakan ruang ini untuk koordinasi umum seluruh proyek tanpa mengganggu chat di ruang FB Pro maupun Jual Produk."}
                </p>
              </div>
            ) : (
              activeBriefings.map((b) => (
                <div
                  key={b.id}
                  className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-950/85 p-3.5"
                >
                  <div className="border-b border-slate-800/80 pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                        Perintah MAS KU • {b.time}
                      </span>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">
                        {b.trackLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-white">
                      “{b.command}”
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="mb-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          const combined = b.responses
                            .map((res) => `=== ${res.name} ===\n${res.text}`)
                            .join("\n\n");
                          void handleCopyText(`all-${b.id}`, combined);
                        }}
                        className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                        title="Salin Semua Briefing"
                      >
                        {copiedKey === `all-${b.id}` ? "✅ Semua Tersalin" : "📋 Salin Semua"}
                      </button>
                    </div>
                    {b.responses.map((r) => {
                      const copyId = `${b.id}-${r.staffId}`;
                      const isCopied = copiedKey === copyId;
                      return (
                        <div
                          key={r.staffId}
                          className="rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span>{r.accessory}</span>
                              <span className="font-bold text-amber-300">
                                {r.name}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                ({r.division})
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => void handleCopyText(copyId, r.text)}
                              className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold transition ${
                                isCopied
                                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-amber-400/50 hover:text-amber-200"
                              }`}
                              title={`Salin hasil dari ${r.name}`}
                            >
                              {isCopied ? "✅ Tersalin" : "📋 Salin"}
                            </button>
                          </div>

                          <p className="mt-1.5 leading-relaxed text-slate-200">
                            {r.text}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendAllDivisionsCommand();
            }}
            className="border-t border-slate-800 bg-slate-950/90 p-3.5"
          >
            <div className="flex gap-2">
              <input
                type="text"
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder={
                  missionTrack === "fbpro"
                    ? "Ketik perintah di ruang FB Pro Murni (tanpa link jualan)..."
                    : missionTrack === "affiliate"
                    ? "Ketik perintah di ruang Jual Produk KAU Center..."
                    : "Ketik perintah di ruang Lintas Proyek..."
                }
                className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none sm:text-sm"
              />
              <button
                type="submit"
                disabled={isTrackLoading || !commandInput.trim()}
                className="rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 sm:text-sm"
              >
                Perintah
              </button>
            </div>
          </form>
        </section>
      </div>

      {showJuknisModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-amber-500/35 bg-slate-950 text-slate-100 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-6 py-4">
              <div>
                <span className="inline-flex rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  TATA KELOLA RESMI KAU TOWER
                </span>
                <h2 className="mt-1 text-lg font-bold text-white">
                  📜 Buku Juknis, Jadwal WIB, Kewajiban &amp; Hak Tim
                </h2>
                <p className="text-xs text-slate-400">
                  Agenda aktif saat ini: <strong className="text-emerald-300">{schedule.label}</strong> ({schedule.timeText})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowJuknisModal(false)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                ✕ Tutup
              </button>
            </div>

            <div className="flex gap-2 border-b border-slate-800 bg-slate-900/70 px-6 py-2.5 text-xs">
              <button
                type="button"
                onClick={() => setJuknisTab("roles")}
                className={`rounded-xl px-3.5 py-1.5 font-bold transition ${
                  juknisTab === "roles"
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                👥 Kewajiban, KPI &amp; Hak Anggota (5 Divisi)
              </button>
              <button
                type="button"
                onClick={() => setJuknisTab("timeline")}
                className={`rounded-xl px-3.5 py-1.5 font-bold transition ${
                  juknisTab === "timeline"
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                🕒 Jadwal Kegiatan &amp; Ibadah (04.30 – 22.30 WIB)
              </button>
              <button
                type="button"
                onClick={() => setJuknisTab("sop")}
                className={`rounded-xl px-3.5 py-1.5 font-bold transition ${
                  juknisTab === "sop"
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                ⚖️ 4 Pilar Aturan Utama
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {juknisTab === "roles" && (
                <div className="grid gap-4 md:grid-cols-2">
                  {STAFF_JUKNIS_LIST.map((item) => {
                    const stObj = STAFF_3D.find((s) => s.id === item.staffId);
                    return (
                      <div
                        key={item.staffId}
                        className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-2.5">
                          <div>
                            <h3 className="text-sm font-bold text-white">
                              {stObj?.accessory} {item.name} — {item.title}
                            </h3>
                            <p className="text-[11px] text-amber-300">
                              Divisi {item.division} • “{item.motto}”
                            </p>
                          </div>
                          {stObj && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowJuknisModal(false);
                                enterZoneDirectly(stObj.id);
                                void handleBubbleChat(
                                  stObj,
                                  `Laporkan kepatuhan Juknis, progres KPI harian, dan tugasmu sekarang pada ${schedule.timeText} untuk MAS KU.`
                                );
                              }}
                              className="shrink-0 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                            >
                              ⚡ Audit Tugas
                            </button>
                          )}
                        </div>

                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                            🎯 Target KPI Harian:
                          </p>
                          <ul className="mt-1 list-disc pl-4 text-xs text-slate-300 space-y-0.5">
                            {item.dailyKpi.map((k, idx) => (
                              <li key={idx}>{k}</li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                            📌 Kewajiban Operasional:
                          </p>
                          <ul className="mt-1 list-disc pl-4 text-xs text-slate-300 space-y-0.5">
                            {item.obligations.map((o, idx) => (
                              <li key={idx}>{o}</li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                            🛡️ Hak &amp; Fasilitas Kerja:
                          </p>
                          <ul className="mt-1 list-disc pl-4 text-xs text-slate-400 space-y-0.5">
                            {item.rights.map((r, idx) => (
                              <li key={idx}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {juknisTab === "timeline" && (
                <div className="space-y-2.5">
                  {DAILY_AGENDA_TIMELINE.map((slot, idx) => {
                    const isCurrent = activeState === slot.modeKey;
                    return (
                      <div
                        key={idx}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                          isCurrent
                            ? "border-amber-400/60 bg-amber-500/10"
                            : "border-slate-800 bg-slate-900/60"
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                              {slot.timeRange}
                            </span>
                            <span className="text-xs font-bold text-white">
                              {slot.title}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">
                            📍 {slot.location} — {slot.ruleNote}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowJuknisModal(false);
                            setMode(slot.modeKey);
                            if (slot.modeKey === "musholla") enterZoneDirectly("musholla");
                            else if (slot.modeKey === "pantry") enterZoneDirectly("pantry");
                            else if (slot.modeKey === "lounge") enterZoneDirectly("lounge");
                            else if (slot.modeKey === "fun") enterZoneDirectly("fun");
                            else if (slot.modeKey === "briefing") enterZoneDirectly("kau");
                            else resetWholeBuilding();
                          }}
                          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400/50"
                        >
                          Simulasikan Zona →
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {juknisTab === "sop" && (
                <div className="space-y-3">
                  {KAU_TOWER_SOP_RULES.map((rule, idx) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-800 bg-slate-900/75 p-4 text-xs leading-relaxed text-slate-200"
                    >
                      {rule}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}






