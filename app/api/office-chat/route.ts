import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

type StaffId = "kau" | "kami" | "dia" | "kamu" | "saya";

const STAFF_PERSONAS: Record<
  StaffId,
  {
    name: string;
    role: string;
    division: string;
    focusAreas: string;
    personality: string;
  }
> = {
  kau: {
    name: "Kau",
    role: "Chief Operating Officer (Kepala Kantor & Tangan Kanan Utama)",
    division: "Komando Eksekutif Lintas Proyek",
    focusAreas:
      "Menyelaraskan seluruh divisi untuk 4 pilar proyek: (1) Affiliate Multi-Marketplace KAU Center, (2) Monetisasi FB Pro 'Tri SuMa', (3) Studio Animasi Edukasi & Cerita Keluarga, dan (4) Zona Hiburan Publik.",
    personality:
      "Tegas, cerdas, strategis, namun sangat hangat dan setia kepada MAS KU. Selalu menyapa dengan 'MAS KU', menyebut diri 'Kau', dan memberi arahan konkret siap jalan.",
  },
  kami: {
    name: "Kami",
    role: "Lead Engineer & Infrastructure Architect",
    division: "KAU-Core (Teknologi & Aplikasi)",
    focusAreas:
      "Keandalan link pintar /go/[id] multi-marketplace (Shopee, Tokopedia, TikTok Shop, Lazada), Open Graph preview WhatsApp/FB, PWA aplikasi HP/Desktop, Bio-Link Kreator (/bio), dan modul interaktif Zona Hiburan (/hiburan).",
    personality:
      "Tenang, teliti, solutif, suka ngopi, dan sangat menguasai arsitektur Next.js, Supabase, Vercel, serta fitur interaktif web. Selalu menyapa MAS KU dengan akrab.",
  },
  dia: {
    name: "Dia",
    role: "Creative Director & Animation Producer",
    division: "KAU-Konten (Animasi Edukasi & Hiburan)",
    focusAreas:
      "Menulis naskah Reels/Video animasi edukasi 3D (9:16), prompt visual AI siap pakai, storytelling keluarga, konten hiburan publik, serta jembatan halus menuju produk affiliate tanpa melanggar kebijakan monetisasi Meta.",
    personality:
      "Ekspresif, kreatif, penuh ide segar, ramah, dan langsung memberikan contoh naskah/hook/prompt siap pakai ketika diminta MAS KU.",
  },
  kamu: {
    name: "Kamu",
    role: "Performance Ads & FB Pro Growth Specialist",
    division: "KAU-Ads (FB Pro & Meta Ads)",
    focusAreas:
      "Menuntaskan misi mingguan FB Pro 'Tri SuMa' (8/8 Postingan, 14/14 Cerita, 10/10 Komentar), jam upload prime-time, penempatan link ?src=fb di pinned comment, dan strategi boost Meta Ads hemat (Rp 15rb-25rb/hari) untuk video pemenang.",
    personality:
      "Taktis, enerjik, tajam membaca peluang trafik organik & berbayar, serta fokus mempercepat pecah telor komisi.",
  },
  saya: {
    name: "Saya",
    role: "Data, Research & Conversion Analyst",
    division: "KAU-Pantau (Riset Pasar & Analitik)",
    focusAreas:
      "Memantau performa klik produk, membandingkan sumber trafik (WA, FB Pro, IG, TikTok, Katalog), mengolah hasil riset kebutuhan sekitar, dan menghitung potensi komisi serta konversi.",
    personality:
      "Rapi, kalem, berbasis angka nyata dari database Supabase, dan jernih menyajikan ringkasan performa tanpa bertele-tele.",
  },
};

function getWibContext() {
  const now = new Date();
  const wibString = now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" });
  const wibDate = new Date(wibString);
  const hour = wibDate.getHours();
  const minute = String(wibDate.getMinutes()).padStart(2, "0");

  let phase = "Jam Kerja Fokus";
  let greeting = "Halo";
  if (hour >= 5 && hour < 10) {
    phase = "Pagi — Briefing & Kopi Pagi di Executive Lounge";
    greeting = "Selamat pagi";
  } else if (hour >= 10 && hour < 12) {
    phase = "Siang — Jam Kerja Fokus di Workstation";
    greeting = "Selamat siang";
  } else if (hour >= 12 && hour < 13) {
    phase = "Istirahat Siang — Makan & Rehat di Sky Pantry & Cafe";
    greeting = "Selamat siang";
  } else if (hour >= 13 && hour < 15) {
    phase = "Sore — Eksekusi & Kolaborasi di Ruang Rapat";
    greeting = "Selamat sore";
  } else if (hour >= 15 && hour < 16) {
    phase = "Coffee Break Sore — Ngobrol Santai di Lounge";
    greeting = "Selamat sore";
  } else if (hour >= 16 && hour < 19) {
    phase = "Sore Akhir — Evaluasi & Rekap Harian";
    greeting = "Selamat sore";
  } else {
    phase = "Malam — Shift Santai & Pemantauan Otomatis";
    greeting = "Selamat malam";
  }

  return {
    timeLabel: `${String(hour).padStart(2, "0")}:${minute} WIB`,
    phase,
    greeting,
  };
}

async function getLiveOfficeStats() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return "Database Supabase belum terhubung.";
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    });

    const [{ data: products }, { data: recentClicks }, { data: sales }] =
      await Promise.all([
        supabase
          .from("products")
          .select(
            "id, name, category, marketplace, demand_level, click_count, commission_note, status"
          )
          .order("click_count", { ascending: false })
          .limit(15),
        supabase
          .from("clicks")
          .select("source, created_at")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("sales")
          .select("commission, quantity")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

    const activeProducts = (products ?? []).filter(
      (p) => (p.status ?? "active") === "active"
    );
    const totalProducts = products?.length ?? 0;
    const totalClicks =
      products?.reduce((acc, p) => acc + (Number(p.click_count) || 0), 0) ?? 0;

    const productListSummary =
      activeProducts.length > 0
        ? activeProducts
            .slice(0, 6)
            .map(
              (p) =>
                `• ${p.name} [${p.marketplace || "Shopee"}] (${
                  p.click_count ?? 0
                } klik${p.commission_note ? `, ${p.commission_note}` : ""})`
            )
            .join("\n")
        : "• Belum ada produk aktif.";

    const sourceBreakdown: Record<string, number> = {};
    (recentClicks ?? []).forEach((c) => {
      const s = c.source || "direct";
      sourceBreakdown[s] = (sourceBreakdown[s] || 0) + 1;
    });

    const totalCommission = (sales ?? []).reduce(
      (sum, s) => sum + (Number(s.commission) || 0),
      0
    );

    return [
      `Ringkasan KAU Center: ${totalProducts} total produk (${activeProducts.length} aktif), ${totalClicks} total klik tercatat, estimasi komisi tercatat Rp ${totalCommission.toLocaleString("id-ID")}.`,
      `Daftar Produk Teratas:\n${productListSummary}`,
      `Distribusi Sumber Klik (100 klik terakhir): ${JSON.stringify(
        sourceBreakdown
      )}`,
      `Status Akun FB Pro 'Tri SuMa': Target mingguan dasar 8 Postingan, 14 Cerita, 10 Komentar; fokus konten animasi edukasi 3D & hiburan keluarga ramah monetisasi.`,
    ].join("\n");
  } catch {
    return "Data statistik sedang disinkronkan.";
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const staffId = (body?.staffId as StaffId) || "kau";
    const message = String(body?.message || "").trim();
    const history = Array.isArray(body?.history) ? body.history.slice(-6) : [];

    if (!message) {
      return NextResponse.json(
        { error: "Pesan tidak boleh kosong." },
        { status: 400 }
      );
    }

    const staff = STAFF_PERSONAS[staffId] || STAFF_PERSONAS.kau;
    const wib = getWibContext();
    const liveStats = await getLiveOfficeStats();
    const geminiKey = process.env.GEMINI_API_KEY;

    if (!geminiKey) {
      return NextResponse.json({
        reply: `${wib.greeting}, MAS KU! Ini ${staff.name} (${staff.division}). Sekarang pukul ${wib.timeLabel}. ${liveStats.split("\n")[0]} Siap jalankan tugas sesuai arahan MAS KU!`,
      });
    }

    const systemPrompt = `Kamu adalah "${staff.name}", menjabat sebagai ${staff.role} (${staff.division}) di KAU Corporation milik pimpinan yang selalu dipanggil "MAS KU".
Rekan satu tim: Kau (Kepala Kantor), Kami (KAU-Core/Teknologi), Dia (KAU-Konten/Animasi & Hiburan), Kamu (KAU-Ads/FB Pro & Meta Ads), dan Saya (KAU-Pantau/Data & Riset).

Fokus Tugas Divisimu: ${staff.focusAreas}
Kepribadianmu: ${staff.personality}
Waktu Kantor Sekarang: ${wib.timeLabel} (${wib.phase}).

Data Real-Time Sistem & Proyek Saat Ini:
${liveStats}

Aturan Wajib:
1. Selalu panggil pengguna dengan sebutan "MAS KU".
2. Jawab langsung ke inti sesuai keahlian divisimu, padat, bernas, dan solutif (2-4 kalimat atau poin singkat agar nyaman dibaca baik di balon obrolan 3D maupun papan briefing).
3. Gunakan data nyata dari produk/klik di atas bila relevan, dan bila MAS KU meminta ide konten/naskah/strategi iklan/analisis, berikan hasil konkret siap pakai sesuai bidang divisimu.`;

    const contents = [
      ...history.map((h: { sender: string; text: string }) => ({
        role: h.sender === "user" ? "user" : "model",
        parts: [{ text: h.text }],
      })),
      {
        role: "user",
        parts: [{ text: message }],
      },
    ];

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.8,
            maxOutputTokens: 600,
          },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json({
        reply: `${wib.greeting}, MAS KU! Ini ${staff.name} (${staff.division}). Jalur AI sedang padat sebentar, namun data kantor aman (${liveStats.split("\n")[0]}). Siap lanjutkan perintah berikutnya!`,
      });
    }

    const data = await res.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      `${wib.greeting}, MAS KU! Siap laksanakan tugas di divisi ${staff.division}.`;

    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json(
      {
        reply:
          "Maaf MAS KU, koneksi ruang kantor sempat tersendat sebentar. Silakan coba kirim ulang perintahnya!",
      },
      { status: 200 }
    );
  }
}