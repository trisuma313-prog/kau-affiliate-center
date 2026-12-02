import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

type PromoAngle =
  | "problem-solution"
  | "promo-urgency"
  | "honest-review"
  | "short-video";

const ANGLE_GUIDE: Record<PromoAngle, string> = {
  "problem-solution":
    "Fokus pada masalah sehari-hari yang sering dialami target pembeli, lalu hadirkan produk ini sebagai solusi praktis yang bikin hidup lebih mudah.",
  "promo-urgency":
    "Fokus pada momentum penawaran menarik, kelayakan harga dibanding manfaat, dan dorongan halus agar pembeli segera mengecek promo terbaru sebelum stok/harga berubah.",
  "honest-review":
    "Gaya ulasan jujur seperti rekomendasi teman dekat: sebutkan keunggulan nyata produk secara natural, tidak lebay, dan bangun rasa percaya.",
  "short-video":
    "Naskah singkat padat untuk Shopee Video / TikTok / Reels: kalimat pertama harus memancing rasa penasaran dalam 3 detik pertama (pattern interrupt), diikuti poin inti dan ajakan cek keranjang/link.",
};

export async function POST(request: NextRequest) {
  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!token || !supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });
  const { data: userData, error: authError } =
    await supabase.auth.getUser(token);
  const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();

  if (
    authError ||
    !userData.user ||
    (adminEmail && userData.user.email?.toLowerCase() !== adminEmail)
  ) {
    return NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 });
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY belum dipasang di .env.local atau Environment Variables Vercel.",
      },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  const category = String(body?.category ?? "Umum").trim();
  const marketplace = String(body?.marketplace ?? "Marketplace").trim();
  const description = String(body?.description ?? "").trim();
  const customNote = String(body?.customNote ?? "").trim();
  const trackingLink = String(body?.trackingLink ?? "").trim();
  const disclosure = Boolean(body?.disclosure);
  const rawPrice = Number(body?.price ?? 0);
  const formattedPrice =
    Number.isFinite(rawPrice) && rawPrice > 0
      ? `Rp ${rawPrice.toLocaleString("id-ID")}`
      : "";
  const rawAngle = String(body?.angle ?? "problem-solution") as PromoAngle;
  const angle: PromoAngle =
    rawAngle in ANGLE_GUIDE ? rawAngle : "problem-solution";

  if (!name || !trackingLink) {
    return NextResponse.json(
      { error: "Data produk atau link tidak lengkap." },
      { status: 400 }
    );
  }

  const systemInstruction = [
    "Kamu adalah copywriter affiliate marketing Indonesia dan e-commerce studio photographer director.",
    "Tulis hook dan caption dalam bahasa Indonesia yang luwes, akrab, persuasif, tidak kaku seperti robot, dan tidak berlebihan.",
    "Gunakan emoji secukupnya agar enak dibaca di layar HP.",
    "Wajib menyertakan link pelacak yang diberikan persis apa adanya tanpa mengubah satu karakter pun.",
  ].join(" ");

  const userPrompt = [
    `Buatkan materi promosi untuk produk berikut:`,
    `- Nama Produk: ${name}`,
    `- Kategori: ${category}`,
    `- Marketplace: ${marketplace}`,
    formattedPrice ? `- Perkiraan Harga: ${formattedPrice} (boleh disebut sebagai kisaran harga, sertakan catatan harga promo bisa berubah sewaktu-waktu)` : "",
    description ? `- Deskripsi / Spesifikasi: ${description}` : "",
    customNote ? `- Fokus / Catatan Tambahan: ${customNote}` : "",
    `- Gaya Promosi: ${ANGLE_GUIDE[angle]}`,
    `- Link Pelacak Wajib Dicantumkan: ${trackingLink}`,
    disclosure
      ? `- Di bagian paling bawah caption, tambahkan baris: _(Tautan afiliasi)_`
      : `- Jangan tambahkan label tautan afiliasi.`,
    ``,
    `Kembalikan dalam format JSON dengan 3 properti:`,
    `1. "hook": 1-2 kalimat pembuka yang menarik perhatian (maksimal 180 karakter).`,
    `2. "caption": Teks promosi siap posting untuk media sosial/WhatsApp yang rapi berparagraf pendek dan memuat Link Pelacak di atas.`,
    `3. "visualPrompt": Prompt bahasa Inggris SINGKAT DAN PADAT (maksimal 25 kata) yang langsung menyebut nama benda/alat "${name}" dalam bahasa Inggris secara spesifik, kondisi kosong/bersih tanpa makanan/minuman, latar studio putih bersih, foto produk katalog e-commerce. Dilarang menulis kalimat panjang.`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        geminiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                hook: { type: "STRING" },
                caption: { type: "STRING" },
                visualPrompt: { type: "STRING" },
              },
              required: ["hook", "caption", "visualPrompt"],
            },
          },
        }),
      }
    );

    const payload = await res.json().catch(() => null);

    if (!res.ok) {
      const apiMsg =
        payload?.error?.message || `Gemini API error (${res.status})`;
      return NextResponse.json({ error: apiMsg }, { status: 502 });
    }

    const rawText =
      payload?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = JSON.parse(rawText) as {
      hook?: string;
      caption?: string;
      visualPrompt?: string;
    };

    if (!parsed.hook || !parsed.caption) {
      return NextResponse.json(
        { error: "Respons AI tidak lengkap, silakan coba klik ulang." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      hook: parsed.hook.trim(),
      caption: parsed.caption.trim(),
      visualPrompt: (parsed.visualPrompt ?? "").trim(),
    });
  } catch (err) {
    console.error("[ai-copy] Gagal memanggil Gemini:", err);
    return NextResponse.json(
      { error: "Gagal terhubung ke Gemini API. Coba beberapa saat lagi." },
      { status: 500 }
    );
  }
}