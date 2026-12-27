import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";

type PromoAngle =
  | "problem-solution"
  | "promo-urgency"
  | "honest-review"
  | "short-video";

const ANGLE_GUIDE: Record<PromoAngle, string> = {
  "problem-solution":
    "Mulai dari masalah kecil sehari-hari yang relate banget di rumah/aktivitas, lalu ceritakan secara santai bagaimana produk ini bikin lebih praktis.",
  "promo-urgency":
    "Fokus pada harga yang masih masuk akal dibanding manfaatnya, dan ajak cek promo hari ini secara halus tanpa terkesan memaksa.",
  "honest-review":
    "Gaya cerita jujur seperti teman dekat yang habis coba barang: sebutkan kelebihan nyata secara natural, tidak lebay, dan bangun rasa percaya.",
  "short-video":
    "Naskah singkat padat untuk Shopee Video / TikTok / Reels: kalimat pertama langsung memancing rasa penasaran dalam 3 detik pertama, diikuti poin inti dan ajakan cek link.",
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
    "Kamu adalah copywriter affiliate lokal Indonesia yang santai, jujur, dan menulis seperti teman sendiri bercerita di Status WhatsApp—bukan iklan korporat dan bukan robot.",
    "Kamu juga seorang e-commerce studio photographer director.",
    "ATURAN KERAS COPYWRITING:",
    "- DILARANG memakai kata klise jualan AI: 'Wajib punya', 'Solusi terbaik', 'Jangan sampai ketinggalan', 'Buruan serbu', 'Dijamin termurah', 'Revolusioner', 'Game changer'.",
    "- Gunakan kalimat pendek dan bahasa sehari-hari yang natural.",
    "- Tanpa hashtag spam, tanpa huruf kapital berlebihan (ALL CAPS), maksimal 1–2 emoji saja agar terasa polos dan dipercaya.",
    "- Wajib menyertakan link pelacak yang diberikan persis apa adanya tanpa mengubah satu karakter pun.",
  ].join("\n");

  const userPrompt = [
    `Buatkan materi promosi untuk produk berikut:`,
    `- Nama Produk: ${name}`,
    `- Kategori: ${category}`,
    `- Marketplace: ${marketplace}`,
    formattedPrice
      ? `- Perkiraan Harga: ${formattedPrice} (boleh disebut sebagai kisaran harga, sertakan catatan harga promo bisa berubah sewaktu-waktu)`
      : "",
    description ? `- Deskripsi / Spesifikasi: ${description}` : "",
    customNote ? `- Fokus / Catatan Tambahan: ${customNote}` : "",
    `- Gaya Promosi: ${ANGLE_GUIDE[angle]}`,
    `- Link Pelacak Wajib Dicantumkan: ${trackingLink}`,
    disclosure
      ? `- Di bagian paling bawah caption, tambahkan baris: _(Tautan afiliasi)_`
      : `- Jangan tambahkan label tautan afiliasi.`,
    ``,
    `Kembalikan dalam format JSON dengan 3 properti:`,
    `1. "hook": 1 kalimat pembuka pendek (maksimal 120 karakter) yang memancing rasa penasaran tanpa terkesan jualan.`,
    `2. "caption": Teks promosi polos siap tempel untuk Status WhatsApp/Facebook, 2-3 paragraf pendek, natural seperti cerita pribadi, diakhiri ajakan santai (contoh: "Yang mau lihat foto aslinya bisa cek di sini:") lalu Link Pelacak.`,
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
            temperature: 0.65,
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