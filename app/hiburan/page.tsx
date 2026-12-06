"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabasePublic as supabase } from "../../src/lib/supabase";

type EduProduct = {
  id: number;
  name: string;
  marketplace: string | null;
  category: string | null;
  image_url: string | null;
};

type StoryEpisode = {
  id: string;
  badge: string;
  title: string;
  duration: string;
  summary: string;
  moral: string;
  accent: string;
};

type QuizQuestion = {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
};

const STORY_EPISODES: StoryEpisode[] = [
  {
    id: "ep-1",
    badge: "🍎 Seri Dongeng Edukasi Anak",
    title: "Apel Ajaib & Rahasia Berbagi",
    duration: "Kisah 2 Menit",
    summary:
      "Mimi menemukan sebutir apel emas di kebun kakek yang hanya bersinar cerah setiap kali ia berbagi kebaikan dan membantu teman di sekitarnya.",
    moral:
      "Pesan Edukasi: Kebahagiaan sejati tumbuh saat anak belajar jujur, peduli sesama, dan gemar berbagi.",
    accent: "from-amber-400/20 to-orange-500/10 border-amber-400/35",
  },
  {
    id: "ep-2",
    badge: "🍳 Seri Animasi Dapur Cerdas",
    title: "3 Kebiasaan Dapur Hemat Waktu & Bebas Bau",
    duration: "Edukasi Rumah Tangga",
    summary:
      "Animasi praktis cara merawat peralatan dapur elektronik mini agar mata pisau tetap tajam, motor awet, dan bebas bau sisa bumbu.",
    moral:
      "Tips Praktis: Bilas air hangat + 1 tetes sabun segera setelah dipakai dan pastikan tutup port charger rapat.",
    accent: "from-pink-400/20 to-rose-500/10 border-pink-400/35",
  },
  {
    id: "ep-3",
    badge: "🌱 Seri Karya & Kebiasaan Baik",
    title: "Langkah Kecil Menuju Keluarga Mandiri",
    duration: "Inspirasi Keluarga",
    summary:
      "Kisah bagaimana kebiasaan mencatat kebutuhan rumah tangga sebelum belanja membantu keluarga lebih hemat dan terhindar dari belanja impulsif.",
    moral:
      "Pesan Edukasi: Mulai dari langkah kecil yang konsisten setiap hari untuk hasil besar di masa depan.",
    accent: "from-cyan-400/20 to-blue-500/10 border-cyan-400/35",
  },
];

const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    question:
      "Bagaimana cara paling aman dan awet membersihkan blender/chopper mini setelah menghaluskan bumbu?",
    options: [
      "Merendam seluruh mesin ke dalam baskom air",
      "Isi air hangat + 1 tetes sabun, nyalakan 5 detik, lalu bilas dengan port charger tertutup",
      "Mendiamkannya semalaman agar sisa bumbu mengering",
    ],
    answerIndex: 1,
    explanation:
      "Air hangat dan 1 tetes sabun meluruhkan minyak bumbu dalam 5 detik tanpa merusak motor listrik.",
  },
  {
    question:
      "Manakah kebiasaan belanja rumah tangga yang paling membantu menghemat pengeluaran bulanan?",
    options: [
      "Membeli setiap barang yang sedang diskon besar meski tidak butuh",
      "Mencatat daftar kebutuhan nyata terlebih dahulu sebelum membuka toko online",
      "Selalu membeli barang tanpa membaca ulasan pembeli",
    ],
    answerIndex: 1,
    explanation:
      "Daftar kebutuhan membantu keluarga fokus pada barang yang benar-benar bermanfaat sehari-hari.",
  },
  {
    question:
      "Saat melihat tautan promo di media sosial, ciri tautan belanja yang aman adalah...",
    options: [
      "Langsung mengarah ke halaman resmi aplikasi marketplace (Shopee / Tokopedia / TikTok Shop)",
      "Meminta PIN ATM atau kode OTP SMS",
      "Menyuruh mengunduh file aplikasi asing di luar toko resmi",
    ],
    answerIndex: 0,
    explanation:
      "Tautan affiliate resmi selalu mengantar pembeli langsung ke aplikasi marketplace resmi tanpa meminta data rahasia.",
  },
  {
    question:
      "Nilai utama apa yang paling penting ditanamkan pada anak sejak usia dini melalui cerita edukasi?",
    options: [
      "Kejujuran, rasa ingin tahu positif, dan semangat berbagi",
      "Bermain gawai tanpa batas waktu",
      "Takut mencoba hal baru karena khawatir salah",
    ],
    answerIndex: 0,
    explanation:
      "Cerita edukasi membantu anak menyerap nilai karakter baik lewat imajinasi yang menyenangkan.",
  },
  {
    question:
      "Jika warga sekitar membutuhkan barang tertentu namun bingung mencari yang awet & terjangkau, di mana mereka bisa mengusulkannya?",
    options: [
      "Di halaman Radar Riset & Request Barang Tri SuMa (/riset)",
      "Menunggu tanpa mencatat kebutuhan",
      "Membeli barang secara acak tanpa perbandingan",
    ],
    answerIndex: 0,
    explanation:
      "Lewat halaman /riset, tim KAU membantu mencarikan produk ber-rating tinggi sesuai anggaran.",
  },
];

function slugifySegment(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function buildHiburanGoHref(p: EduProduct): string {
  const nameSlug = slugifySegment(p.name) || "produk";
  const storeSlug = slugifySegment(p.marketplace || "shopee");
  const fullSlug =
    storeSlug && !nameSlug.endsWith(storeSlug)
      ? `${nameSlug}-${storeSlug}`
      : nameSlug;
  return `/go/${p.id}-${fullSlug}?src=hiburan`;
}

export default function PublicEntertainmentHubPage() {
  const [activeStoryId, setActiveStoryId] = useState<string>(STORY_EPISODES[0].id);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [products, setProducts] = useState<EduProduct[]>([]);

  useEffect(() => {
    let active = true;
    supabase
      .from("products")
      .select("id, name, marketplace, category, image_url")
      .eq("status", "active")
      .order("click_count", { ascending: false })
      .limit(4)
      .then(({ data }) => {
        if (!active) return;
        setProducts((data as EduProduct[]) ?? []);
      });
    return () => {
      active = false;
    };
  }, []);

  const currentQuestion = QUIZ_QUESTIONS[qIndex];
  const activeStory =
    STORY_EPISODES.find((s) => s.id === activeStoryId) || STORY_EPISODES[0];

  function handleAnswer(idx: number) {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    if (idx === currentQuestion.answerIndex) {
      setScore((prev) => prev + 20);
    }
  }

  function handleNextQuestion() {
    if (qIndex + 1 < QUIZ_QUESTIONS.length) {
      setQIndex((prev) => prev + 1);
      setSelectedOption(null);
    } else {
      setQuizFinished(true);
    }
  }

  function resetQuiz() {
    setQIndex(0);
    setSelectedOption(null);
    setScore(0);
    setQuizFinished(false);
  }

  async function shareQuizResult() {
    const url = `${window.location.origin}/hiburan`;
    const text = `Aku dapat skor ${score}/100 di Kuis Edukasi & Keluarga Tri SuMa! Yuk coba mainkan juga di ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Zona Edukasi & Hiburan Tri SuMa", text, url });
      } else {
        await navigator.clipboard.writeText(text);
        setShareNotice("✅ Skor & link permainan tersalin! Siap dibagikan ke WA/FB.");
        setTimeout(() => setShareNotice(null), 2600);
      }
    } catch {
      // pengguna membatalkan share
    }
  }

  return (
    <div className="min-h-screen bg-[#040711] text-slate-100">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {/* Header Zona Edukasi & Hiburan Publik */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/35 bg-fuchsia-500/15 px-3 py-1 text-[11px] font-semibold text-fuchsia-200">
              🎬 Zona Edukasi, Cerita & Hiburan Keluarga
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Panggung Kreatif & Hiburan Tri SuMa
            </h1>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Nikmati kisah edukasi ringan, uji wawasan keluarga lewat kuis interaktif, dan temukan barang bermanfaat.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/bio"
              className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:border-amber-400/50"
            >
              👤 Bio Tri SuMa
            </Link>
            <Link
              href="/riset"
              className="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:border-cyan-400/50"
            >
              💡 Request Barang
            </Link>
          </div>
        </header>

        {/* Bagian 1: Galeri Cerita & Edukasi Interaktif */}
        <section className="mt-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-amber-300">
              📖 Pojok Cerita & Animasi Edukasi
            </h2>
            <span className="text-xs text-slate-400">
              Pilih episode di bawah
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {STORY_EPISODES.map((ep) => {
              const isSelected = ep.id === activeStoryId;
              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => setActiveStoryId(ep.id)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? `bg-gradient-to-br ${ep.accent} shadow-lg`
                      : "border-slate-800 bg-slate-900/70 hover:border-slate-700"
                  }`}
                >
                  <span className="text-[11px] font-semibold text-slate-300">
                    {ep.badge}
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold text-white">
                    {ep.title}
                  </h3>
                  <p className="mt-1 text-[11px] text-slate-400">{ep.duration}</p>
                </button>
              );
            })}
          </div>

          {/* Layar Baca Episode Terpilih */}
          <div className="rounded-3xl border border-slate-800 bg-slate-900/85 p-5 sm:p-6">
            <span className="rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-semibold text-amber-300">
              {activeStory.badge} • {activeStory.duration}
            </span>
            <h3 className="mt-3 text-xl font-extrabold text-white">
              {activeStory.title}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
              {activeStory.summary}
            </p>
            <div className="mt-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-200">
              ✨ {activeStory.moral}
            </div>
          </div>
        </section>

        {/* Bagian 2: Mini-Game Kuis Cerdas Keluarga */}
        <section className="mt-8 rounded-3xl border border-fuchsia-500/30 bg-gradient-to-b from-slate-900/95 to-slate-950 p-5 shadow-2xl sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-fuchsia-300">
                🎮 Permainan Interaktif Semua Usia
              </span>
              <h2 className="mt-0.5 text-lg font-extrabold text-white">
                Kuis Cerdas Keluarga & Rumah Tangga
              </h2>
            </div>
            <div className="rounded-2xl border border-amber-400/35 bg-amber-400/15 px-3.5 py-1.5 text-xs font-bold text-amber-300">
              Skor Kamu: {score} / 100
            </div>
          </div>

          {quizFinished ? (
            <div className="py-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-400 to-fuchsia-500 text-3xl">
                🏆
              </div>
              <h3 className="mt-3 text-xl font-extrabold text-white">
                Hebat! Skor Akhir Kamu: {score} / 100
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-300 sm:text-sm">
                {score >= 80
                  ? "Luar biasa! Kamu sangat cerdas mengatur kebutuhan keluarga dan paham literasi digital."
                  : "Keren! Terus ikuti konten animasi edukasi Tri SuMa untuk tips bermanfaat setiap hari."}
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={shareQuizResult}
                  className="rounded-xl bg-gradient-to-r from-fuchsia-500 to-pink-500 px-5 py-2.5 text-xs font-bold text-white shadow-lg hover:from-fuchsia-400 hover:to-pink-400"
                >
                  📤 Bagikan Skor ke Teman
                </button>
                <button
                  type="button"
                  onClick={resetQuiz}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50"
                >
                  🔄 Main Lagi
                </button>
              </div>
              {shareNotice && (
                <p className="mt-3 text-xs font-medium text-emerald-400">
                  {shareNotice}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  Pertanyaan {qIndex + 1} dari {QUIZ_QUESTIONS.length}
                </span>
                <span>+20 poin tiap jawaban tepat</span>
              </div>

              <p className="text-base font-bold leading-snug text-white">
                {currentQuestion.question}
              </p>

              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const isAnswered = selectedOption !== null;
                  const isCorrect = idx === currentQuestion.answerIndex;
                  const isPicked = idx === selectedOption;

                  let btnStyle =
                    "border-slate-800 bg-slate-900/90 text-slate-200 hover:border-fuchsia-400/50";
                  if (isAnswered) {
                    if (isCorrect) {
                      btnStyle =
                        "border-emerald-400 bg-emerald-500/20 text-emerald-200 font-semibold";
                    } else if (isPicked) {
                      btnStyle =
                        "border-rose-400 bg-rose-500/20 text-rose-200";
                    } else {
                      btnStyle =
                        "border-slate-800/60 bg-slate-950/50 text-slate-500";
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleAnswer(idx)}
                      disabled={isAnswered}
                      className={`w-full rounded-2xl border px-4 py-3 text-left text-xs transition sm:text-sm ${btnStyle}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-950/90 p-3.5">
                  <p className="text-xs text-slate-300">
                    💡 {currentQuestion.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="shrink-0 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    {qIndex + 1 < QUIZ_QUESTIONS.length
                      ? "Soal Berikutnya →"
                      : "Lihat Skor Akhir 🏆"}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Bagian 3: Rekomendasi Perlengkapan Pilihan (Jembatan Halus Affiliate) */}
        {products.length > 0 && (
          <section className="mt-8 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wider text-amber-300">
                🛍️ Perlengkapan Praktis Pilihan Tri SuMa
              </h2>
              <Link
                href="/bio"
                className="text-xs text-slate-400 hover:text-amber-300"
              >
                Lihat Semua →
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {products.map((p) => (
                <a
                  key={p.id}
                  href={buildHiburanGoHref(p)}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5 transition hover:border-amber-400/50"
                >
                  <div className="min-w-0">
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                      {p.marketplace || "Shopee"}
                    </span>
                    <h3 className="mt-1 truncate text-sm font-bold text-white">
                      {p.name}
                    </h3>
                  </div>
                  <span className="shrink-0 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950">
                    Cek →
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}