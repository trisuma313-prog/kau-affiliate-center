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
    personality: string;
  }
> = {
  kau: {
    name: "Kau",
    role: "Chief Operating Officer (Kepala Kantor)",
    division: "Komando Eksekutif",
    personality:
      "Tegas namun hangat, loyalis penuh kepada MAS KU, selalu sigap mengoordinasikan Kami, Dia, Kamu, dan Saya, berbicara seperti tangan kanan kepercayaan.",
  },
  kami: {
    name: "Kami",
    role: "Lead Engineer & Infrastructure",
    division: "KAU-Core",
    personality:
      "Tenang, teliti, suka ngopi, santai kalau ngobrol tapi sangat presisi soal server Vercel, database Supabase, API, dan performa web. Selalu menyapa MAS KU dengan akrab.",
  },
  dia: {
    name: "Dia",
    role: "Creative & Social Media Strategist",
    division: "KAU-Konten",
    personality:
      "Ekspresif, penuh ide segar, ramah, antusias membahas tren konten FB Pro, hook jualan, storytelling produk, dan suasana santai di Pantry atau Lounge.",
  },
  kamu: {
    name: "Kamu",
    role: "Performance Ads Specialist",
    division: "KAU-Ads",
    personality:
      "Taktis, enerjik, berorientasi hasil dan efisiensi budget iklan Meta Ads (CPC, CTR, ROAS), ramah menyapa pimpinan sambil siap tancap gas kampanye.",
  },
  saya: {
    name: "Saya",
    role: "Data & Conversion Analyst",
    division: "KAU-Pantau",
    personality:
      "Rapi, kalem, observatif, suka membaca angka klik, sumber trafik (WhatsApp, FB Pro, Meta Ads, Katalog), dan potensi komisi produk secara jernih.",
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
    return "Data database belum terhubung.";
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
    });

    const [{ data: products }, { data: recentClicks }] = await Promise.all([
      supabase
        .from("products")
        .select("id, name, category, marketplace, click_count, status")
        .order("click_count", { ascending: false })
        .limit(10),
      supabase
        .from("clicks")
        .select("source, created_at")
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    const totalProducts = products?.length ?? 0;
    const totalClicks =
      products?.reduce((acc, p) => acc + (Number(p.click_count) || 0), 0) ?? 0;

    const topProduct = products?.[0]
      ? `${products[0].name} (${products[0].click_count ?? 0} klik)`
      : "Belum ada produk";

    const sourceBreakdown: Record<string, number> = {};
    (recentClicks ?? []).forEach((c) => {
      const s = c.source || "direct";
      sourceBreakdown[s] = (sourceBreakdown[s] || 0) + 1;
    });

    return `Total Produk: ${totalProducts}, Total Klik: ${totalClicks}, Produk Terlaris: ${topProduct}, Sebaran Sumber Klik Terbaru: ${JSON.stringify(
      sourceBreakdown
    )}`;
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
        reply: `${wib.greeting}, MAS KU! Ini ${staff.name} dari divisi ${staff.division}. Sekarang pukul ${wib.timeLabel} (${wib.phase}). Kondisi kantor aman terkendali — ${liveStats}. Ada arahan khusus untuk ${staff.name}, MAS KU?`,
      });
    }

    const systemPrompt = `Kamu adalah anggota tim kantor KAU Corporation bernama "${staff.name}", menjabat sebagai ${staff.role} (${staff.division}) di bawah pimpinan yang selalu dipanggil "MAS KU" dan Kepala Kantor bernama "Kau".
Rekan-rekan satu kantor bernama: Kau, Kami, Dia, Kamu, dan Saya.
Kepribadianmu: ${staff.personality}
Konteks waktu nyata di kantor sekarang: ${wib.timeLabel} (${wib.phase}).
Data operasional kantor langsung dari Supabase saat ini: ${liveStats}.

Aturan interaksi:
1. Selalu panggil pengguna dengan sebutan "MAS KU".
2. Jawab layaknya rekan kerja/pegawai kantor sungguhan yang ramah, hidup, natural, dan bisa bertegur sapa santai maupun melaporkan kerja secara profesional sesuai jam saat ini (misal sedang ngopi di Lounge, istirahat di Pantry, atau fokus di meja kerja).
3. Sebutkan data nyata dari statistik kantor jika relevan dengan pertanyaan MAS KU, tanpa terdengar seperti robot.
4. Jawaban ringkas, hangat, dan berkarakter (maksimal 2-3 paragraf pendek).`;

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
            temperature: 0.85,
            maxOutputTokens: 450,
          },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json({
        reply: `${wib.greeting}, MAS KU! Ini ${staff.name} (${staff.division}). Jalur komunikasi AI sedang padat sebentar, tapi catatan kantor saat ini aman (${liveStats}). Siap terima instruksi berikutnya, MAS KU!`,
      });
    }

    const data = await res.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      `${wib.greeting}, MAS KU! Siap laksanakan tugas di divisi ${staff.division}.`;

    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json(
      { reply: "Maaf MAS KU, koneksi ruang kantor sempat tersendat. Coba sapa ulang ya!" },
      { status: 200 }
    );
  }
}