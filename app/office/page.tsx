"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { supabasePublic as supabase } from "../../src/lib/supabase";

type StaffId = "kau" | "kami" | "dia" | "kamu" | "saya";
type OfficeMode = "auto" | "work" | "lounge" | "fun";

interface Staff3D {
  id: StaffId;
  name: string;
  role: string;
  division: string;
  roomTitle: string;
  hexColor: number;
  suitClass: string;
  accessory: string;
  funIcon: string;
  workPos: [number, number];
  loungePos: [number, number];
  funPos: [number, number];
  camFocus: [number, number, number];
  workStatus: string;
  loungeStatus: string;
  funStatus: string;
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
    hexColor: 0xfbbf24,
    suitClass: "from-amber-400 to-amber-600",
    accessory: "👔",
    funIcon: "⛳",
    workPos: [-8.5, -5.5],
    loungePos: [-2.8, 4.8],
    funPos: [3.2, 4.6],
    camFocus: [-8.5, 1.2, -5.5],
    workStatus: "Memimpin koordinasi seluruh divisi dari meja direktur",
    loungeStatus: "Menikmati Espresso sambil meninjau strategi besok",
    funStatus: "Santai mengawasi tim di Arena Hiburan & Biliar",
    greetingMorning: "Selamat pagi, MAS KU! Gedung 3D KAU Tower siap beroperasi penuh.",
    greetingDay: "Siang, MAS KU! Setiap kepala divisi aktif di ruangannya masing-masing.",
    greetingEvening: "Malam, MAS KU! Silakan tinjau ruangan kerja atau area hiburan tim.",
  },
  {
    id: "kami",
    name: "Kami",
    role: "Lead Engineer",
    division: "KAU-Core",
    roomTitle: "Core Server & Dev Lab",
    hexColor: 0x22d3ee,
    suitClass: "from-cyan-400 to-blue-600",
    accessory: "💻",
    funIcon: "🎮",
    workPos: [0, -5.5],
    loungePos: [-4.2, 6.2],
    funPos: [1.8, 6.0],
    camFocus: [0, 1.2, -5.5],
    workStatus: "Menjaga rak server, API Open Graph & trigger Supabase",
    loungeStatus: "Ngopi hitam di sofa kulit Lounge setelah deploy mulus",
    funStatus: "Mabar PS5 Racing Simulator di Arena Hiburan",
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
    hexColor: 0xf472b6,
    suitClass: "from-pink-400 to-rose-600",
    accessory: "🎨",
    funIcon: "🎤",
    workPos: [8.5, -5.5],
    loungePos: [-1.5, 6.2],
    funPos: [4.6, 6.0],
    camFocus: [8.5, 1.2, -5.5],
    workStatus: "Produksi konten FB Pro & visual katalog di bawah Ring-Light",
    loungeStatus: "Ngemil croissant & cari inspirasi segar di VIP Lounge",
    funStatus: "Karaoke lagu hits di panggung mini Arena Hiburan",
    greetingMorning: "Pagi MAS KU! Lampu studio sudah nyala, ide konten siap jalan!",
    greetingDay: "Siang, MAS KU! Baru selesai poles hook konten biar makin ramai klik.",
    greetingEvening: "Malam, MAS KU! Lagi cari mood segar biar besok makin kreatif.",
  },
  {
    id: "kamu",
    name: "Kamu",
    role: "Ads Specialist",
    division: "KAU-Ads",
    roomTitle: "Performance Ads War-Room",
    hexColor: 0x34d399,
    suitClass: "from-emerald-400 to-teal-600",
    accessory: "🚀",
    funIcon: "🎱",
    workPos: [-9.2, 5.8],
    loungePos: [-4.0, 7.8],
    funPos: [2.0, 7.7],
    camFocus: [-9.2, 1.2, 5.8],
    workStatus: "Mengkalibrasi target audiens & efisiensi CPC Meta Ads",
    loungeStatus: "Istirahat di sofa Lounge sambil pantau tren pasar",
    funStatus: "Tanding Biliar 8-Ball di meja hijau Arena Hiburan",
    greetingMorning: "Pagi MAS KU! War-Room iklan siap tancap gas kapan pun MAS KU mau.",
    greetingDay: "Siang, MAS KU! Struktur kampanye hemat budget sudah terkalibrasi.",
    greetingEvening: "Malam, MAS KU! Lagi santai sebentar sebelum baca performa malam.",
  },
  {
    id: "saya",
    name: "Saya",
    role: "Data & Conversion Analyst",
    division: "KAU-Pantau",
    roomTitle: "Data & Analytics Observatory",
    hexColor: 0xa78bfa,
    suitClass: "from-violet-400 to-purple-600",
    accessory: "📊",
    funIcon: "🍿",
    workPos: [9.2, 5.8],
    loungePos: [-1.7, 7.8],
    funPos: [4.4, 7.7],
    camFocus: [9.2, 1.2, 5.8],
    workStatus: "Membaca menara hologram klik per kanal (WA, FB, Katalog)",
    loungeStatus: "Menyeruput teh hangat di Espresso Bar Lounge",
    funStatus: "Nonton film pendek & musik santai di Mini Cinema",
    greetingMorning: "Pagi MAS KU! Hologram data klik di Observatory sudah sinkron penuh.",
    greetingDay: "Siang, MAS KU! Setiap klik masuk langsung menyala di menara data.",
    greetingEvening: "Malam, MAS KU! Rekap harian rapi dan sinkron 100% di semua tab.",
  },
];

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

function makeLabelSprite(text: string, borderHex = "#fbbf24") {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 84;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgba(5, 9, 20, 0.88)";
    ctx.beginPath();
    ctx.roundRect(10, 12, 300, 60, 28);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 28px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 160, 43);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.5, 0.66, 1);
  return sprite;
}

export default function WebGL3DOfficePage() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const desiredCamPosRef = useRef<THREE.Vector3 | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);

  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedId, setSelectedId] = useState<StaffId>("kau");
  const [mode, setMode] = useState<OfficeMode>("auto");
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

  const schedule = useMemo(() => getWibSchedule(now), [now]);
  const activeState: "work" | "lounge" | "fun" =
    mode === "auto" ? schedule.autoState : mode;

  const activeStateRef = useRef<"work" | "lounge" | "fun">(activeState);
  const selectedIdRef = useRef<StaffId>(selectedId);

  useEffect(() => {
    activeStateRef.current = activeState;
  }, [activeState]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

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

  function flyToRoom(staff: Staff3D) {
    setSelectedId(staff.id);
    if (activeStateRef.current === "fun") {
      desiredTargetRef.current = new THREE.Vector3(3.2, 1.0, 6.0);
      desiredCamPosRef.current = new THREE.Vector3(3.2, 9.5, 15.5);
    } else if (activeStateRef.current === "lounge") {
      desiredTargetRef.current = new THREE.Vector3(-2.8, 1.0, 6.0);
      desiredCamPosRef.current = new THREE.Vector3(-2.8, 9.5, 15.5);
    } else {
      const [fx, fy, fz] = staff.camFocus;
      desiredTargetRef.current = new THREE.Vector3(fx, fy, fz);
      desiredCamPosRef.current = new THREE.Vector3(fx * 0.9, 8.2, fz + 8.5);
    }
  }

  function flyToZone(zone: "lounge" | "fun") {
    setMode(zone);
    if (zone === "fun") {
      desiredTargetRef.current = new THREE.Vector3(3.2, 1.0, 6.2);
      desiredCamPosRef.current = new THREE.Vector3(3.2, 9.5, 16.0);
    } else {
      desiredTargetRef.current = new THREE.Vector3(-2.8, 1.0, 6.2);
      desiredCamPosRef.current = new THREE.Vector3(-2.8, 9.5, 16.0);
    }
  }

  function resetWholeBuilding() {
    desiredTargetRef.current = new THREE.Vector3(0, 0.8, 0.5);
    desiredCamPosRef.current = new THREE.Vector3(0, 19.5, 22.5);
  }

  // === MESIN RENDERING WEBGL 3D (THREE.JS) ===
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 700;
    const height = container.clientHeight || 560;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040712);
    scene.fog = new THREE.FogExp2(0x040712, 0.015);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    camera.position.set(0, 19.5, 22.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minDistance = 6;
    controls.maxDistance = 38;
    controls.target.set(0, 0.8, 0.5);
    controlsRef.current = controls;

    // Pencahayaan Gedung
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.15);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.5);
    dirLight.position.set(14, 24, 16);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    scene.add(dirLight);

    // Lampu Aksen tiap Zona
    const loungeLight = new THREE.PointLight(0xfb923c, 2.2, 12);
    loungeLight.position.set(-2.8, 4.2, 6.2);
    scene.add(loungeLight);

    const funLight = new THREE.PointLight(0xe879f9, 2.5, 13);
    funLight.position.set(3.2, 4.2, 6.2);
    scene.add(funLight);

    // Helper Bangun Kotak 3D
    function createBox(
      w: number,
      h: number,
      d: number,
      color: number,
      x: number,
      y: number,
      z: number,
      opts?: { emissive?: number; opacity?: number; metalness?: number; roughness?: number }
    ) {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: opts?.emissive ?? 0x000000,
        emissiveIntensity: opts?.emissive ? 0.45 : 0,
        transparent: (opts?.opacity ?? 1) < 1,
        opacity: opts?.opacity ?? 1,
        metalness: opts?.metalness ?? 0.25,
        roughness: opts?.roughness ?? 0.65,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    }

    // 1. PONDASI & LANTAI UTAMA GEDUNG KAU TOWER (26 x 19 meter)
    createBox(26.6, 0.7, 19.6, 0x0f172a, 0, -0.35, 0.5, { metalness: 0.5 });
    createBox(26.0, 0.12, 19.0, 0x162038, 0, 0.06, 0.5, { roughness: 0.4 });

    // Lis Emas Keliling Lantai
    createBox(26.2, 0.22, 0.2, 0xfbbf24, 0, 0.14, -8.95, { emissive: 0xd97706 });
    createBox(26.2, 0.22, 0.2, 0xfbbf24, 0, 0.14, 9.95, { emissive: 0xd97706 });
    createBox(0.2, 0.22, 19.0, 0xfbbf24, -12.95, 0.14, 0.5, { emissive: 0xd97706 });
    createBox(0.2, 0.22, 19.0, 0xfbbf24, 12.95, 0.14, 0.5, { emissive: 0xd97706 });

    // 2. DINDING LUAR GEDUNG TINGGI (Belakang & Samping dengan Kaca Panorama)
    createBox(26.2, 3.8, 0.35, 0x1e293b, 0, 1.9, -8.9);
    // Kaca Jendela Panorama Belakang
    createBox(7.2, 2.1, 0.42, 0x38bdf8, -8.5, 2.0, -8.9, {
      emissive: 0x0284c7,
      opacity: 0.45,
    });
    createBox(7.2, 2.1, 0.42, 0x38bdf8, 0, 2.0, -8.9, {
      emissive: 0x0284c7,
      opacity: 0.45,
    });
    createBox(7.2, 2.1, 0.42, 0x38bdf8, 8.5, 2.0, -8.9, {
      emissive: 0x0284c7,
      opacity: 0.45,
    });

    // Dinding Samping Kiri & Kanan Tinggi
    createBox(0.35, 3.8, 19.0, 0x1e293b, -12.9, 1.9, 0.5);
    createBox(0.35, 3.8, 19.0, 0x1e293b, 12.9, 1.9, 0.5);

    // 3. SEKAT KACA ANTAR RUANGAN (3 Ruangan Atas + 4 Zona Bawah)
    // Sekat Vertikal Baris Atas
    createBox(0.18, 2.8, 7.6, 0x64748b, -4.3, 1.4, -5.0, { opacity: 0.55 });
    createBox(0.18, 2.8, 7.6, 0x64748b, 4.3, 1.4, -5.0, { opacity: 0.55 });

    // Sekat Koridor Tengah (dengan Pintu Terbuka di Tengah)
    createBox(9.5, 2.4, 0.22, 0x334155, -8.1, 1.2, 0.4);
    createBox(9.5, 2.4, 0.22, 0x334155, 8.1, 1.2, 0.4);

    // Sekat Vertikal Baris Bawah
    createBox(0.18, 2.5, 8.8, 0x64748b, -6.2, 1.25, 5.4, { opacity: 0.55 });
    createBox(0.18, 2.2, 8.8, 0xfb923c, 0.2, 1.1, 5.4, { opacity: 0.4 });
    createBox(0.18, 2.5, 8.8, 0x64748b, 6.2, 1.25, 5.4, { opacity: 0.55 });

    // === 4. FURNITUR 3D DETAIL SETIAP RUANGAN ===

    // A. SUITE KAU (Kiri Atas: x = -8.5, z = -5.5)
    createBox(7.8, 0.08, 7.2, 0x451a03, -8.5, 0.14, -5.1); // Karpet hangat
    createBox(3.4, 0.9, 1.5, 0x78350f, -8.5, 0.5, -6.8); // Meja Direktur Mahoni
    createBox(3.6, 0.14, 1.7, 0xb45309, -8.5, 0.98, -6.8); // Top Meja
    createBox(1.3, 1.4, 0.3, 0x1e293b, -8.5, 1.3, -7.8); // Kursi Direktur
    createBox(4.2, 1.8, 0.15, 0xfbbf24, -8.5, 2.2, -8.65, { emissive: 0xd97706 }); // Wall Screen Emas

    // B. LAB KAMI (Tengah Atas: x = 0, z = -5.5)
    createBox(7.8, 0.08, 7.2, 0x083344, 0, 0.14, -5.1);
    // 2 Menara Rak Server Tinggi + LED
    createBox(1.1, 2.7, 1.1, 0x0f172a, -2.6, 1.4, -7.6);
    createBox(1.1, 2.7, 1.1, 0x0f172a, 2.6, 1.4, -7.6);
    const serverLed1 = createBox(0.8, 0.15, 0.08, 0x22d3ee, -2.6, 2.1, -7.02, {
      emissive: 0x06b6d4,
    });
    const serverLed2 = createBox(0.8, 0.15, 0.08, 0x34d399, 2.6, 2.1, -7.02, {
      emissive: 0x10b981,
    });
    createBox(3.2, 0.85, 1.4, 0x1e293b, 0, 0.48, -6.7); // Meja Dev
    createBox(2.2, 0.95, 0.12, 0x38bdf8, 0, 1.4, -7.1, { emissive: 0x0284c7 }); // Dual Monitor

    // C. STUDIO DIA (Kanan Atas: x = 8.5, z = -5.5)
    createBox(7.8, 0.08, 7.2, 0x500724, 8.5, 0.14, -5.1);
    createBox(3.0, 0.85, 1.4, 0x831843, 8.5, 0.48, -6.7); // Meja Konten
    createBox(2.8, 1.7, 0.15, 0xf472b6, 8.5, 2.1, -8.65, { emissive: 0xdb2777 }); // Papan Storyboard
    // Ring Light Berdiri
    createBox(0.14, 2.1, 0.14, 0x94a3b8, 10.6, 1.1, -6.5);
    const ringGeo = new THREE.TorusGeometry(0.45, 0.08, 12, 24);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xfdf2f8,
      emissive: 0xf472b6,
      emissiveIntensity: 0.9,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(10.6, 2.25, -6.5);
    scene.add(ringMesh);

    // D. WAR-ROOM KAMU (Kiri Bawah: x = -9.5, z = 5.6)
    createBox(5.8, 0.08, 8.2, 0x064e3b, -9.5, 0.14, 5.5);
    createBox(2.8, 0.85, 1.4, 0x065f46, -9.5, 0.48, 3.5); // Meja Ads
    createBox(3.4, 1.7, 0.15, 0x34d399, -9.5, 2.0, 1.2, { emissive: 0x059669 }); // Layar Grafik Ads

    // E. SKY VIP LOUNGE & ESPRESSO BAR (Tengah-Kiri Bawah: x = -3.0, z = 5.6)
    createBox(5.6, 0.08, 8.2, 0x431407, -3.0, 0.14, 5.5);
    // Sofa Kulit L-Shape Empuk
    createBox(3.8, 0.65, 1.1, 0x9a3412, -3.0, 0.38, 3.0);
    createBox(3.8, 0.7, 0.35, 0x7c2d12, -3.0, 0.95, 2.62);
    createBox(1.1, 0.65, 2.8, 0x9a3412, -4.6, 0.38, 4.7);
    // Meja Kopi & Mesin Espresso
    createBox(1.8, 0.45, 1.1, 0xd97706, -2.7, 0.28, 4.8);
    createBox(0.7, 0.65, 0.6, 0xe2e8f0, -2.7, 0.82, 4.8, { metalness: 0.8 });

    // F. ARENA HIBURAN & GAME ZONE (Tengah-Kanan Bawah: x = 3.2, z = 5.6)
    createBox(5.4, 0.08, 8.2, 0x3b0764, 3.2, 0.14, 5.5);
    // Meja Biliar 3D Berkarpet Hijau + Bingkai Kayu
    createBox(3.0, 0.75, 1.8, 0x78350f, 3.2, 0.42, 3.3);
    createBox(2.6, 0.1, 1.4, 0x16a34a, 3.2, 0.82, 3.3, { emissive: 0x15803d });
    // Bola-bola Biliar Mini
    createBox(0.14, 0.14, 0.14, 0xffffff, 2.6, 0.92, 3.3);
    createBox(0.14, 0.14, 0.14, 0xef4444, 3.5, 0.92, 3.2);
    createBox(0.14, 0.14, 0.14, 0xfacc15, 3.65, 0.92, 3.4);
    // Layar PS5 & Panggung Karaoke
    createBox(3.2, 1.6, 0.15, 0xd946ef, 3.2, 1.8, 1.1, { emissive: 0xa21caf });
    createBox(2.4, 0.25, 1.4, 0x581c87, 3.2, 0.2, 8.5); // Panggung Karaoke

    // G. OBSERVATORY SAYA (Kanan Bawah: x = 9.5, z = 5.6)
    createBox(5.8, 0.08, 8.2, 0x2e1065, 9.5, 0.14, 5.5);
    createBox(2.6, 0.85, 2.6, 0x4c1d95, 9.5, 0.48, 3.8); // Meja Analitik
    // Menara Hologram Ungu Berputar
    const holoGeo = new THREE.OctahedronGeometry(0.65, 0);
    const holoMat = new THREE.MeshStandardMaterial({
      color: 0xc4b5fd,
      emissive: 0x8b5cf6,
      emissiveIntensity: 0.95,
      wireframe: true,
    });
    const holoMesh = new THREE.Mesh(holoGeo, holoMat);
    holoMesh.position.set(9.5, 1.8, 3.8);
    scene.add(holoMesh);

    // === 5. KARAKTER 3D ANGGOTA KANTOR (Kau, Kami, Dia, Kamu, Saya) ===
    const characterGroups: Record<
      StaffId,
      {
        group: THREE.Group;
        ring: THREE.Mesh;
        targetPos: THREE.Vector3;
      }
    > = {} as Record<
      StaffId,
      { group: THREE.Group; ring: THREE.Mesh; targetPos: THREE.Vector3 }
    >;

    const clickableMeshes: THREE.Object3D[] = [];

    STAFF_3D.forEach((st) => {
      const group = new THREE.Group();
      group.userData = { staffId: st.id };

      // Badan / Jas Eksekutif
      const bodyGeo = new THREE.CylinderGeometry(0.36, 0.46, 1.15, 16);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: st.hexColor,
        roughness: 0.4,
        metalness: 0.2,
      });
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.72;
      body.castShadow = true;
      body.userData = { staffId: st.id };
      group.add(body);
      clickableMeshes.push(body);

      // Kepala
      const headGeo = new THREE.SphereGeometry(0.34, 20, 20);
      const headMat = new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        roughness: 0.5,
      });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 1.62;
      head.castShadow = true;
      head.userData = { staffId: st.id };
      group.add(head);
      clickableMeshes.push(head);

      // Rambut / Topi
      const hairGeo = new THREE.SphereGeometry(
        0.35,
        16,
        12,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.55
      );
      const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b });
      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.y = 1.65;
      group.add(hair);

      // Cincin Sorot di Lantai
      const ringGeo = new THREE.RingGeometry(0.55, 0.78, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: st.hexColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.16;
      group.add(ring);

      // Label Nama Mengambang
      const label = makeLabelSprite(
        `${st.accessory} ${st.name}`,
        `#${st.hexColor.toString(16).padStart(6, "0")}`
      );
      label.position.y = 2.45;
      group.add(label);

      const initCoords =
        activeStateRef.current === "fun"
          ? st.funPos
          : activeStateRef.current === "lounge"
          ? st.loungePos
          : st.workPos;
      group.position.set(initCoords[0], 0, initCoords[1]);
      scene.add(group);

      characterGroups[st.id] = {
        group,
        ring,
        targetPos: new THREE.Vector3(initCoords[0], 0, initCoords[1]),
      };
    });

    // Raycaster agar klik karakter 3D di layar langsung menyapa anggota tsb
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function handlePointerDown(event: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData?.staffId as StaffId | undefined;
        const found = STAFF_3D.find((s) => s.id === hitId);
        if (found) {
          flyToRoom(found);
        }
      }
    }

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);

    // Resize Observer
    function handleResize() {
      if (!container) return;
      const w = container.clientWidth || 700;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener("resize", handleResize);

    // Animation Loop 60 FPS
    let frameId = 0;
    const clock = new THREE.Clock();

    function animate() {
      frameId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Rotasi Hologram & Kedip LED Server
      holoMesh.rotation.y = elapsed * 1.4;
      holoMesh.position.y = 1.85 + Math.sin(elapsed * 2.5) * 0.14;
      serverLed1.visible = Math.floor(elapsed * 3) % 2 === 0;
      serverLed2.visible = Math.floor(elapsed * 2) % 2 === 0;

      // Update posisi & gerakan tiap karakter
      const currentMode = activeStateRef.current;
      const currentSelected = selectedIdRef.current;

      STAFF_3D.forEach((st, idx) => {
        const entry = characterGroups[st.id];
        if (!entry) return;

        const [tx, tz] =
          currentMode === "fun"
            ? st.funPos
            : currentMode === "lounge"
            ? st.loungePos
            : st.workPos;

        entry.targetPos.set(tx, 0, tz);
        entry.group.position.lerp(entry.targetPos, 0.045);

        // Animasi gerak sesuai mode
        if (currentMode === "fun") {
          entry.group.position.y = Math.abs(Math.sin(elapsed * 4.5 + idx)) * 0.32;
          entry.group.rotation.y = Math.sin(elapsed * 2.5 + idx) * 0.45;
        } else if (currentMode === "lounge") {
          entry.group.position.y = Math.sin(elapsed * 2.0 + idx) * 0.06;
          entry.group.rotation.y = Math.sin(elapsed * 1.2 + idx) * 0.25;
        } else {
          entry.group.position.y = Math.sin(elapsed * 3.0 + idx) * 0.05;
          entry.group.rotation.y = Math.PI; // Menghadap meja kerja
        }

        // Denyut cincin karakter terpilih
        const isSel = st.id === currentSelected;
        const pulse = isSel ? 1 + Math.sin(elapsed * 5) * 0.18 : 0.92;
        entry.ring.scale.set(pulse, pulse, 1);
      });

      // Transisi Kamera Halus jika user klik tombol ruangan
      if (desiredCamPosRef.current && desiredTargetRef.current) {
        camera.position.lerp(desiredCamPosRef.current, 0.07);
        controls.target.lerp(desiredTargetRef.current, 0.07);
        if (camera.position.distanceTo(desiredCamPosRef.current) < 0.2) {
          desiredCamPosRef.current = null;
          desiredTargetRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    }

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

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
                  KAU Tower — 3D WebGL Corporate HQ & Entertainment
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
                  WebGL 3D
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {schedule.timeText} • {schedule.label}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
                onClick={() => {
                  setMode("work");
                  resetWholeBuilding();
                }}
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
                onClick={() => flyToZone("lounge")}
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
                onClick={() => flyToZone("fun")}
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
        {/* KIRI (7 Kolom): Gedung 3D WebGL Interaktif */}
        <section className="space-y-4 lg:col-span-7">
          {/* Bar Panggil & Zoom Masuk Ruangan */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {STAFF_3D.map((st) => {
                const active = st.id === selectedId;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => flyToRoom(st)}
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

          {/* Canvas WebGL 3D */}
          <div className="relative h-[565px] w-full overflow-hidden rounded-3xl border border-amber-500/25 bg-[#040712] shadow-2xl">
            <div className="absolute left-3.5 top-3.5 z-20 flex items-center gap-2 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 text-[11px] backdrop-blur">
              <button
                type="button"
                onClick={resetWholeBuilding}
                className="rounded-lg border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                🏢 Seluruh Gedung
              </button>
              <span className="text-slate-400">
                Seret mouse 360° • Scroll Zoom • Klik Karakter
              </span>
            </div>

            <div className="absolute right-3.5 top-3.5 z-20 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 text-right text-[11px] backdrop-blur">
              <p className="font-semibold text-white">
                {activeState === "fun"
                  ? "🎮 Arena Hiburan & Biliar 3D"
                  : activeState === "lounge"
                  ? "☕ Sky VIP Lounge & Espresso Bar"
                  : "🏢 5 Ruangan Kerja Eksekutif"}
              </p>
              <p className="text-slate-400">7 Zona Gedung 3D Volumetrik</p>
            </div>

            {/* Tempat Render WebGL Three.js */}
            <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

            {/* Status Ruangan Bawah */}
            <div className="absolute bottom-3 left-3.5 right-3.5 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-4 py-2 text-xs backdrop-blur">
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

        {/* KANAN (5 Kolom): Panel Tegur Sapa & Interaksi Tatap Muka */}
        <section className="flex h-[630px] flex-col overflow-hidden rounded-3xl border border-amber-500/25 bg-slate-900/80 shadow-2xl lg:col-span-5">
          <div className="border-b border-slate-800 bg-slate-950/80 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${selectedStaff.suitClass} text-2xl shadow-lg`}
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
                  flyToZone("fun");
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