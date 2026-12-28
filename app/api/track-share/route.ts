import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const MAX_IDS_PER_REQUEST = 50;
const UPDATE_BATCH_SIZE = 10;

interface TrackSharePayload {
  productIds?: unknown;
  channel?: unknown;
}

function parseProductIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<number>();
  for (const item of raw) {
    const str = String(item ?? "").trim();
    if (!/^\d+$/.test(str)) continue;
    const num = Number(str);
    if (Number.isFinite(num) && num > 0) {
      unique.add(num);
    }
    if (unique.size >= MAX_IDS_PER_REQUEST) break;
  }
  return Array.from(unique);
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!token) {
    return NextResponse.json(
      { error: "Sesi login diperlukan." },
      { status: 401 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      { error: "Konfigurasi Supabase server belum lengkap." },
      { status: 500 }
    );
  }

  // Client memakai JWT user agar isolasi multi-tenant (RLS) tetap ditegakkan DB
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: authData, error: authErr } = await supabase.auth.getUser(token);
  if (authErr || !authData?.user) {
    return NextResponse.json(
      { error: "Token login tidak valid atau sudah kedaluwarsa." },
      { status: 401 }
    );
  }

  let body: TrackSharePayload;
  try {
    body = (await req.json()) as TrackSharePayload;
  } catch {
    return NextResponse.json(
      { error: "Format payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const productIds = parseProductIds(body?.productIds);
  if (productIds.length === 0) {
    return NextResponse.json(
      { error: "Daftar productIds kosong atau tidak valid." },
      { status: 400 }
    );
  }

  const userId = authData.user.id;
  const nowIso = new Date().toISOString();

  const { data: ownedRows, error: fetchErr } = await supabase
    .from("products")
    .select("id, share_count")
    .in("id", productIds)
    .eq("user_id", userId);

  if (fetchErr) {
    return NextResponse.json(
      { error: `Gagal memeriksa produk: ${fetchErr.message}` },
      { status: 500 }
    );
  }

  const rows = ownedRows ?? [];
  if (rows.length === 0) {
    return NextResponse.json({
      ok: true,
      updatedIds: [],
      updatedCount: 0,
      counts: {},
    });
  }

  const updatedIds: number[] = [];
  const counts: Record<string, number> = {};
  const updateErrors: string[] = [];

  for (let i = 0; i < rows.length; i += UPDATE_BATCH_SIZE) {
    const batch = rows.slice(i, i + UPDATE_BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async (row) => {
        const pid = Number(row.id);
        const nextCount = Number(row.share_count || 0) + 1;
        const { error: updErr } = await supabase
          .from("products")
          .update({ share_count: nextCount, last_shared_at: nowIso })
          .eq("id", pid)
          .eq("user_id", userId);

        if (updErr) {
          return { ok: false as const, error: updErr.message };
        }
        return { ok: true as const, pid, nextCount };
      })
    );

    for (const r of results) {
      if (r.ok) {
        updatedIds.push(r.pid);
        counts[String(r.pid)] = r.nextCount;
      } else {
        updateErrors.push(r.error);
      }
    }
  }

  if (rows.length > 0 && updatedIds.length === 0) {
    return NextResponse.json(
      { error: updateErrors[0] || "Gagal memperbarui hitungan sebar." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    updatedIds,
    updatedCount: updatedIds.length,
    counts,
    warnings: updateErrors.length > 0 ? updateErrors : undefined,
  });
}