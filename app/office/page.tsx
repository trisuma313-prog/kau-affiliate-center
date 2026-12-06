"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { supabasePublic as supabase } from "../../src/lib/supabase";

type StaffId = "kau" | "kami" | "dia" | "kamu" | "saya";
type OfficeMode = "auto" | "work" | "lounge" | "fun";
type SceneLighting = "daylight" | "night";
type ZoneId = StaffId | "lounge" | "fun";
type MissionTrack = "all" | "fbpro" | "affiliate";

interface Staff3D {
  id: StaffId;
  name: string;
  role: string;
  division: string;
  roomTitle: string;
  hexColor: number;
  badgeHex: string;
  suitClass: string;
  accessory: string;
  workPos: [number, number];
  workPatrol: [number, number][];
  loungePos: [number, number];
  loungePatrol: [number, number][];
  funPos: [number, number];
  funPatrol: [number, number][];
  camFocus: [number, number, number];
  camPos: [number, number, number];
  workBubble: string;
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
    hexColor: 0xfbbf24,
    badgeHex: "#fbbf24",
    suitClass: "from-amber-400 to-amber-600",
    accessory: "👔",
    workPos: [-8.5, -5.2],
    workPatrol: [
      [-8.5, -5.4],
      [-10.2, -4.2],
      [-6.8, -4.0],
      [-8.5, -2.9],
    ],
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
    camPos: [-8.5, 7.6, 2.2],
    workBubble:
      "Halo MAS KU! Jalur monetisasi FB Pro Tri SuMa dan jalur penjualan produk KAU Center sudah berjalan di ruang chat terpisah.",
    loungeBubble:
      "Siang MAS KU! Lagi menyelaraskan jadwal produksi animasi edukasi dan evaluasi produk di Sky Lounge.",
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
    hexColor: 0x22d3ee,
    badgeHex: "#22d3ee",
    suitClass: "from-cyan-400 to-blue-600",
    accessory: "💻",
    workPos: [0, -5.2],
    workPatrol: [
      [0, -5.4],
      [-2.2, -6.1],
      [2.2, -6.1],
      [0, -3.5],
    ],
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
    camPos: [0, 7.6, 2.4],
    workBubble:
      "Halo MAS KU! Halaman /bio, /riset, /hiburan, dan jalur pelacakan produk /go/ aktif 100% tanpa error.",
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
    hexColor: 0xf472b6,
    badgeHex: "#f472b6",
    suitClass: "from-pink-400 to-rose-600",
    accessory: "🎨",
    workPos: [8.5, -5.2],
    workPatrol: [
      [8.5, -5.4],
      [10.1, -5.8],
      [6.9, -4.4],
      [8.8, -3.2],
    ],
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
    camPos: [8.5, 7.6, 2.2],
    workBubble:
      "Hai MAS KU! Studio siap produksi animasi edukasi murni untuk FB Pro Tri SuMa maupun konten promosi produk secara terpisah!",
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
    hexColor: 0x34d399,
    badgeHex: "#34d399",
    suitClass: "from-emerald-400 to-teal-600",
    accessory: "🚀",
    workPos: [-9.5, 5.4],
    workPatrol: [
      [-9.5, 4.8],
      [-10.9, 6.2],
      [-8.1, 6.4],
      [-9.5, 7.8],
    ],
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
    camPos: [-9.5, 7.8, 12.6],
    workBubble:
      "Siap MAS KU! Strategi organik FB Pro (8 postingan & 14 cerita tanpa link jualan) dipisah dari kampanye iklan produk!",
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
    hexColor: 0xa78bfa,
    badgeHex: "#a78bfa",
    suitClass: "from-violet-400 to-purple-600",
    accessory: "📊",
    workPos: [9.5, 5.4],
    workPatrol: [
      [9.5, 5.6],
      [10.9, 4.2],
      [8.1, 4.2],
      [9.5, 7.6],
    ],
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
    camPos: [9.5, 7.8, 12.6],
    workBubble:
      "Halo MAS KU! Saya memantau metrik pertumbuhan FB Pro dan metrik klik produk secara terpisah di Observatory.",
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
  const minute = String(wib.getMinutes()).padStart(2, "0");
  const timeText = `${String(hour).padStart(2, "0")}:${minute} WIB`;

  let autoState: "work" | "lounge" | "fun" = "work";
  let label = "Jam Kerja Produktif (5 Ruangan Aktif)";

  if (hour >= 5 && hour < 8) {
    autoState = "lounge";
    label = "Persiapan Pagi & Kopi di Sky Lounge";
  } else if (hour === 12) {
    autoState = "lounge";
    label = "Istirahat Makan Siang (Sky VIP Lounge)";
  } else if (hour === 15) {
    autoState = "lounge";
    label = "Coffee Break Sore (Espresso Bar)";
  } else if (hour >= 21 || hour < 5) {
    autoState = "fun";
    label = "Jam Hiburan & Rekreasi Malam";
  }

  return { timeText, autoState, label };
}

function makeNameBadgeSprite(text: string, borderHex: string, isDay: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = 300;
  canvas.height = 76;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = isDay
      ? "rgba(255, 255, 255, 0.96)"
      : "rgba(5, 9, 20, 0.9)";
    ctx.beginPath();
    ctx.roundRect(10, 10, 280, 56, 26);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    ctx.fillStyle = isDay ? "#0f172a" : "#f8fafc";
    ctx.font = "bold 26px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 150, 39);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.35, 0.6, 1);
  return sprite;
}

export default function WebGL3DOfficePage() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const desiredCamPosRef = useRef<THREE.Vector3 | null>(null);
  const desiredTargetRef = useRef<THREE.Vector3 | null>(null);

  const [now, setNow] = useState<Date | null>(null);
  const [mode, setMode] = useState<OfficeMode>("work");
  const [sceneLight, setSceneLight] = useState<SceneLighting>("daylight");
  const [activeZoneLabel, setActiveZoneLabel] = useState<string>(
    "Seluruh Gedung KAU Tower (7 Zona)"
  );

  // State Balon Obrolan 3D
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

  // State Pusat Komando dengan Ruang Chat Terpisah per Jalur Target + Tombol Salin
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
            label: "5 Divisi Patroli Aktif",
          },
    [now]
  );

  const activeState: "work" | "lounge" | "fun" =
    mode === "auto" ? schedule.autoState : mode;

  const activeBubbleStaffId = pinnedStaffId || hoveredStaffId;
  const activeBubbleStaff = useMemo(
    () => STAFF_3D.find((s) => s.id === activeBubbleStaffId) || null,
    [activeBubbleStaffId]
  );

  const activeStateRef = useRef<"work" | "lounge" | "fun">(activeState);
  const activeBubbleIdRef = useRef<StaffId | null>(activeBubbleStaffId);

  useEffect(() => {
    activeStateRef.current = activeState;
  }, [activeState]);

  useEffect(() => {
    activeBubbleIdRef.current = activeBubbleStaffId;
  }, [activeBubbleStaffId]);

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

  function enterZoneDirectly(zoneId: ZoneId) {
    if (zoneId === "lounge") {
      setMode("lounge");
      setActiveZoneLabel("☕ Sky VIP Lounge & Espresso Bar");
      desiredTargetRef.current = new THREE.Vector3(-2.8, 1.0, 6.2);
      desiredCamPosRef.current = new THREE.Vector3(-2.8, 7.6, 13.5);
      return;
    }
    if (zoneId === "fun") {
      setMode("fun");
      setActiveZoneLabel("🎮 Arena Hiburan, Biliar & Mini Cinema");
      desiredTargetRef.current = new THREE.Vector3(3.2, 1.0, 6.2);
      desiredCamPosRef.current = new THREE.Vector3(3.2, 7.6, 13.5);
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
    setActiveZoneLabel("🏢 Seluruh Gedung KAU Tower (7 Zona)");
    desiredTargetRef.current = new THREE.Vector3(0, 0.8, 0.5);
    desiredCamPosRef.current = new THREE.Vector3(0, 19.5, 22.5);
  }

  // === MESIN RENDERING WEBGL 3D ===
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 700;
    const height = container.clientHeight || 580;

    const scene = new THREE.Scene();
    const bgHex = isDay ? 0xbae6fd : 0x040712;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, isDay ? 0.008 : 0.015);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    camera.position.set(0, 19.5, 22.5);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.replaceChildren(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minDistance = 5.5;
    controls.maxDistance = 38;
    controls.target.set(0, 0.8, 0.5);
    controlsRef.current = controls;

    const hemiLight = new THREE.HemisphereLight(
      isDay ? 0xffffff : 0xdbeafe,
      isDay ? 0xe0f2fe : 0x0f172a,
      isDay ? 1.6 : 1.15
    );
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(
      isDay ? 0xfffef7 : 0xfffbeb,
      isDay ? 1.85 : 1.5
    );
    dirLight.position.set(14, 24, 16);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    scene.add(dirLight);

    const loungeLight = new THREE.PointLight(0xfb923c, isDay ? 1.2 : 2.2, 12);
    loungeLight.position.set(-2.8, 4.2, 6.2);
    scene.add(loungeLight);

    const funLight = new THREE.PointLight(0xe879f9, isDay ? 1.3 : 2.5, 13);
    funLight.position.set(3.2, 4.2, 6.2);
    scene.add(funLight);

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
      }
    ) {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: opts?.emissive ?? 0x000000,
        emissiveIntensity: opts?.emissive ? (isDay ? 0.32 : 0.45) : 0,
        transparent: (opts?.opacity ?? 1) < 1,
        opacity: opts?.opacity ?? 1,
        metalness: opts?.metalness ?? 0.25,
        roughness: opts?.roughness ?? 0.65,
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

    createBox(26.6, 0.7, 19.6, isDay ? 0xcbd5e1 : 0x0f172a, 0, -0.35, 0.5, { metalness: 0.3 });
    createBox(26.0, 0.12, 19.0, isDay ? 0xf8fafc : 0x162038, 0, 0.06, 0.5, { roughness: 0.35 });

    createBox(26.2, 0.22, 0.2, 0xfbbf24, 0, 0.14, -8.95, { emissive: 0xd97706 });
    createBox(26.2, 0.22, 0.2, 0xfbbf24, 0, 0.14, 9.95, { emissive: 0xd97706 });
    createBox(0.2, 0.22, 19.0, 0xfbbf24, -12.95, 0.14, 0.5, { emissive: 0xd97706 });
    createBox(0.2, 0.22, 19.0, 0xfbbf24, 12.95, 0.14, 0.5, { emissive: 0xd97706 });

    const wallColor = isDay ? 0xf1f5f9 : 0x1e293b;
    createBox(26.2, 3.8, 0.35, wallColor, 0, 1.9, -8.9);
    [-8.5, 0, 8.5].forEach((wx) => {
      createBox(7.2, 2.1, 0.42, isDay ? 0x7dd3fc : 0x38bdf8, wx, 2.0, -8.9, {
        emissive: 0x0284c7,
        opacity: 0.5,
      });
    });
    createBox(0.35, 3.8, 19.0, wallColor, -12.9, 1.9, 0.5);
    createBox(0.35, 3.8, 19.0, wallColor, 12.9, 1.9, 0.5);

    const glassColor = isDay ? 0x94a3b8 : 0x64748b;
    createBox(0.18, 2.8, 7.6, glassColor, -4.3, 1.4, -5.0, { opacity: 0.5 });
    createBox(0.18, 2.8, 7.6, glassColor, 4.3, 1.4, -5.0, { opacity: 0.5 });

    const midWall = isDay ? 0xe2e8f0 : 0x334155;
    createBox(9.5, 2.4, 0.22, midWall, -8.1, 1.2, 0.4);
    createBox(9.5, 2.4, 0.22, midWall, 8.1, 1.2, 0.4);

    createBox(0.18, 2.5, 8.8, glassColor, -6.2, 1.25, 5.4, { opacity: 0.5 });
    createBox(0.18, 2.2, 8.8, 0xfb923c, 0.2, 1.1, 5.4, { opacity: 0.45 });
    createBox(0.18, 2.5, 8.8, glassColor, 6.2, 1.25, 5.4, { opacity: 0.5 });

    [
      [-11.8, -0.5],
      [11.8, -0.5],
      [-5.6, 1.2],
      [5.6, 1.2],
    ].forEach(([px, pz]) => {
      createBox(0.55, 0.5, 0.55, 0xffffff, px, 0.35, pz);
      createBox(0.75, 0.85, 0.75, 0x22c55e, px, 0.95, pz, { roughness: 0.8 });
    });

    // 7 Zona Ruangan
    createBox(7.8, 0.1, 7.2, isDay ? 0xfef3c7 : 0x451a03, -8.5, 0.14, -5.1, { zoneId: "kau" });
    createBox(3.4, 0.9, 1.5, 0x78350f, -8.5, 0.5, -6.8, { zoneId: "kau" });
    createBox(3.6, 0.14, 1.7, 0xb45309, -8.5, 0.98, -6.8, { zoneId: "kau" });
    createBox(1.3, 1.4, 0.3, 0x1e293b, -8.5, 1.3, -7.8, { zoneId: "kau" });
    createBox(4.2, 1.8, 0.15, 0xfbbf24, -8.5, 2.2, -8.65, { emissive: 0xd97706, zoneId: "kau" });

    createBox(7.8, 0.1, 7.2, isDay ? 0xe0f2fe : 0x083344, 0, 0.14, -5.1, { zoneId: "kami" });
    createBox(1.1, 2.7, 1.1, 0x0f172a, -2.6, 1.4, -7.6, { zoneId: "kami" });
    createBox(1.1, 2.7, 1.1, 0x0f172a, 2.6, 1.4, -7.6, { zoneId: "kami" });
    const serverLed1 = createBox(0.8, 0.15, 0.08, 0x22d3ee, -2.6, 2.1, -7.02, { emissive: 0x06b6d4 });
    const serverLed2 = createBox(0.8, 0.15, 0.08, 0x34d399, 2.6, 2.1, -7.02, { emissive: 0x10b981 });
    createBox(3.2, 0.85, 1.4, isDay ? 0xcbd5e1 : 0x1e293b, 0, 0.48, -6.7, { zoneId: "kami" });
    createBox(2.2, 0.95, 0.12, 0x38bdf8, 0, 1.4, -7.1, { emissive: 0x0284c7, zoneId: "kami" });

    createBox(7.8, 0.1, 7.2, isDay ? 0xfce7f3 : 0x500724, 8.5, 0.14, -5.1, { zoneId: "dia" });
    createBox(3.0, 0.85, 1.4, isDay ? 0xfbcfe8 : 0x831843, 8.5, 0.48, -6.7, { zoneId: "dia" });
    createBox(2.8, 1.7, 0.15, 0xf472b6, 8.5, 2.1, -8.65, { emissive: 0xdb2777, zoneId: "dia" });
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

    createBox(5.8, 0.1, 8.2, isDay ? 0xd1fae5 : 0x064e3b, -9.5, 0.14, 5.5, { zoneId: "kamu" });
    createBox(2.8, 0.85, 1.4, isDay ? 0xa7f3d0 : 0x065f46, -9.5, 0.48, 3.5, { zoneId: "kamu" });
    createBox(3.4, 1.7, 0.15, 0x34d399, -9.5, 2.0, 1.2, { emissive: 0x059669, zoneId: "kamu" });

    createBox(5.6, 0.1, 8.2, isDay ? 0xffedd5 : 0x431407, -3.0, 0.14, 5.5, { zoneId: "lounge" });
    createBox(3.8, 0.65, 1.1, 0x9a3412, -3.0, 0.38, 3.0, { zoneId: "lounge" });
    createBox(3.8, 0.7, 0.35, 0x7c2d12, -3.0, 0.95, 2.62, { zoneId: "lounge" });
    createBox(1.1, 0.65, 2.8, 0x9a3412, -4.6, 0.38, 4.7, { zoneId: "lounge" });
    createBox(1.8, 0.45, 1.1, 0xd97706, -2.7, 0.28, 4.8, { zoneId: "lounge" });
    createBox(0.7, 0.65, 0.6, 0xe2e8f0, -2.7, 0.82, 4.8, { metalness: 0.8, zoneId: "lounge" });

    createBox(5.4, 0.1, 8.2, isDay ? 0xf3e8ff : 0x3b0764, 3.2, 0.14, 5.5, { zoneId: "fun" });
    createBox(3.0, 0.75, 1.8, 0x78350f, 3.2, 0.42, 3.3, { zoneId: "fun" });
    createBox(2.6, 0.1, 1.4, 0x16a34a, 3.2, 0.82, 3.3, { emissive: 0x15803d, zoneId: "fun" });
    const ballWhite = createBox(0.14, 0.14, 0.14, 0xffffff, 2.6, 0.92, 3.3);
    const ballRed = createBox(0.14, 0.14, 0.14, 0xef4444, 3.5, 0.92, 3.2);
    const ballYellow = createBox(0.14, 0.14, 0.14, 0xfacc15, 3.65, 0.92, 3.4);
    createBox(3.2, 1.6, 0.15, 0xd946ef, 3.2, 1.8, 1.1, { emissive: 0xa21caf, zoneId: "fun" });
    createBox(2.4, 0.25, 1.4, isDay ? 0xd8b4fe : 0x581c87, 3.2, 0.2, 8.5, { zoneId: "fun" });

    createBox(5.8, 0.1, 8.2, isDay ? 0xede9fe : 0x2e1065, 9.5, 0.14, 5.5, { zoneId: "saya" });
    createBox(2.6, 0.85, 2.6, isDay ? 0xddd6fe : 0x4c1d95, 9.5, 0.48, 3.8, { zoneId: "saya" });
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

    const roomSigns: { text: string; pos: [number, number, number]; color: string }[] = [
      { text: "👔 Ruang Kau", pos: [-8.5, 0.35, -2.0], color: "#f59e0b" },
      { text: "💻 Ruang Kami", pos: [0, 0.35, -2.0], color: "#06b6d4" },
      { text: "🎨 Studio Dia", pos: [8.5, 0.35, -2.0], color: "#ec4899" },
      { text: "🚀 Ruang Kamu", pos: [-9.5, 0.35, 9.0], color: "#10b981" },
      { text: "☕ VIP Lounge", pos: [-3.0, 0.35, 9.0], color: "#f97316" },
      { text: "🎮 Hiburan", pos: [3.2, 0.35, 9.0], color: "#d946ef" },
      { text: "📊 Ruang Saya", pos: [9.5, 0.35, 9.0], color: "#8b5cf6" },
    ];
    roomSigns.forEach((rs) => {
      const sign = makeNameBadgeSprite(rs.text, rs.color, isDay);
      sign.scale.set(2.1, 0.54, 1);
      sign.position.set(...rs.pos);
      scene.add(sign);
    });

    const characterGroups: Record<
      StaffId,
      {
        group: THREE.Group;
        body: THREE.Mesh;
        ring: THREE.Mesh;
        targetPos: THREE.Vector3;
      }
    > = {} as Record<
      StaffId,
      { group: THREE.Group; body: THREE.Mesh; ring: THREE.Mesh; targetPos: THREE.Vector3 }
    >;

    const staffHitMeshes: THREE.Object3D[] = [];

    STAFF_3D.forEach((st) => {
      const group = new THREE.Group();
      group.userData = { staffId: st.id };

      const bodyGeo = new THREE.CylinderGeometry(0.38, 0.48, 1.18, 16);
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
      staffHitMeshes.push(body);

      const headGeo = new THREE.SphereGeometry(0.36, 20, 20);
      const headMat = new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        roughness: 0.5,
      });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 1.64;
      head.castShadow = true;
      head.userData = { staffId: st.id };
      group.add(head);
      staffHitMeshes.push(head);

      const hairGeo = new THREE.SphereGeometry(
        0.37,
        16,
        12,
        0,
        Math.PI * 2,
        0,
        Math.PI * 0.55
      );
      const hairMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b });
      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.y = 1.67;
      group.add(hair);

      const ringGeo = new THREE.RingGeometry(0.55, 0.8, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: st.hexColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.16;
      group.add(ring);

      const label = makeNameBadgeSprite(
        `${st.accessory} ${st.name}`,
        st.badgeHex,
        isDay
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
        body,
        ring,
        targetPos: new THREE.Vector3(initCoords[0], 0, initCoords[1]),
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
        const hitId = staffHits[0].object.userData?.staffId as StaffId | undefined;
        if (hitId) {
          renderer.domElement.style.cursor = "pointer";
          setHoveredStaffId(hitId);
          return;
        }
      }

      const roomHits = raycaster.intersectObjects(roomFloorMeshes, false);
      renderer.domElement.style.cursor = roomHits.length > 0 ? "pointer" : "grab";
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
        const hitId = staffHits[0].object.userData?.staffId as StaffId | undefined;
        if (hitId) {
          setPinnedStaffId((prev) => (prev === hitId ? null : hitId));
          return;
        }
      }

      const roomHits = raycaster.intersectObjects(roomFloorMeshes, false);
      if (roomHits.length > 0) {
        const zoneId = roomHits[0].object.userData?.zoneId as ZoneId | undefined;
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
      const h = container.clientHeight || 580;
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

      holoMesh.rotation.y = elapsed * 1.6;
      holoMesh.position.y = 1.85 + Math.sin(elapsed * 2.5) * 0.16;
      ringMesh.rotation.y = Math.sin(elapsed * 1.4) * 0.45;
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
          entry.group.position.y = Math.abs(Math.sin(elapsed * 6)) * 0.18;
          entry.body.rotation.z = Math.sin(elapsed * 6) * 0.06;
          const lookAngle = Math.atan2(
            camera.position.x - entry.group.position.x,
            camera.position.z - entry.group.position.z
          );
          entry.group.rotation.y += (lookAngle - entry.group.rotation.y) * 0.15;
          entry.ring.scale.set(1.28, 1.28, 1);
          return;
        }

        const waypoints =
          currentMode === "fun"
            ? st.funPatrol
            : currentMode === "lounge"
            ? st.loungePatrol
            : st.workPatrol;

        const stepIndex =
          Math.floor((elapsed + idx * 1.35) / 3.6) % waypoints.length;
        const [tx, tz] = waypoints[stepIndex];

        entry.targetPos.set(tx, 0, tz);

        const dx = entry.targetPos.x - entry.group.position.x;
        const dz = entry.targetPos.z - entry.group.position.z;
        const dist = Math.hypot(dx, dz);

        entry.group.position.x += dx * 0.032;
        entry.group.position.z += dz * 0.032;

        if (dist > 0.08) {
          entry.group.position.y = Math.abs(Math.sin(elapsed * 9 + idx)) * 0.16;
          entry.body.rotation.z = Math.sin(elapsed * 9 + idx) * 0.09;
          const targetAngle = Math.atan2(dx, dz);
          entry.group.rotation.y += (targetAngle - entry.group.rotation.y) * 0.12;
        } else {
          entry.body.rotation.z *= 0.85;
          if (currentMode === "fun") {
            entry.group.position.y = Math.abs(Math.sin(elapsed * 4.5 + idx)) * 0.28;
            entry.group.rotation.y = Math.sin(elapsed * 2.5 + idx) * 0.45;
          } else {
            entry.group.position.y = Math.sin(elapsed * 3.2 + idx) * 0.05;
            entry.group.rotation.y = Math.PI + Math.sin(elapsed * 1.5 + idx) * 0.25;
          }
        }

        entry.ring.scale.set(0.95, 0.95, 1);
      });

      if (desiredCamPosRef.current && desiredTargetRef.current) {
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
        setBubbleScreenPos((prev) => (prev.visible ? { ...prev, visible: false } : prev));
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
                  KAU Tower — 3D Corporate, Animation & Entertainment HQ
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
                  3D Live
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {schedule.timeText} • {schedule.label} • {products.length} Produk ({totalClicks} Klik)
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
                onClick={() => enterZoneDirectly("lounge")}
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
                onClick={() => enterZoneDirectly("fun")}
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
        {/* KIRI: DUNIA 3D INTERAKTIF */}
        <section className="lg:col-span-7">
          <div className="relative h-[620px] w-full overflow-hidden rounded-3xl border border-amber-500/25 bg-[#040712] shadow-2xl">
            <div className="absolute left-3.5 top-3.5 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 text-[11px] backdrop-blur">
              <button
                type="button"
                onClick={resetWholeBuilding}
                className="rounded-lg border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                🏢 Seluruh Gedung
              </button>
              <span className="text-slate-300">
                Klik Ruangan untuk Masuk • Sentuh Karakter untuk Balon Obrolan
              </span>
            </div>

            <div className="absolute right-3.5 top-3.5 z-20 rounded-2xl border border-slate-800/90 bg-slate-950/85 px-3 py-1.5 text-right text-[11px] backdrop-blur">
              <p className="font-semibold text-white">{activeZoneLabel}</p>
              <p className="text-slate-400">Seret 360° • Scroll Zoom</p>
            </div>

            {/* BALON OBROLAN INTERAKTIF MENGAMBANG DI ATAS KEPALA KARAKTER */}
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
                    <span className="text-base">{activeBubbleStaff.accessory}</span>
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
                        {copiedKey === `bubble-${activeBubbleStaff.id}` ? "✅" : "📋"}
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
                      (activeState === "fun"
                        ? activeBubbleStaff.funBubble
                        : activeState === "lounge"
                        ? activeBubbleStaff.loungeBubble
                        : activeBubbleStaff.workBubble)}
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
        </section>

        {/* KANAN: PUSAT KOMANDO DENGAN RUANG CHAT TERPISAH PER PILIHAN & TOMBOL SALIN PER DIVISI */}
        <section className="flex h-[620px] flex-col overflow-hidden rounded-3xl border border-amber-500/25 bg-slate-900/80 shadow-2xl lg:col-span-5">
          <div className="border-b border-slate-800 bg-slate-950/85 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                  Pusat Komando Semua Proyek
                </span>
                <h2 className="mt-1 text-base font-bold text-white">
                  Briefing Kau & Seluruh Divisi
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

            {/* Tab Ruang Chat Terpisah per Pilihan Target */}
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

            {/* Tombol Perintah Cepat sesuai Ruang Tab yang Sedang Dibuka */}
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
                    🎬 Buat Naskah & Prompt Animasi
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
                    📅 Rencana Target 8/8 & 14/14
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
                    📈 Evaluasi Klik & Konversi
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

          {/* Daftar Laporan & Jawaban Terpisah Sesuai Tab yang Aktif */}
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {isTrackLoading && (
              <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                ⏳ Kau & seluruh kepala divisi sedang menyusun jawaban di ruang{" "}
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

          {/* Input Perintah */}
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
    </main>
  );
}