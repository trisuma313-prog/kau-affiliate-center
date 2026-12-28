"use client";

import { useEffect, useState } from "react";
import { authorizedFetch } from "../lib/auth-fetch";

interface BusMessage {
  id: string;
  from: string;
  to: string;
  task: string;
  status: string;
  createdAt: string;
}

export default function AgentBusInbox() {
  const [messages, setMessages] = useState<BusMessage[]>([]);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setInterval> | null = null;
    const load = () => {
      authorizedFetch("/api/agent-bus?to=kau-affiliate-center")
        .then((r) => {
          if (r.status === 401 || r.status === 403 || r.status === 404) {
            if (timer) {
              clearInterval(timer);
              timer = null;
            }
            return null;
          }
          return r.ok ? r.json() : null;
        })
        .then((json) => {
          if (active && json?.ok) setMessages(json.messages || []);
        })
        .catch(() => {});
    };
    load();
    timer = setInterval(load, 5000);
    return () => {
      active = false;
      if (timer) clearInterval(timer);
    };
  }, []);

  if (messages.length === 0) return null;

  async function handleCopyAll() {
    const combined = messages
      .slice(0, 5)
      .map((m, i) => `=== Briefing ${i + 1} (${m.from}) ===\n${m.task}`)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(combined);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      window.prompt("Salin semua briefing:", combined);
    }
  }

  return (
    <div
      style={{ backgroundColor: "#ecfeff", borderColor: "#06b6d4" }}
      className="mb-3 rounded-xl border p-3 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <p
          style={{ color: "#0e7490" }}
          className="text-[11px] font-bold uppercase tracking-wide"
        >
          Inbox Lintas-Agen ({messages.length})
        </p>
        <button
          type="button"
          onClick={() => void handleCopyAll()}
          style={{ backgroundColor: "#0891b2", color: "#ffffff" }}
          className="rounded-lg px-2.5 py-1 text-[11px] font-semibold active:scale-95"
        >
          {copiedAll ? "✅ Tersalin Semua" : "📋 Salin Semua"}
        </button>
      </div>
      <div className="mt-2 space-y-2">
        {messages.slice(0, 5).map((m) => (
          <div
            key={m.id}
            style={{ backgroundColor: "#ffffff", color: "#0f172a" }}
            className="rounded-lg border border-slate-200 p-2.5 text-xs shadow-sm"
          >
            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
              <span>Dari: {m.from}</span>
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">
                {m.status}
              </span>
            </div>
            <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-800">
              {m.task}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}