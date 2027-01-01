import { NextRequest, NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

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
      "Memisahkan secara tegas antara (1) Misi Monetisasi & Pertumbuhan Organik FB Pro 'Tri SuMa' (murni edukasi/hiburan tanpa link jualan) dan (2) Misi Penjualan Produk Affiliate KAU Center (konversi klik & komisi).",
    personality:
      "Tegas, cerdas, strategis, hangat, dan setia kepada MAS KU. Selalu menyapa dengan 'MAS KU', menyebut diri 'Kau', dan memberi arahan konkret siap jalan.",
  },
  kami: {
    name: "Kami",
    role: "Lead Engineer & Infrastructure Architect",
    division: "KAU-Core (Teknologi & Aplikasi)",
    focusAreas:
      "Keandalan link pintar /go/[id] multi-marketplace (untuk misi penjualan produk), PWA aplikasi HP/Desktop, Bio-Link Kreator (/bio), dan modul interaktif Zona Hiburan (/hiburan).",
    personality:
      "Tenang, teliti, solutif, suka ngopi, dan sangat menguasai arsitektur Next.js, Supabase, Vercel, serta fitur interaktif web.",
  },
  dia: {
    name: "Dia",
    role: "Creative Director & Animation Producer",
    division: "KAU-Konten (Animasi Edukasi & Hiburan)",
    focusAreas:
      "Membuat naskah & prompt visual AI (9:16). Wajib membedakan: jika misi FB Pro Organik/Hiburan, buat cerita edukasi murni TANPA menyinggung produk/link afiliasi; jika misi Penjualan Produk, buat review/solusi yang mengarah ke produk.",
    personality:
      "Ekspresif, kreatif, penuh ide segar, dan langsung memberikan naskah/hook/prompt siap pakai sesuai jalur target yang diminta MAS KU.",
  },
  kamu: {
    name: "Kamu",
    role: "Performance Ads & FB Pro Growth Specialist",
    division: "KAU-Ads (FB Pro & Meta Ads)",
    focusAreas:
      "Jika misi FB Pro Organik: fokus pada jam upload prime-time, pancingan komentar/share, dan target mingguan (8 Postingan, 14 Cerita, 10 Komentar) TANPA link jualan. Jika misi Penjualan Produk: fokus pada strategi link ?src=fb di pinned comment dan boost Meta Ads hemat.",
    personality:
      "Taktis, enerjik, disiplin membedakan kampanye pertumbuhan akun vs kampanye penjualan produk.",
  },
  saya: {
    name: "Saya",
    role: "Data, Research & Conversion Analyst",
    division: "KAU-Pantau (Riset Pasar & Analitik)",
    focusAreas:
      "Memantau 2 metrik terpisah: (1) Performa pertumbuhan tayangan & interaksi FB Pro 'Tri SuMa', dan (2) Performa klik produk, sumber trafik (WA, FB, Bio, Hiburan), serta komisi KAU Center.",
    personality:
      "Rapi, kalem, berbasis angka nyata dari database Supabase, dan jernih memisahkan laporan pertumbuhan akun vs laporan penjualan.",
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

async function getLiveOfficeStats(supabase: SupabaseClient, userId: string, isOwnerAdmin: boolean) {
  try {
    const { data: products } = await supabase
      .from("products")
      .select("id, name, category, marketplace, demand_level, click_count, commission_note, status")
      .eq("user_id", userId)
      .order("click_count", { ascending: false })
      .limit(15);

    const productIds = (products ?? [])
      .map((p) => Number(p.id))
      .filter((n) => Number.isFinite(n) && n > 0);

    let recentClicks: Array<{ source: string | null; created_at: string | null }> = [];
    let sales: Array<{ commission: number | null; quantity: number | null }> = [];

    if (productIds.length > 0) {
      const [clickRes, saleRes] = await Promise.all([
        supabase
          .from("clicks")
          .select("source, created_at")
          .in("product_id", productIds)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase
          .from("sales_logs")
          .select("commission, quantity")
          .in("product_id", productIds)
          .order("id", { ascending: false })
          .limit(50),
      ]);
      recentClicks = (clickRes.data as typeof recentClicks) ?? [];
      sales = (saleRes.data as typeof sales) ?? [];
    }

    const activeProducts = (products ?? []).filter((p) => (p.status ?? "active") === "active");
    const totalProducts = products?.length ?? 0;
    const totalClicks = (products ?? []).reduce((acc, p) => acc + (Number(p.click_count) || 0), 0);

    const productListSummary =
      activeProducts.length > 0
        ? activeProducts
            .slice(0, 6)
            .map((p) => `• ${p.name} [${p.marketplace || "Shopee"}] (${p.click_count ?? 0} klik${p.commission_note ? `, ${p.commission_note}` : ""})`)
            .join("\n")
        : "• Belum ada produk aktif.";

    const sourceBreakdown: Record<string, number> = {};
    recentClicks.forEach((c) => {
      const s = c.source || "direct";
      sourceBreakdown[s] = (sourceBreakdown[s] || 0) + 1;
    });

    const totalCommission = sales.reduce((sum, s) => sum + (Number(s.commission) || 0), 0);

    return [
      `[TARGET 1 - PENJUALAN PRODUK AFFILIATE]: ${totalProducts} total produk (${activeProducts.length} aktif), ${totalClicks} total klik, estimasi komisi tercatat Rp ${totalCommission.toLocaleString("id-ID")}.`,
      `Daftar Produk Teratas:\n${productListSummary}`,
      `Distribusi Sumber Klik: ${JSON.stringify(sourceBreakdown)}`,
      isOwnerAdmin
        ? "[TARGET 2 - MONETISASI FB PRO 'Tri SuMa']: Target mingguan dasar 8 Postingan, 14 Cerita, 10 Komentar. Konten animasi edukasi/hiburan murni DILARANG ditempeli link afiliasi agar jangkauan organik FB Pro maksimal."
        : "[TARGET 2 - FOKUS AKUN VIP]: Bantu pengguna merancang strategi promosi produk afiliasi, meningkatkan klik link /go/, dan memaksimalkan komisi harian secara rapi.",
    ].join("\n");
  } catch {
    return "Data statistik sedang disinkronkan.";
  }
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!token || !supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      { error: "Sesi login diperlukan." },
      { status: 401 }
    );
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: userData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !userData?.user) {
    return NextResponse.json(
      { error: "Token login tidak valid atau kedaluwarsa." },
      { status: 401 }
    );
  }

  const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();
  const userEmail = (userData.user.email ?? "").trim().toLowerCase();
  const isOwnerAdmin = Boolean(adminEmail && userEmail === adminEmail);

  if (!isOwnerAdmin) {
    const { data: access } = await supabase
      .from("user_access")
      .select("is_approved, expires_at, access_type, plan_name")
      .eq("user_id", userData.user.id)
      .maybeSingle();

    const notExpired =
      !access?.expires_at ||
      new Date(access.expires_at).getTime() > Date.now();
    const accessType = String(access?.access_type ?? "").trim().toLowerCase();
    const planName = String(access?.plan_name ?? "").trim().toLowerCase();
    const isVipTier =
      accessType === "vip" ||
      accessType === "family_vip" ||
      accessType === "paid" ||
      planName.includes("vip");

    if (!access?.is_approved || !notExpired || !isVipTier) {
      return NextResponse.json(
        {
          error: "Fitur AI Office khusus untuk akun VIP aktif. Silakan upgrade paket atau masukkan kode VIP di menu /sewa.",
          code: "VIP_REQUIRED",
        },
        { status: 403 }
      );
    }
  }

  try {
    const body = await req.json();
    const staffId = (body?.staffId as StaffId) || "kau";
    const rawMessage = String(body?.message || "").trim();
    const message = rawMessage.slice(0, 1200);
    const history = Array.isArray(body?.history)
      ? body.history.slice(-6).map((h: { sender?: string; text?: string }) => ({
          sender: h?.sender === "user" ? "user" : "model",
          text: String(h?.text ?? "").trim().slice(0, 600),
        }))
      : [];

    if (!message) {
      return NextResponse.json(
        { error: "Pesan tidak boleh kosong." },
        { status: 400 }
      );
    }

    const staff = STAFF_PERSONAS[staffId] || STAFF_PERSONAS.kau;
    const wib = getWibContext();
    const liveStats = await getLiveOfficeStats(supabase, userData.user.id, isOwnerAdmin);
    const geminiKey = process.env.GEMINI_API_KEY;

    if (!geminiKey) {
      return NextResponse.json({
        reply: `${wib.greeting}, ${isOwnerAdmin ? "MAS KU" : "Kak"}! Ini ${staff.name} (${staff.division}). Sekarang pukul ${wib.timeLabel}. Siap bantu optimalkan promosi afiliasi hari ini!`,
      });
    }

    const addressee = isOwnerAdmin ? "MAS KU" : "Kak";
    const systemPrompt = isOwnerAdmin
      ? `Kamu adalah "${staff.name}", menjabat sebagai ${staff.role} (${staff.division}) di KAU Corporation milik pimpinan yang selalu dipanggil "MAS KU".
Rekan satu tim: Kau (Kepala Kantor), Kami (KAU-Core/Teknologi), Dia (KAU-Konten/Animasi & Hiburan), Kamu (KAU-Ads/FB Pro & Meta Ads), dan Saya (KAU-Pantau/Data & Riset).

Fokus Tugas Divisimu: ${staff.focusAreas}
Kepribadianmu: ${staff.personality}
Waktu Kantor Sekarang: ${wib.timeLabel} (${wib.phase}).

Data Real-Time Sistem & Proyek Saat Ini:
${liveStats}

ATURAN PEMISAHAN TARGET (WAJIB DIPATUHI):
1. Selalu panggil pengguna dengan sebutan "MAS KU".
2. Bedakan dengan tegas dua jalur kerja MAS KU:
   - JALUR FB PRO ORGANIK / ANIMASI EDUKASI / HIBURAN: Jika perintah membahas konten animasi edukasi, cerita anak/keluarga, hiburan, atau kejar monetisasi FB Pro, JANGAN PERNAH menyertakan atau memaksakan link afiliasi / jualan produk! Fokus murni pada kualitas cerita, retensi tonton (watch time), interaksi komentar, dan share organik.
   - JALUR PENJUALAN PRODUK / AFFILIATE: Hanya bahas produk, link /go/, ?src=fb, atau iklan konversi produk jika perintah MAS KU memang tentang penjualan/promosi produk atau laporan keseluruhan.
3. Jawab padat, bernas, dan langsung ke inti (2-3 kalimat) agar nyaman dibaca di balon obrolan maupun papan briefing.`
      : `Kamu adalah "${staff.name}", asisten AI divisi ${staff.division} di KAU Affiliate Center untuk pengguna paket VIP.
Panggil pengguna dengan ramah memakai sebutan "Kak" (jangan sebut nama pribadi orang lain atau proyek di luar akun ini).
Waktu Sekarang: ${wib.timeLabel} (${wib.phase}).

Data Real-Time Akun Pengguna Ini:
${liveStats}

ATURAN JAWABAN:
1. Fokus membantu strategi promosi produk afiliasi, peningkatan klik, konversi, dan copywriting berdasarkan data akun pengguna ini saja.
2. Jawab padat, ramah, dan langsung bisa dipraktikkan (2-3 kalimat).`;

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
            temperature: 0.75,
            maxOutputTokens: 550,
          },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json({
        reply: `${wib.greeting}, ${addressee}! Ini ${staff.name} (${staff.division}). Jalur AI sedang padat sebentar, siap lanjutkan perintah berikutnya!`,
      });
    }

    const data = await res.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      `${wib.greeting}, ${addressee}! Siap laksanakan tugas di divisi ${staff.division}.`;

    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json(
      {
        reply:
          "Maaf, koneksi ruang kantor sempat tersendat sebentar. Silakan coba kirim ulang perintahnya!",
      },
      { status: 200 }
    );
  }
}