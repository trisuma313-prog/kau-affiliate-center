"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { supabasePublic as supabase } from "../../src/lib/supabase";

type ResearchItem = {
  id: number;
  item_name: string;
  category: string;
  budget_note: string | null;
  problem_note: string | null;
  requester_name: string | null;
  votes: number;
  status: string;
  created_at: string;
};

const STORAGE_KEY = "kau_research_requests_v1";

const CATEGORIES = [
  "Dapur & Masak",
  "Rumah Tangga",
  "Anak & Edukasi",
  "Elektronik & Gadget",
  "Otomotif & Harian",
  "Fashion & Perawatan",
];

export default function ResearchRadarPage() {
  const [items, setItems] = useState<ResearchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingCloud, setUsingCloud] = useState(true);

  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [budgetNote, setBudgetNote] = useState("");
  const [problemNote, setProblemNote] = useState("");
  const [requesterName, setRequesterName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [votedIds, setVotedIds] = useState<number[]>([]);

  useEffect(() => {
    let active = true;
    supabase
      .from("research_requests")
      .select("*")
      .order("votes", { ascending: false })
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (!error && data) {
          setUsingCloud(true);
          setItems(data as ResearchItem[]);
        } else {
          setUsingCloud(false);
          try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) setItems(JSON.parse(raw));
          } catch {
            setItems([]);
          }
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function saveLocalFallback(next: ResearchItem[]) {
    setItems(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // abaikan error kuota storage
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!itemName.trim() || submitting) return;

    setSubmitting(true);
    setNotice(null);

    const payload = {
      item_name: itemName.trim(),
      category,
      budget_note: budgetNote.trim() || null,
      problem_note: problemNote.trim() || null,
      requester_name: requesterName.trim() || "Riset Sekitar / Penonton",
      votes: 1,
      status: "baru",
    };

    if (usingCloud) {
      const { data, error } = await supabase
        .from("research_requests")
        .insert([payload])
        .select()
        .single();

      if (!error && data) {
        setItems((prev) => [data as ResearchItem, ...prev]);
        setItemName("");
        setBudgetNote("");
        setProblemNote("");
        setNotice("✅ Catatan kebutuhan tersimpan ke Radar Riset KAU!");
        setSubmitting(false);
        return;
      }
    }

    const localItem: ResearchItem = {
      id: Date.now(),
      ...payload,
      created_at: new Date().toISOString(),
    };
    saveLocalFallback([localItem, ...items]);
    setItemName("");
    setBudgetNote("");
    setProblemNote("");
    setNotice("✅ Catatan kebutuhan tersimpan ke Radar Riset!");
    setSubmitting(false);
  }

  async function handleUpvote(item: ResearchItem) {
    if (votedIds.includes(item.id)) return;
    setVotedIds((prev) => [...prev, item.id]);

    const nextVotes = (item.votes || 1) + 1;
    const updated = items.map((it) =>
      it.id === item.id ? { ...it, votes: nextVotes } : it
    );
    setItems(updated);

    if (usingCloud) {
      const { data: serverVotes, error } = await supabase.rpc(
        "upvote_research_request",
        { p_id: item.id }
      );
      if (!error && typeof serverVotes === "number") {
        setItems((prev) =>
          prev.map((it) =>
            it.id === item.id ? { ...it, votes: serverVotes } : it
          )
        );
      } else if (error) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === item.id ? { ...it, votes: item.votes } : it
          )
        );
        setVotedIds((prev) => prev.filter((id) => id !== item.id));
      }
    } else {
      saveLocalFallback(updated);
    }
  }

  return (
    <div className="min-h-screen bg-[#040711] text-slate-100">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {/* Header Radar Riset */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold text-cyan-300">
              📡 Radar Kebutuhan Sekitar & Request Penonton
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Riset & Request Barang Pilihan
            </h1>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Catat barang yang sedang dicari warga sekitar atau penonton FB Pro{" "}
              <span className="font-semibold text-amber-300">Tri SuMa</span> untuk dicarikan promo terbaiknya.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/bio"
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-400/50"
            >
              ← Bio Tri SuMa
            </Link>
            <Link
              href="/products/new"
              className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              + Tambah ke Katalog
            </Link>
          </div>
        </header>

        {/* Form Input Kebutuhan / Request */}
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4 rounded-3xl border border-slate-800 bg-slate-900/75 p-5 shadow-xl"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              📝 Catat Kebutuhan / Request Barang Baru
            </h2>
            <span className="text-[11px] text-slate-400">
              {usingCloud ? "🟢 Sinkron Cloud" : "🟡 Mode Lokal"}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Nama Barang / Kebutuhan *
              </label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="Contoh: Rak Bumbu Dapur Putar / Lampu Belajar Anak"
                className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Kategori Kebutuhan
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {CATEGORIES.map((c) => {
                  const active = category === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "border-cyan-400/70 bg-cyan-500/20 text-cyan-200"
                          : "border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Kisaran Budget (Opsional)
              </label>
              <input
                type="text"
                value={budgetNote}
                onChange={(e) => setBudgetNote(e.target.value)}
                placeholder="Contoh: Di bawah Rp 50.000"
                className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Sumber / Nama Pengusul (Opsional)
              </label>
              <input
                type="text"
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="Contoh: Ibu RT / Grup WA / Penonton FB"
                className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Masalah yang Ingin Dipecahkan (Bahan Konten Edukasi)
            </label>
            <textarea
              rows={2}
              value={problemNote}
              onChange={(e) => setProblemNote(e.target.value)}
              placeholder="Contoh: Meja dapur sempit jadi berantakan, butuh rak susun hemat tempat..."
              className="mt-1 w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {notice ? (
              <p className="text-xs font-medium text-emerald-400">{notice}</p>
            ) : (
              <p className="text-xs text-slate-400">
                Setiap catatan otomatis bisa dijadikan ide konten animasi & produk affiliate.
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || !itemName.trim()}
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:from-cyan-300 hover:to-blue-400 disabled:opacity-50 sm:text-sm"
            >
              {submitting ? "Menyimpan..." : "Simpan ke Radar Riset"}
            </button>
          </div>
        </form>

        {/* Daftar Kebutuhan Terkumpul */}
        <section className="mt-7 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-amber-300">
            🔥 Daftar Permintaan & Riset Terkumpul ({items.length})
          </h2>

          {loading ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
              Memuat radar riset...
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
              Belum ada catatan riset. Masukkan temuan kebutuhan sekitar pertama di formulir atas!
            </div>
          ) : (
            items.map((item) => {
              const alreadyVoted = votedIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/75 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 font-semibold text-cyan-300">
                        {item.category}
                      </span>
                      {item.budget_note && (
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-300">
                          💰 {item.budget_note}
                        </span>
                      )}
                      {item.requester_name && (
                        <span className="text-slate-400">
                          • Dari: {item.requester_name}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-white">
                      {item.item_name}
                    </h3>

                    {item.problem_note && (
                      <p className="text-xs leading-relaxed text-slate-300">
                        “{item.problem_note}”
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleUpvote(item)}
                      disabled={alreadyVoted}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        alreadyVoted
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                          : "border-slate-700 bg-slate-950 text-slate-200 hover:border-amber-400/50"
                      }`}
                    >
                      👍 Butuh ({item.votes || 1})
                    </button>

                    <Link
                      href="/products/new"
                      className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                    >
                      + Proses Produk
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}