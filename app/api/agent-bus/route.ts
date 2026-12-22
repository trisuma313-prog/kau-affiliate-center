import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";

export const dynamic = "force-dynamic";

const BUS_FILE = path.join(os.homedir(), ".trisuma-bus", "shared-bus.json");

function readBus() {
  if (!fs.existsSync(BUS_FILE)) {
    return { updatedAt: new Date().toISOString(), agents: {}, messages: [] };
  }
  return JSON.parse(fs.readFileSync(BUS_FILE, "utf-8"));
}

export async function GET(req: Request) {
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
      { ok: false, error: String(err), messages: [] },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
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
    bus.messages = [msg, ...(bus.messages || [])].slice(0, 100);
    bus.updatedAt = new Date().toISOString();
    fs.mkdirSync(path.dirname(BUS_FILE), { recursive: true });
    fs.writeFileSync(BUS_FILE, JSON.stringify(bus, null, 2), "utf-8");
    return NextResponse.json({ ok: true, message: msg });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
