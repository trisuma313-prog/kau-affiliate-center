"use client";

import { useEffect, useState } from "react";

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

  useEffect(() => {
    let active = true;
    const load = () => {
      fetch("/api/agent-bus?to=kau-affiliate-center")
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (active && json?.ok) setMessages(json.messages || []);
        })
        .catch(() => {});
    };
    load();
    const t = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, []);

  if (messages.length === 0) return null;

  return (
    <div className="mb-3 rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-cyan-700">
        Inbox Lintas-Agen ({messages.length})
      </p>
      <div className="mt-2 space-y-2">
        {messages.slice(0, 3).map((m) => (
          <div
            key={m.id}
            className="rounded-lg border border-slate-200 bg-white p-2 text-xs shadow-sm"
          >
            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
              <span>Dari: {m.from}</span>
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">
                {m.status}
              </span>
            </div>
            <p className="mt-1 text-slate-800">{m.task}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
