import { NextResponse } from "next/server";
import { requireAuthUser } from "../../../../src/lib/server-security";

const ALLOWED_CATEGORIES = [
  "Kesehatan & Kecantikan",
  "Elektronik & Gadget",
  "Hobi & Otomotif",
  "Mainan & Edukasi Anak",
  "Fashion Wanita",
  "Fashion Pria",
  "Rumah Tangga & Dapur",
  "Makanan & Minuman",
  "Lainnya",
];

export async function POST(req: Request) {
  const auth = await requireAuthUser(req);
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.slice(0, 200) : "";
    const description = typeof body?.description === "string" ? body.description.slice(0, 300) : "";
    const productText = `${name} ${description}`.trim();

    if (productText.length < 3) {
      return NextResponse.json({ category: "" });
    }

    const apiKey =
      process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY belum diatur di Environment Variables." },
        { status: 500 }
      );
    }

    const prompt = `Kamu adalah asisten katalog marketplace Indonesia.
Tentukan SATU kategori/jenis produk yang paling tepat untuk produk berikut:
"${productText}"

Pilih dari daftar ini jika cocok, atau buat 1 kategori singkat (maks 3 kata) yang lebih akurat:
${ALLOWED_CATEGORIES.join(", ")}

Balas HANYA nama kategorinya saja, tanpa tanda kutip, tanpa penjelasan, tanpa titik.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 20,
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[detect-category] Gemini API error:", res.status, errText.slice(0, 300));
      return NextResponse.json(
        { error: "Layanan deteksi kategori sedang sibuk. Silakan coba lagi." },
        { status: 502 }
      );
    }

    const data = await res.json();
    const rawCategory =
      data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "Lainnya";
    const cleanCategory = rawCategory.replace(/["'`.*#]/g, "").trim();

    return NextResponse.json({ category: cleanCategory });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Gagal mendeteksi kategori.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}