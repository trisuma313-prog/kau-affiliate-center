import { timingSafeEqual } from "node:crypto";
import { lookup } from "node:dns/promises";
import net from "node:net";
import { NextResponse } from "next/server";
import {
  createClient,
  type SupabaseClient,
  type User,
} from "@supabase/supabase-js";

export type AuthCheckResult =
  | { ok: true; user: User; supabase: SupabaseClient }
  | { ok: false; response: NextResponse };

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

export async function requireAuthUser(
  req: Request,
  options?: { adminOnly?: boolean }
): Promise<AuthCheckResult> {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!token || !supabaseUrl || !supabaseKey) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sesi login diperlukan." },
        { status: 401 }
      ),
    };
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Token login tidak valid atau kedaluwarsa." },
        { status: 401 }
      ),
    };
  }

  if (options?.adminOnly) {
    const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL?.trim().toLowerCase();
    const userEmail = (data.user.email ?? "").trim().toLowerCase();
    if (!adminEmail || userEmail !== adminEmail) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Akses dikunci khusus admin." },
          { status: 403 }
        ),
      };
    }
  }

  return { ok: true, user: data.user, supabase };
}

export function timingSafeEquals(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true; // multicast & reserved
  return false;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const norm = rawIp.trim().toLowerCase().split("%")[0].replace(/^\[|\]$/g, "");
  const ipVer = net.isIP(norm);
  if (ipVer === 4) return isPrivateIpv4(norm);
  if (ipVer !== 6) return true;

  if (norm === "::" || norm === "::1") return true;

  if (norm.startsWith("::ffff:")) {
    const rest = norm.slice(7);
    if (net.isIPv4(rest)) return isPrivateIpv4(rest);
    const hexMatch = rest.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      return isPrivateIpv4(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    return true;
  }

  if (norm.startsWith("::")) {
    const rest = norm.slice(2);
    if (net.isIPv4(rest)) return isPrivateIpv4(rest);
  }

  const firstHextet = norm.split(":")[0] || "0";
  const val = parseInt(firstHextet, 16);
  if (!Number.isNaN(val)) {
    if (val >= 0xfc00 && val <= 0xfdff) return true; // ULA fc00::/7
    if (val >= 0xfe80 && val <= 0xfebf) return true; // Link-local fe80::/10
    if (val >= 0xff00 && val <= 0xffff) return true; // Multicast ff00::/8
  }
  if (/^2001:0?db8:/i.test(norm)) return true; // Documentation
  if (/^64:ff9b:/i.test(norm)) return true; // NAT64 prefix
  return false;
}

export async function assertSafeExternalUrl(rawUrl: string): Promise<string> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new UnsafeUrlError("Format URL tidak valid.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new UnsafeUrlError("Hanya protokol HTTP/HTTPS yang diizinkan.");
  }
  if (parsed.username || parsed.password) {
    throw new UnsafeUrlError("URL dengan kredensial tidak diizinkan.");
  }
  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    throw new UnsafeUrlError("Port URL non-standar tidak diizinkan.");
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  ) {
    throw new UnsafeUrlError("Host lokal atau internal tidak diizinkan.");
  }

  if (net.isIP(host) !== 0) {
    if (isPrivateOrReservedIp(host)) {
      throw new UnsafeUrlError("Alamat IP privat/internal tidak diizinkan.");
    }
    return parsed.toString();
  }

  let records: Array<{ address: string }>;
  try {
    records = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new UnsafeUrlError("Domain tidak dapat diresolusi.");
  }

  if (records.length === 0 || records.some((r) => isPrivateOrReservedIp(r.address))) {
    throw new UnsafeUrlError("Domain mengarah ke alamat IP internal yang diblokir.");
  }

  return parsed.toString();
}

export async function safeFetchExternal(
  rawUrl: string,
  options: {
    method?: "GET" | "HEAD";
    headers?: Record<string, string>;
    timeoutMs?: number;
    maxRedirects?: number;
  } = {}
): Promise<{ response: Response; finalUrl: string }> {
  const method = options.method ?? "GET";
  const timeoutMs = options.timeoutMs ?? 6000;
  const maxRedirects = options.maxRedirects ?? 5;
  const deadline = Date.now() + timeoutMs;
  let currentUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await assertSafeExternalUrl(currentUrl);
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      const err = new Error("Waktu tunggu habis.");
      err.name = "AbortError";
      throw err;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remaining);
    let response: Response;
    try {
      response = await fetch(safeUrl, {
        method,
        headers: options.headers,
        redirect: "manual",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    if (
      response.status === 301 ||
      response.status === 302 ||
      response.status === 303 ||
      response.status === 307 ||
      response.status === 308
    ) {
      const location = response.headers.get("location");
      if (!location) {
        return { response, finalUrl: safeUrl };
      }
      if (hop === maxRedirects) {
        response.body?.cancel().catch(() => {});
        throw new UnsafeUrlError("Terlalu banyak pengalihan URL.");
      }
      response.body?.cancel().catch(() => {});
      try {
        currentUrl = new URL(location, safeUrl).toString();
      } catch {
        throw new UnsafeUrlError("Tujuan redirect tidak valid.");
      }
      continue;
    }

    return { response, finalUrl: safeUrl };
  }

  throw new UnsafeUrlError("Terlalu banyak pengalihan URL.");
}

export async function readTextLimited(
  res: Response,
  maxBytes = 512 * 1024,
  timeoutMs = 6000
): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  const deadline = Date.now() + timeoutMs;

  try {
    while (true) {
      if (Date.now() > deadline) {
        await reader.cancel().catch(() => {});
        break;
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      const room = maxBytes - total;
      if (room <= 0) {
        await reader.cancel().catch(() => {});
        break;
      }
      if (value.byteLength > room) {
        chunks.push(value.subarray(0, room));
        total += room;
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } catch {
    await reader.cancel().catch(() => {});
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}