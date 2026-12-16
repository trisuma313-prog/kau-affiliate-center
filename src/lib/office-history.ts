import { supabase } from "./supabase";

export interface BriefingRecord {
  id?: string;
  track: string;
  command: string;
  responses: unknown;
  created_at?: string;
}

export async function loadOfficeBriefings(track: string): Promise<BriefingRecord[]> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;

    let query = supabase
      .from("office_briefings")
      .select("id, track, command, responses, created_at")
      .eq("track", track)
      .order("created_at", { ascending: true })
      .limit(50);

    if (uid) {
      query = query.eq("user_id", uid);
    }

    const { data, error } = await query;
    if (error || !data) return [];
    return data as BriefingRecord[];
  } catch {
    return [];
  }
}

export async function saveOfficeBriefing(record: BriefingRecord): Promise<void> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    await supabase.from("office_briefings").insert({
      user_id: userData.user?.id ?? null,
      track: record.track,
      command: record.command,
      responses: record.responses,
    });
  } catch {
    // Tetap berjalan mulus walau tabel belum dibuat
  }
}

export function exportBriefingsMarkdown(records: BriefingRecord[], trackLabel: string): void {
  const dateStr = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const lines = [
    `# Laporan Briefing KAU Tower — ${trackLabel}`,
    `Tanggal Ekspor: ${dateStr}`,
    `Total Instruksi: ${records.length}`,
    "",
    "---",
    "",
  ];

  records.forEach((item, idx) => {
    lines.push(`## ${idx + 1}. Instruksi: ${item.command}`);
    if (item.created_at) {
      lines.push(`*Waktu: ${new Date(item.created_at).toLocaleString("id-ID")}*`);
    }
    lines.push("");
    if (Array.isArray(item.responses)) {
      item.responses.forEach((r: Record<string, unknown>) => {
        lines.push(`- **${String(r.agent || r.name || "Agen")}**: ${String(r.message || r.reply || r.text || "")}`);
      });
    } else if (typeof item.responses === "string") {
      lines.push(item.responses);
    }
    lines.push("", "---", "");
  });

  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Laporan-KAU-Tower-${Date.now()}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
