"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { supabase } from "../../src/lib/supabase";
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
  briefingPos: [number, number];
  workDeskPos: [number, number];
  workPatrol: [number, number][];
  pantryPos: [number, number];
  pantryPatrol: [number, number][];
  mushollaPos: [number, number];
  loungePos: [number, number];
  loungePatrol: [number, number][];
  funPos: [number, number];
  funPatrol: [number, number][];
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
    shirtColor: 0xfef3c7,
    pantsColor: 0x0f172a,
    skinColor: 0xf1c27d,
    hairColor: 0x1c1917,
    badgeHex: "#fbbf24",
    accessory: "👔",
    briefingPos: [-8.5, -6.2],
    workDeskPos: [-8.5, -5.85],
    workPatrol: [
      [-8.5, -5.85],
      [-8.5, -5.85],
      [-10.2, -4.4],
      [-8.5, -5.85],
      [-6.9, -4.1],
    ],
    pantryPos: [-9.8, 12.1],
    pantryPatrol: [
      [-9.8, 12.1],
      [-8.5, 11.8],
      [-10.4, 13.0],
    ],
    mushollaPos: [4.2, 12.0],
    loungePos: [-2.8, 4.8],
    loungePatrol: [
      [-2.8, 4.6],
      [-1.9, 5.4],
      [-3.5, 5.5],
    ],
    funPos: [3.2, 4.6],
    funPatrol: [
      [3.2, 4.7],
      [2.2, 4.3],
      [4.2, 4.5],
    ],
    camFocus: [-8.5, 1.2, -5.2],
    camPos: [-8.5, 7.2, 2.2],
    briefingBubble:
      "Pagi tim! Hari ini kita bagi fokus: FB Pro Tri SuMa kejar watch time murni, dan KAU Center kejar klik produk!",
    workBubble:
      "Halo MAS KU! Jalur monetisasi FB Pro Tri SuMa dan jalur penjualan produk KAU Center berjalan terpisah & terkendali.",
    pantryBubble:
      "Lagi seduh kopi hitam dulu di Pantry sebelum lanjut cek laporan siang, MAS KU!",
    mushollaBubble:
      "Alhamdulillah, sedang menunaikan sholat berjamaah di Musholla kantor, MAS KU.",
    loungeBubble:
      "Siang MAS KU! Lagi menyelaraskan jadwal produksi animasi dan evaluasi produk di Sky Lounge.",
    funBubble:
      "Santai sejenak di Arena Hiburan, MAS KU! Siap terima perintah kapan pun.",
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
    suitColor: 0x0369a1,
    shirtColor: 0xe0f2fe,
    pantsColor: 0x1e293b,
    skinColor: 0xe0ac69,
    hairColor: 0x090d16,
    badgeHex: "#22d3ee",
    accessory: "💻",
    briefingPos: [-10.1, -4.4],
    workDeskPos: [0, -5.85],
    workPatrol: [
      [0, -5.85],
      [0, -5.85],
      [-2.2, -6.3],
      [0, -5.85],
      [2.2, -6.3],
    ],
    pantryPos: [-7.2, 12.2],
    pantryPatrol: [
      [-7.2, 12.2],
      [-6.2, 11.7],
      [-7.8, 13.1],
    ],
    mushollaPos: [6.0, 12.0],
    loungePos: [-4.0, 6.1],
    loungePatrol: [
      [-4.0, 6.0],
      [-3.1, 6.8],
      [-4.3, 7.2],
    ],
    funPos: [1.9, 6.0],
    funPatrol: [
      [1.9, 6.0],
      [1.5, 7.2],
      [2.5, 6.6],
    ],
    camFocus: [0, 1.2, -5.2],
    camPos: [0, 7.2, 2.2],
    briefingBubble:
      "Laporan pagi: Server Vercel & database Supabase hijau 100%, siap menampung trafik hari ini!",
    workBubble:
      "Halo MAS KU! Lagi coding & optimasi API KAU Center di meja server—semua jalur pelacakan /go/ aktif!",
    pantryBubble:
      "Isi ulang air mineral & camilan siang di Pantry dulu, MAS KU!",
    mushollaBubble:
      "Sedang rehat sejenak untuk ibadah di Musholla kantor, MAS KU.",
    loungeBubble:
      "Server dingin & API stabil, MAS KU! Lagi rehat sebentar di Lounge.",
    funBubble:
      "Lagi uji ketangkasan di layar game Arena Hiburan, MAS KU!",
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
    shirtColor: 0xfce7f3,
    pantsColor: 0x31102f,
    skinColor: 0xffdbac,
    hairColor: 0x3b1d14,
    badgeHex: "#f472b6",
    accessory: "🎨",
    briefingPos: [-6.9, -4.4],
    workDeskPos: [8.5, -5.85],
    workPatrol: [
      [8.5, -5.85],
      [8.5, -5.85],
      [10.2, -6.1],
      [8.5, -5.85],
      [6.9, -4.3],
    ],
    pantryPos: [-4.8, 12.1],
    pantryPatrol: [
      [-4.8, 12.1],
      [-3.8, 12.8],
      [-5.5, 11.6],
    ],
    mushollaPos: [7.8, 12.0],
    loungePos: [-1.7, 6.1],
    loungePatrol: [
      [-1.7, 6.0],
      [-2.4, 7.0],
      [-1.5, 7.4],
    ],
    funPos: [4.5, 6.0],
    funPatrol: [
      [4.5, 6.0],
      [3.5, 7.7],
      [4.7, 7.2],
    ],
    camFocus: [8.5, 1.2, -5.2],
    camPos: [8.5, 7.2, 2.2],
    briefingBubble:
      "Siap Briefing! Hari ini Studio akan merampungkan 2 storyboard animasi edukasi 9:16 untuk FB Pro Tri SuMa!",
    workBubble:
      "Hai MAS KU! Studio lagi merender visual & naskah animasi edukasi murni maupun materi produk!",
    pantryBubble:
      "Lagi bikin teh melati hangat di Pantry biar ide visual makin segar, MAS KU!",
    mushollaBubble:
      "Sedang sholat & berdoa di area Musholla putri, MAS KU.",
    loungeBubble:
      "Lagi merancang ide cerita animasi keluarga yang seru di Lounge, MAS KU!",
    funBubble:
      "Lagi latihan musik latar animasi di panggung Arena Hiburan, MAS KU!",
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
    suitColor: 0x047857,
    shirtColor: 0xd1fae5,
    pantsColor: 0x0f172a,
    skinColor: 0xe0ac69,
    hairColor: 0x18181b,
    badgeHex: "#34d399",
    accessory: "🚀",
    briefingPos: [-9.8, -3.1],
    workDeskPos: [-9.5, 4.4],
    workPatrol: [
      [-9.5, 4.4],
      [-9.5, 4.4],
      [-10.9, 6.2],
      [-9.5, 4.4],
      [-8.1, 6.4],
    ],
    pantryPos: [-9.4, 13.5],
    pantryPatrol: [
      [-9.4, 13.5],
      [-8.1, 13.2],
      [-10.5, 12.4],
    ],
    mushollaPos: [4.8, 13.4],
    loungePos: [-3.9, 7.6],
    loungePatrol: [
      [-3.9, 7.6],
      [-2.9, 8.2],
      [-4.2, 6.6],
    ],
    funPos: [2.1, 3.2],
    funPatrol: [
      [1.7, 3.3],
      [3.2, 2.2],
      [4.7, 3.3],
      [3.2, 4.3],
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
      "Lagi menunaikan sholat di Musholla kantor, MAS KU.",
    loungeBubble:
      "Lagi analisis jam tayang emas FB Pro di Sky Lounge, MAS KU!",
    funBubble:
      "Lagi tanding biliar 8-ball di meja hijau Arena Hiburan, MAS KU!",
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
    suitColor: 0x5b21b6,
    shirtColor: 0xede9fe,
    pantsColor: 0x1e1b4b,
    skinColor: 0xf1c27d,
    hairColor: 0x27272a,
    badgeHex: "#a78bfa",
    accessory: "📊",
    briefingPos: [-7.2, -3.1],
    workDeskPos: [9.5, 4.7],
    workPatrol: [
      [9.5, 4.7],
      [9.5, 4.7],
      [10.9, 6.4],
      [9.5, 4.7],
      [8.1, 6.4],
    ],
    pantryPos: [-6.4, 13.5],
    pantryPatrol: [
      [-6.4, 13.5],
      [-5.1, 13.2],
      [-7.4, 12.5],
    ],
    mushollaPos: [7.2, 13.4],
    loungePos: [-1.8, 7.6],
    loungePatrol: [
      [-1.8, 7.6],
      [-2.7, 8.3],
      [-1.5, 6.5],
    ],
    funPos: [4.3, 7.6],
    funPatrol: [
      [4.3, 7.6],
      [2.8, 8.2],
      [4.6, 6.6],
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
      "Sedang ibadah di Musholla kantor, MAS KU.",
    loungeBubble:
      "Data klik sinkron aman, MAS KU! Lagi menikmati teh hangat di Espresso Bar.",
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
  let label = "Jam Kerja Produktif (5 Divisi Aktif di Meja)";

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

function makeNameBadgeSprite(text: string, borderHex: string, isDay: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 340;
  canvas.height = 76;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = isDay
      ? "rgba(255, 255, 255, 0.94)"
      : "rgba(9, 13, 24, 0.92)";
    ctx.beginPath();
    ctx.roundRect(10, 10, 320, 56, 26);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    ctx.fillStyle = isDay ? "#0f172a" : "#f8fafc";
    ctx.font = "bold 24px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 170, 39);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.35, 0.56, 1);
  return sprite;
}

// === GENERATOR TEKSTUR PROSEDURAL REALISTIS ===
function createWoodParquetTexture(baseHex: string, plankHex: string, repeatX = 8, repeatY = 8) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    const rows = 8;
    const cols = 4;
    const rowH = 512 / rows;
    const colW = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (colW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * colW + offset;
        const y = r * rowH;
        ctx.fillStyle = (r + c) % 2 === 0 ? baseHex : plankHex;
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
        ctx.strokeStyle = "rgba(60, 35, 15, 0.24)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, colW - 2, rowH - 2);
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
    ctx.strokeStyle = "rgba(100,116,139,0.22)";
    ctx.lineWidth = 3;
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
    ctx.fillStyle = "#090f1e";
    ctx.fillRect(0, 0, 512, 280);
    // Top bar
    ctx.fillStyle = "#162238";
    ctx.fillRect(14, 14, 484, 34);
    ctx.fillStyle = accentHex;
    ctx.font = "bold 18px sans-serif";
    ctx.fillText(title, 26, 37);

    // Chart bars
    const bars = [70, 120, 95, 155, 135, 180, 165, 200];
    bars.forEach((h, i) => {
      ctx.fillStyle = i % 2 === 0 ? accentHex : "#38bdf8";
      ctx.fillRect(34 + i * 34, 240 - h, 22, h);
    });

    // Right cards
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
    ctx.fillStyle = "#1c140d";
    ctx.fillRect(0, 0, 640, 160);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 624, 144);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "bold 62px sans-serif";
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
      grad.addColorStop(0, "#7dd3fc");
      grad.addColorStop(0.65, "#bae6fd");
      grad.addColorStop(1, "#f0f9ff");
    } else {
      grad.addColorStop(0, "#020617");
      grad.addColorStop(0.6, "#0f172a");
      grad.addColorStop(1, "#1e1b4b");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 384);

    // Siluet gedung perkantoran kota di luar jendela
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
      ctx.fillStyle = isDay ? "#94a3b8" : "#1e293b";
      ctx.fillRect(b.x, 384 - b.h, b.w, b.h);
      ctx.fillStyle = isDay ? "rgba(255,255,255,0.45)" : "rgba(251,191,36,0.55)";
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
        .select("is_approved, expires_at, last_free_office_at")
        .eq("user_id", user.id)
        .maybeSingle();

      const validPaid =
        access?.is_approved &&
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
    if (activeState === "fun") return "🎮 Rekreasi & Hiburan";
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
      setActiveZoneLabel("🎮 Arena Hiburan, Biliar & Mini Cinema");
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

  // === MESIN RENDERING WEBGL 3D REALISTIS (INTERIOR KORPORAT SUNGGUHAN) ===
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 700;
    const height = container.clientHeight || 620;

    const scene = new THREE.Scene();
    const bgHex = isDay ? 0xdbeafe : 0x050814;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, isDay ? 0.0055 : 0.011);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 160);
    camera.position.set(0, 21.5, 25.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDay ? 1.12 : 1.02;
    container.replaceChildren(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.12;
    controls.minDistance = 5.0;
    controls.maxDistance = 42;
    controls.target.set(0, 0.8, 2.8);
    controlsRef.current = controls;

    // Pencahayaan Realistis Ruangan & Sinar Matahari Jendela
    const hemiLight = new THREE.HemisphereLight(
      isDay ? 0xfffbeb : 0xcbd5e1,
      isDay ? 0xd6c7b2 : 0x0f172a,
      isDay ? 1.35 : 0.95
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(
      isDay ? 0xfff7ed : 0x93c5fd,
      isDay ? 2.1 : 1.15
    );
    sunLight.position.set(18, 28, 16);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // Lampu Gantung Hangat di Tiap Zona Kantor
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
      const pLight = new THREE.PointLight(lcol, isDay ? 0.85 : 1.75, 11);
      pLight.position.set(lx, ly, lz);
      scene.add(pLight);

      // Kap Lampu Gantung Realistis
      const cord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6),
        new THREE.MeshStandardMaterial({ color: 0x1e293b })
      );
      cord.position.set(lx, ly + 0.45, lz);
      scene.add(cord);

      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.24, 16, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          side: THREE.DoubleSide,
          metalness: 0.7,
        })
      );
      shade.position.set(lx, ly + 0.1, lz);
      scene.add(shade);
    });

    // Tekstur Lantai & Properti
    const oakWoodTex = createWoodParquetTexture(
      isDay ? "#c99b6b" : "#5c3d24",
      isDay ? "#b88655" : "#4a301b",
      10,
      10
    );
    const warmLoungeWoodTex = createWoodParquetTexture(
      isDay ? "#a67549" : "#4a2e18",
      isDay ? "#916239" : "#3a2210",
      6,
      6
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
    const brandTex = createBrandSignTexture("KAU TOWER HQ");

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
        emissiveIntensity: opts?.emissive ? (isDay ? 0.25 : 0.42) : 0,
        transparent: (opts?.opacity ?? 1) < 1,
        opacity: opts?.opacity ?? 1,
        metalness: opts?.metalness ?? 0.18,
        roughness: opts?.roughness ?? 0.62,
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

    // Helper Meja Kerja Modern + Kursi Ergonomis + Dual Monitor Menyala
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

      // Daun Meja Kayu Oak
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.1, 1.2),
        new THREE.MeshStandardMaterial({ color: 0x854d27, roughness: 0.45 })
      );
      top.position.y = 0.82;
      top.castShadow = true;
      top.receiveShadow = true;
      top.userData = { zoneId };
      roomFloorMeshes.push(top);
      ws.add(top);

      // Kaki Besi Hitam
      const legMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.7,
        roughness: 0.3,
      });
      [
        [-1.15, -0.48],
        [1.15, -0.48],
        [-1.15, 0.48],
        [1.15, 0.48],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.8, 0.08),
          legMat
        );
        leg.position.set(lx, 0.4, lz);
        ws.add(leg);
      });

      // Dual Monitor Menyala dengan UI Grafik
      const scrTex = createMonitorDashboardTexture(accentHex, screenTitle);
      const scrMat = new THREE.MeshBasicMaterial({ map: scrTex });
      const bezelMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.3,
      });

      [-0.56, 0.56].forEach((mx, mIdx) => {
        const stand = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.28, 0.12),
          legMat
        );
        stand.position.set(mx, 0.98, -0.32);
        ws.add(stand);

        const monitor = new THREE.Mesh(
          new THREE.BoxGeometry(1.02, 0.62, 0.06),
          [bezelMat, bezelMat, bezelMat, bezelMat, scrMat, bezelMat]
        );
        monitor.position.set(mx, 1.32, -0.28);
        monitor.rotation.y = mIdx === 0 ? 0.14 : -0.14;
        ws.add(monitor);
      });

      // Keyboard & Cangkir Kopi
      const kb = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.03, 0.22),
        bezelMat
      );
      kb.position.set(0, 0.88, 0.15);
      ws.add(kb);

      const mug = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.06, 0.14, 12),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc })
      );
      mug.position.set(0.95, 0.94, 0.22);
      ws.add(mug);

      // Kursi Kerja Ergonomis di belakang meja
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.1, 0.64),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
      );
      seat.position.set(0, 0.52, 0.78);
      ws.add(seat);

      const back = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.76, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
      );
      back.position.set(0, 0.92, 1.06);
      ws.add(back);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.45, 8),
        legMat
      );
      pole.position.set(0, 0.28, 0.78);
      ws.add(pole);

      scene.add(ws);
    }

    // Helper Tanaman Hias Indoor Monstera Realistis
    function buildIndoorPlant(px: number, pz: number) {
      const plant = new THREE.Group();
      plant.position.set(px, 0.12, pz);

      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.28, 0.52, 16),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
      );
      pot.position.y = 0.26;
      pot.castShadow = true;
      plant.add(pot);

      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16),
        new THREE.MeshStandardMaterial({ color: 0x3f2e21 })
      );
      soil.position.y = 0.5;
      plant.add(soil);

      const leafMat = new THREE.MeshStandardMaterial({
        color: 0x15803d,
        roughness: 0.55,
      });
      for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2;
        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.26, 10, 8),
          leafMat
        );
        leaf.scale.set(1.2, 0.35, 0.75);
        leaf.position.set(
          Math.cos(angle) * 0.26,
          0.72 + (i % 3) * 0.16,
          Math.sin(angle) * 0.26
        );
        leaf.rotation.y = -angle;
        leaf.rotation.z = 0.45;
        leaf.castShadow = true;
        plant.add(leaf);
      }

      scene.add(plant);
    }

    // Fondasi Utama & Lantai Parket Kayu Realistis
    createBox(26.8, 0.75, 25.2, isDay ? 0x94a3b8 : 0x090d16, 0, -0.38, 3.0, {
      metalness: 0.35,
    });
    createBox(26.0, 0.12, 24.4, 0xffffff, 0, 0.06, 3.0, {
      map: oakWoodTex,
      roughness: 0.42,
    });

    // Lis Arsitektur Gedung
    createBox(26.2, 0.2, 0.2, 0x334155, 0, 0.14, -9.15);
    createBox(26.2, 0.2, 0.2, 0x334155, 0, 0.14, 15.15);
    createBox(0.2, 0.2, 24.4, 0x334155, -12.95, 0.14, 3.0);
    createBox(0.2, 0.2, 24.4, 0x334155, 12.95, 0.14, 3.0);

    // Dinding Luar Gedung + Panorama Jendela Kaca Tinggi
    const wallColor = isDay ? 0xf8fafc : 0x1e293b;
    createBox(26.2, 3.8, 0.35, wallColor, 0, 1.9, -9.1);
    createBox(0.35, 3.8, 24.4, wallColor, -12.9, 1.9, 3.0);
    createBox(0.35, 3.8, 24.4, wallColor, 12.9, 1.9, 3.0);

    // Panel Pemandangan Kota & Langit di Jendela Belakang & Samping
    [-8.5, 0, 8.5].forEach((wx) => {
      createBox(7.2, 2.35, 0.08, 0xffffff, wx, 2.05, -8.88, {
        map: skylineTex,
        emissive: isDay ? 0x38bdf8 : 0x1e3a8a,
      });
      // Kusen Aluminium Hitam Jendela
      createBox(7.3, 0.1, 0.14, 0x1e293b, wx, 3.22, -8.86);
      createBox(7.3, 0.1, 0.14, 0x1e293b, wx, 0.88, -8.86);
      createBox(0.08, 2.35, 0.14, 0x1e293b, wx - 2.4, 2.05, -8.86);
      createBox(0.08, 2.35, 0.14, 0x1e293b, wx + 2.4, 2.05, -8.86);
    });

    // Jendela Samping Kiri & Kanan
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

    // Partisi Kaca Berbingkai Aluminium Hitam Antar Ruangan
    const glassTint = isDay ? 0xbae6fd : 0x475569;
    [
      [-4.3, -5.0, 0.12, 2.7, 7.6],
      [4.3, -5.0, 0.12, 2.7, 7.6],
      [-6.2, 5.4, 0.12, 2.5, 8.8],
      [0.2, 5.4, 0.12, 2.3, 8.8],
      [6.2, 5.4, 0.12, 2.5, 8.8],
    ].forEach(([gx, gz, gw, gh, gd]) => {
      createBox(gw, gh, gd, glassTint, gx, gh / 2, gz, {
        opacity: 0.32,
        metalness: 0.4,
        roughness: 0.1,
      });
      // Bingkai atas & bawah kaca
      createBox(gw + 0.06, 0.08, gd, 0x1e293b, gx, gh, gz);
      createBox(gw + 0.06, 0.08, gd, 0x1e293b, gx, 0.14, gz);
    });

    // Dinding Sekat Koridor Tengah
    const midWall = isDay ? 0xf1f5f9 : 0x263248;
    createBox(9.5, 2.4, 0.22, midWall, -8.1, 1.2, 0.4);
    createBox(9.5, 2.4, 0.22, midWall, 8.1, 1.2, 0.4);
    createBox(9.6, 2.1, 0.22, midWall, -7.8, 1.05, 10.1);
    createBox(9.6, 2.1, 0.22, midWall, 7.8, 1.05, 10.1);
    createBox(0.22, 2.6, 4.8, 0x059669, 0.4, 1.3, 12.6, { opacity: 0.45 });

    // Tanaman Hias Monstera di Sudut Kantor
    [
      [-11.8, -0.5],
      [11.8, -0.5],
      [-5.6, 1.2],
      [5.6, 1.2],
      [-12.0, 10.7],
      [12.0, 10.7],
    ].forEach(([px, pz]) => buildIndoorPlant(px, pz));

    // === ZONA 1: EXECUTIVE COMMAND & BRIEFING (KAU) ===
    createBox(7.8, 0.08, 7.2, 0xffffff, -8.5, 0.13, -5.1, {
      map: warmLoungeWoodTex,
      zoneId: "kau",
    });
    // Dinding Kayu Aksentuasi + Logo KAU TOWER HQ
    createBox(4.4, 2.4, 0.14, 0x451a03, -8.5, 1.5, -8.78, { zoneId: "kau" });
    createBox(3.4, 0.85, 0.16, 0xffffff, -8.5, 2.1, -8.7, {
      map: brandTex,
      emissive: 0xd97706,
      zoneId: "kau",
    });
    buildWorkstation(-8.5, -6.5, 0, "#fbbf24", "KAU COMMAND HQ", "kau");

    // === ZONA 2: CORE SERVER & DEV LAB (KAMI) ===
    createBox(7.8, 0.08, 7.2, 0xffffff, 0, 0.13, -5.1, {
      map: oakWoodTex,
      zoneId: "kami",
    });
    // Rak Server Kaca & LED
    createBox(1.1, 2.7, 1.1, 0x0f172a, -2.7, 1.4, -7.6, { zoneId: "kami" });
    createBox(1.1, 2.7, 1.1, 0x0f172a, 2.7, 1.4, -7.6, { zoneId: "kami" });
    const serverLed1 = createBox(0.8, 0.14, 0.08, 0x22d3ee, -2.7, 2.1, -7.02, {
      emissive: 0x06b6d4,
    });
    const serverLed2 = createBox(0.8, 0.14, 0.08, 0x34d399, 2.7, 2.1, -7.02, {
      emissive: 0x10b981,
    });
    buildWorkstation(0, -6.5, 0, "#22d3ee", "KAU-CORE API & DB", "kami");

    // === ZONA 3: STUDIO ANIMASI & KREATIF (DIA) ===
    createBox(7.8, 0.08, 7.2, 0xffffff, 8.5, 0.13, -5.1, {
      map: oakWoodTex,
      zoneId: "dia",
    });
    buildWorkstation(8.5, -6.5, 0, "#f472b6", "STUDIO RENDER 9:16", "dia");
    // Backdrop Green Screen Studio Nyata + Ring Light
    createBox(2.8, 2.1, 0.12, 0x16a34a, 10.6, 1.15, -7.6, {
      emissive: 0x15803d,
      zoneId: "dia",
    });
    createBox(0.1, 2.0, 0.1, 0x334155, 10.6, 1.05, -5.8);
    const ringGeo = new THREE.TorusGeometry(0.42, 0.07, 12, 24);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfdf2f8,
      emissiveIntensity: 0.95,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(10.6, 2.15, -5.8);
    scene.add(ringMesh);

    // === ZONA 4: PERFORMANCE ADS WAR-ROOM (KAMU) ===
    createBox(5.8, 0.08, 8.2, 0xffffff, -9.5, 0.13, 5.5, {
      map: oakWoodTex,
      zoneId: "kamu",
    });
    buildWorkstation(-9.5, 3.6, 0, "#34d399", "FB PRO & ADS TRAFFIC", "kamu");

    // === ZONA 5: SKY VIP LOUNGE & SOFA ===
    createBox(5.6, 0.08, 8.2, 0xffffff, -3.0, 0.13, 5.5, {
      map: warmLoungeWoodTex,
      zoneId: "lounge",
    });
    // Karpet Ruang Tamu Hangat
    createBox(4.2, 0.04, 4.4, isDay ? 0xfef3c7 : 0x78350f, -3.0, 0.18, 4.4, {
      zoneId: "lounge",
    });
    // Sofa Kulit L-Shape
    createBox(3.6, 0.55, 1.05, 0x7c2d12, -3.0, 0.42, 2.8, { zoneId: "lounge" });
    createBox(3.6, 0.65, 0.3, 0x5c1d0c, -3.0, 0.95, 2.42, { zoneId: "lounge" });
    createBox(1.05, 0.55, 2.6, 0x7c2d12, -4.4, 0.42, 4.4, { zoneId: "lounge" });
    // Meja Kopi & Mesin Espresso
    createBox(1.7, 0.42, 1.0, 0xd97706, -2.6, 0.36, 4.5, { zoneId: "lounge" });
    createBox(0.65, 0.6, 0.55, 0xe2e8f0, -2.6, 0.85, 4.5, {
      metalness: 0.85,
      zoneId: "lounge",
    });

    // === ZONA 6: ARENA HIBURAN & BILIAR ===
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

    // === ZONA 7: DATA OBSERVATORY (SAYA) ===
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

    // === ZONA 8: PANTRY, KITCHENETTE & RUANG MAKAN ===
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

    // === ZONA 9: MUSHOLLA & RUANG IBADAH HENING ===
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
      { text: "🎮 Hiburan", pos: [3.2, 0.35, 9.0], color: "#d946ef" },
      { text: "📊 Ruang Saya", pos: [9.5, 0.35, 9.0], color: "#8b5cf6" },
      { text: "🍽️ Pantry & Makan", pos: [-7.2, 0.35, 14.7], color: "#eab308" },
      { text: "🕌 Musholla", pos: [6.4, 0.35, 14.7], color: "#10b981" },
    ];
    roomSigns.forEach((rs) => {
      const sign = makeNameBadgeSprite(rs.text, rs.color, isDay);
      sign.scale.set(2.05, 0.5, 1);
      sign.position.set(...rs.pos);
      scene.add(sign);
    });

    // === KARAKTER MANUSIAWI BERBUSANA KERJA NYATA ===
    const characterGroups: Record<
      StaffId,
      {
        group: THREE.Group;
        torso: THREE.Group;
        leftLeg: THREE.Mesh;
        rightLeg: THREE.Mesh;
        leftArm: THREE.Group;
        rightArm: THREE.Group;
        ring: THREE.Mesh;
        targetPos: THREE.Vector3;
      }
    > = {} as Record<
      StaffId,
      {
        group: THREE.Group;
        torso: THREE.Group;
        leftLeg: THREE.Mesh;
        rightLeg: THREE.Mesh;
        leftArm: THREE.Group;
        rightArm: THREE.Group;
        ring: THREE.Mesh;
        targetPos: THREE.Vector3;
      }
    >;

    const staffHitMeshes: THREE.Object3D[] = [];

    STAFF_3D.forEach((st) => {
      const group = new THREE.Group();
      group.userData = { staffId: st.id };

      const pantsMat = new THREE.MeshStandardMaterial({
        color: st.pantsColor,
        roughness: 0.65,
      });
      const shoeMat = new THREE.MeshStandardMaterial({
        color: 0x090d16,
        roughness: 0.35,
      });
      const suitMat = new THREE.MeshStandardMaterial({
        color: st.suitColor,
        roughness: 0.48,
      });
      const shirtMat = new THREE.MeshStandardMaterial({
        color: st.shirtColor,
        roughness: 0.5,
      });
      const skinMat = new THREE.MeshStandardMaterial({
        color: st.skinColor,
        roughness: 0.52,
      });

      // Kaki Kiri & Kanan + Sepatu Pantofel
      const legGeo = new THREE.CapsuleGeometry(0.11, 0.46, 6, 10);
      const leftLeg = new THREE.Mesh(legGeo, pantsMat);
      leftLeg.position.set(-0.16, 0.42, 0);
      leftLeg.castShadow = true;
      group.add(leftLeg);

      const rightLeg = new THREE.Mesh(legGeo, pantsMat);
      rightLeg.position.set(0.16, 0.42, 0);
      rightLeg.castShadow = true;
      group.add(rightLeg);

      const shoeGeo = new THREE.BoxGeometry(0.18, 0.1, 0.3);
      const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
      leftShoe.position.set(0, -0.28, 0.05);
      leftLeg.add(leftShoe);

      const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
      rightShoe.position.set(0, -0.28, 0.05);
      rightLeg.add(rightShoe);

      // Badan (Jas/Blazer Kerja + Kemeja Dalam)
      const torso = new THREE.Group();
      torso.position.y = 1.05;
      group.add(torso);

      const jacket = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.68, 0.32),
        suitMat
      );
      jacket.castShadow = true;
      jacket.userData = { staffId: st.id };
      torso.add(jacket);
      staffHitMeshes.push(jacket);

      const shirtFront = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.62, 0.34),
        shirtMat
      );
      torso.add(shirtFront);

      // Lengan Kiri & Kanan (Bahu Jas + Tangan)
      function buildArm(sideX: number) {
        const armPivot = new THREE.Group();
        armPivot.position.set(sideX, 0.26, 0);
        const sleeve = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.095, 0.42, 6, 10),
          suitMat
        );
        sleeve.position.y = -0.22;
        sleeve.castShadow = true;
        armPivot.add(sleeve);

        const hand = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 10, 10),
          skinMat
        );
        hand.position.y = -0.48;
        armPivot.add(hand);
        return armPivot;
      }

      const leftArm = buildArm(-0.37);
      const rightArm = buildArm(0.37);
      torso.add(leftArm);
      torso.add(rightArm);

      // Leher & Kepala Manusiawi + Rambut Bervolume
      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.11, 0.14, 12),
        skinMat
      );
      neck.position.y = 0.4;
      torso.add(neck);

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 20, 20),
        skinMat
      );
      head.position.y = 0.64;
      head.castShadow = true;
      head.userData = { staffId: st.id };
      torso.add(head);
      staffHitMeshes.push(head);

      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(
          0.275,
          18,
          14,
          0,
          Math.PI * 2,
          0,
          Math.PI * 0.56
        ),
        new THREE.MeshStandardMaterial({ color: st.hairColor, roughness: 0.75 })
      );
      hair.position.y = 0.67;
      hair.rotation.x = -0.15;
      torso.add(hair);

      // Penanda Lantai Tipis & Elegan
      const ringGeo = new THREE.RingGeometry(0.46, 0.58, 32);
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

      const label = makeNameBadgeSprite(
        `${st.accessory} ${st.name}`,
        st.badgeHex,
        isDay
      );
      label.position.y = 2.42;
      group.add(label);

      group.position.set(st.workDeskPos[0], 0, st.workDeskPos[1]);
      scene.add(group);

      characterGroups[st.id] = {
        group,
        torso,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        ring,
        targetPos: new THREE.Vector3(st.workDeskPos[0], 0, st.workDeskPos[1]),
      };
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

    function animate() {
      frameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      holoMesh.rotation.y = elapsed * 1.4;
      holoMesh.position.y = 2.25 + Math.sin(elapsed * 2.2) * 0.12;
      ringMesh.rotation.y = Math.sin(elapsed * 1.2) * 0.35;
      serverLed1.visible = Math.floor(elapsed * 3) % 2 === 0;
      serverLed2.visible = Math.floor(elapsed * 2.3) % 2 === 0;

      ballWhite.position.x = 2.6 + Math.sin(elapsed * 1.8) * 0.45;
      ballRed.position.x = 3.5 + Math.cos(elapsed * 1.5) * 0.35;
      ballYellow.position.z = 3.4 + Math.sin(elapsed * 2.1) * 0.32;

      const currentMode = activeStateRef.current;
      const focusedStaffId = activeBubbleIdRef.current;

      STAFF_3D.forEach((st, idx) => {
        const entry = characterGroups[st.id];
        if (!entry) return;

        const isInteracting = st.id === focusedStaffId;

        if (isInteracting) {
          entry.group.position.y = 0;
          entry.leftLeg.rotation.x = 0;
          entry.rightLeg.rotation.x = 0;
          entry.torso.rotation.z = Math.sin(elapsed * 3.5) * 0.03;
          entry.leftArm.rotation.x = -0.35 + Math.sin(elapsed * 5) * 0.2;
          entry.rightArm.rotation.x = -0.55 - Math.sin(elapsed * 5) * 0.25;
          const lookAngle = Math.atan2(
            camera.position.x - entry.group.position.x,
            camera.position.z - entry.group.position.z
          );
          entry.group.rotation.y +=
            (lookAngle - entry.group.rotation.y) * 0.14;
          entry.ring.scale.set(1.22, 1.22, 1);
          return;
        }

        let tx = st.workDeskPos[0];
        let tz = st.workDeskPos[1];

        if (currentMode === "briefing") {
          [tx, tz] = st.briefingPos;
        } else if (currentMode === "musholla") {
          [tx, tz] = st.mushollaPos;
        } else if (currentMode === "pantry") {
          const step =
            Math.floor((elapsed + idx * 1.7) / 5.5) % st.pantryPatrol.length;
          [tx, tz] = st.pantryPatrol[step];
        } else if (currentMode === "ishoma") {
          if (idx % 2 === 0) {
            [tx, tz] = st.mushollaPos;
          } else {
            const step =
              Math.floor((elapsed + idx * 1.7) / 5.5) % st.pantryPatrol.length;
            [tx, tz] = st.pantryPatrol[step];
          }
        } else if (currentMode === "lounge") {
          const step =
            Math.floor((elapsed + idx * 1.5) / 5.0) % st.loungePatrol.length;
          [tx, tz] = st.loungePatrol[step];
        } else if (currentMode === "fun") {
          const step =
            Math.floor((elapsed + idx * 1.4) / 4.2) % st.funPatrol.length;
          [tx, tz] = st.funPatrol[step];
        } else {
          const step =
            Math.floor((elapsed + idx * 2.1) / 5.6) % st.workPatrol.length;
          [tx, tz] = st.workPatrol[step];
        }

        entry.targetPos.set(tx, 0, tz);

        const dx = entry.targetPos.x - entry.group.position.x;
        const dz = entry.targetPos.z - entry.group.position.z;
        const dist = Math.hypot(dx, dz);

        entry.group.position.x += dx * 0.028;
        entry.group.position.z += dz * 0.028;

        if (dist > 0.1) {
          // Langkah kaki manusiawi + ayunan lengan berlawanan
          const stride = Math.sin(elapsed * 7.5 + idx);
          entry.group.position.y = Math.abs(stride) * 0.05;
          entry.leftLeg.rotation.x = stride * 0.48;
          entry.rightLeg.rotation.x = -stride * 0.48;
          entry.leftArm.rotation.x = -stride * 0.38;
          entry.rightArm.rotation.x = stride * 0.38;
          entry.torso.rotation.z = stride * 0.04;
          const targetAngle = Math.atan2(dx, dz);
          entry.group.rotation.y +=
            (targetAngle - entry.group.rotation.y) * 0.12;
        } else {
          entry.leftLeg.rotation.x *= 0.82;
          entry.rightLeg.rotation.x *= 0.82;
          entry.torso.rotation.z *= 0.85;

          if (currentMode === "musholla" || (currentMode === "ishoma" && idx % 2 === 0)) {
            entry.group.position.y = -0.14;
            entry.group.rotation.y = Math.PI / 2;
            entry.leftArm.rotation.x = -0.58;
            entry.rightArm.rotation.x = -0.58;
          } else if (currentMode === "briefing") {
            entry.group.position.y = 0;
            entry.group.rotation.y =
              st.id === "kau" ? 0.2 : Math.PI + Math.sin(elapsed * 1.3 + idx) * 0.15;
            entry.leftArm.rotation.x = -0.2 + Math.sin(elapsed * 2.5 + idx) * 0.1;
            entry.rightArm.rotation.x = -0.45 - Math.sin(elapsed * 2.5 + idx) * 0.18;
          } else if (currentMode === "pantry" || currentMode === "lounge" || currentMode === "ishoma") {
            entry.group.position.y = 0;
            entry.group.rotation.y = Math.sin(elapsed * 1.2 + idx) * 0.45;
            entry.rightArm.rotation.x = -0.78 + Math.sin(elapsed * 2.2 + idx) * 0.18;
            entry.leftArm.rotation.x = -0.12;
          } else if (currentMode === "fun") {
            entry.group.position.y = Math.abs(Math.sin(elapsed * 3.8 + idx)) * 0.1;
            entry.group.rotation.y = Math.sin(elapsed * 2.0 + idx) * 0.4;
            entry.leftArm.rotation.x = Math.sin(elapsed * 4 + idx) * 0.35;
            entry.rightArm.rotation.x = -Math.sin(elapsed * 4 + idx) * 0.35;
          } else {
            // Duduk mengetik fokus menghadap dual-monitor
            entry.group.position.y = -0.16;
            entry.leftLeg.rotation.x = -1.15;
            entry.rightLeg.rotation.x = -1.15;
            entry.group.rotation.y = Math.PI;
            entry.leftArm.rotation.x = -0.82 + Math.sin(elapsed * 15 + idx) * 0.1;
            entry.rightArm.rotation.x = -0.82 - Math.sin(elapsed * 15 + idx) * 0.1;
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
        headWorldVec.set(g.position.x, g.position.y + 2.75, g.position.z);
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
      const res = await fetch("/api/office-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          staffId: staff.id,
          message: q,
          history: [],
        }),
      });
      const data = await res.json();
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
            const res = await fetch("/api/office-chat", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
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
              text: data.reply || st.quickReplies[0],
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

            <select
              value={mode}
              onChange={(e) => {
                const nextMode = e.target.value as OfficeActivityMode;
                setMode(nextMode);
                if (nextMode === "pantry") enterZoneDirectly("pantry");
                else if (nextMode === "musholla") enterZoneDirectly("musholla");
                else if (nextMode === "lounge") enterZoneDirectly("lounge");
                else if (nextMode === "fun") enterZoneDirectly("fun");
                else if (nextMode === "briefing") enterZoneDirectly("kau");
                else resetWholeBuilding();
              }}
              className="rounded-xl border border-amber-400/40 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-amber-200 focus:border-amber-400 focus:outline-none"
              title="Pilih Jadwal atau Simulasi Aktivitas Kantor"
            >
              <option value="auto">🕒 Jadwal Otomatis WIB</option>
              <option value="briefing">🤝 Morning Briefing Tim</option>
              <option value="work">💼 Jam Kerja Fokus (Meja)</option>
              <option value="ishoma">🕌🍽️ Ishoma (Musholla &amp; Pantry)</option>
              <option value="pantry">🍽️ Break Makan / Kopi (Pantry)</option>
              <option value="musholla">🕌 Ibadah di Musholla</option>
              <option value="lounge">☕ Coffee Break (Sky Lounge)</option>
              <option value="fun">🎮 Jam Hiburan Malam</option>
            </select>

            <button
              type="button"
              onClick={() => setShowJuknisModal(true)}
              className="rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              📜 Buku Juknis &amp; SOP
            </button>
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

            <div className="absolute right-3.5 top-3.5 z-20 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 text-right text-[11px] backdrop-blur">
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
                    className="rounded-full border border-fuchsia-500/35 bg-fuchsia-500/10 px-3 py-1 text-[11px] text-fuchsia-200 transition hover:bg-fuchsia-500/20 disabled:opacity-50"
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
                    className="rounded-full border border-fuchsia-500/35 bg-fuchsia-500/10 px-3 py-1 text-[11px] text-fuchsia-200 transition hover:bg-fuchsia-500/20 disabled:opacity-50"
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
