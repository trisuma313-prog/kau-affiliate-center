import { NextResponse } from "next/server";
import { requireAuthUser } from "../../../src/lib/server-security";
import fs from "fs";
import path from "path";
import os from "os";

export const dynamic = "force-dynamic";

const BUS_FILE = path.join(os.homedir(), ".trisuma-bus", "shared-bus.json");

async function authorizeAgentBus(req: Request): Promise<NextResponse | null> {
  const isProdRuntime = Boolean(process.env.VERCEL) || process.env.NODE_ENV === "production";
  const host = (req.headers.get("host") || "").toLowerCase();
  const isLoopback =
    host === "localhost" ||
    host.startsWith("localhost:") ||
    host === "127.0.0.1" ||
    host.startsWith("127.0.0.1:");
  if (!isProdRuntime && isLoopback) {
    return null;
  }
  const auth = await requireAuthUser(req, { adminOnly: true });
  return auth.ok ? null : auth.response;
}

function readBus() {
  if (!fs.existsSync(BUS_FILE)) {
    return { updatedAt: new Date().toISOString(), agents: {}, messages: [] };
  }
  return JSON.parse(fs.readFileSync(BUS_FILE, "utf-8"));
}

export async function GET(req: Request) {
  const denied = await authorizeAgentBus(req);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(req.url);
    const target = searchParams.get("to") || "kau-affiliate-center";
    const bus = readBus();
    const messages = (bus.messages || []).filter(
      (m: { to?: string }) => m.to === target || m.to === "all" || target === "all"
    );
    return NextResponse.json({
      ok: true,
      updatedAt: bus.updatedAt,
      agents: bus.agents || {},
      messages: messages.slice(0, 20),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: "Gagal memproses bus pesan.", messages: [] },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const denied = await authorizeAgentBus(req);
  if (denied) return denied;
  try {
    const body = await req.json();
    const bus = readBus();
    const msg = {
      id: "msg-" + Date.now(),
      from: body.from || "kau-affiliate-center",
      to: body.to || "trisuma-pc-agent",
      task: String(body.task || "").trim(),
      status: "pending",
      createdAt: new Date().toISOString(),
    };
    if (!msg.task) {
      return NextResponse.json({ ok: false, error: "Pesan kosong" }, { status: 400 });
    }
    if (msg.task.length > 5000) {
      return NextResponse.json({ ok: false, error: "Pesan terlalu panjang." }, { status: 400 });
    }
    bus.messages = [msg, ...(bus.messages || [])].slice(0, 100);
    bus.updatedAt = new Date().toISOString();
    fs.mkdirSync(path.dirname(BUS_FILE), { recursive: true });
    fs.writeFileSync(BUS_FILE, JSON.stringify(bus, null, 2), "utf-8");
    return NextResponse.json({ ok: true, message: msg });
  } catch (err) {
    return NextResponse.json({ ok: false, error: "Gagal memproses bus pesan." }, { status: 500 });
  }
}
