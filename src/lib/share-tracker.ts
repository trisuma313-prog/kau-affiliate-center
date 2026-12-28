"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

export type ShareChannel =
  | "wa_status"
  | "wa_chat"
  | "fb"
  | "tiktok"
  | "ig"
  | "tg"
  | "copy_link"
  | "queue";

export interface ShareRecord {
  sharedAt: string;
  shareCount: number;
  syncedCount?: number;
  lastChannel: ShareChannel;
  channels: ShareChannel[];
}

export type ShareMap = Record<string, ShareRecord>;

export type ShareFilterMode = "all" | "unshared" | "shared";

export interface TrackableProduct {
  id: string | number;
  title?: string | null;
  name?: string | null;
}

export interface ShareSummary<T extends TrackableProduct> {
  total: number;
  sharedCount: number;
  unsharedCount: number;
  sharedItems: T[];
  unsharedItems: T[];
  percentDone: number;
}

const STORAGE_PREFIX = "kau_share_tracker_v1";
const CHANGE_EVENT = "kau-share-status-changed";
const EMPTY_SNAPSHOT = "{}";

function getStorageKey(scopeKey?: string | null): string {
  const safeScope = (scopeKey || "default")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_");
  return `${STORAGE_PREFIX}:${safeScope}`;
}

export function parseShareMap(raw: string): ShareMap {
  if (!raw) return {};
  try {
    const clean = raw.replace(/^\uFEFF/, "");
    const parsed: unknown = JSON.parse(clean);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as ShareMap;
  } catch {
    return {};
  }
}

export function readShareMap(scopeKey?: string | null): ShareMap {
  if (typeof window === "undefined") return {};
  try {
    const raw =
      window.localStorage.getItem(getStorageKey(scopeKey)) ?? EMPTY_SNAPSHOT;
    return parseShareMap(raw);
  } catch {
    return {};
  }
}

function writeShareMap(map: ShareMap, scopeKey?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    const key = getStorageKey(scopeKey);
    window.localStorage.setItem(key, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { key } }));
  } catch {
    // Abaikan jika storage penuh atau diblokir mode privat
  }
}

const SYNC_CHUNK_SIZE = 40;

function recordSyncedIds(syncedIds: string[], scopeKey?: string | null): void {
  if (syncedIds.length === 0 || typeof window === "undefined") return;
  const current = readShareMap(scopeKey);
  const next: ShareMap = { ...current };
  let changed = false;
  for (const rawId of syncedIds) {
    const id = String(rawId);
    const rec = next[id];
    if (!rec) continue;
    const prevSynced = Number(rec.syncedCount ?? 0);
    const maxShare = Number(rec.shareCount ?? 0);
    const nextSynced = Math.min(maxShare, prevSynced + 1);
    if (nextSynced !== prevSynced) {
      next[id] = { ...rec, syncedCount: nextSynced };
      changed = true;
    }
  }
  if (changed) writeShareMap(next, scopeKey);
}

async function syncSharesToServer(
  productIds: Array<string | number>,
  channel: ShareChannel,
  scopeKey?: string | null
): Promise<void> {
  if (typeof window === "undefined") return;
  const numericIds = Array.from(
    new Set(
      productIds
        .map((v) => String(v).trim())
        .filter((s) => /^\d+$/.test(s))
        .map((s) => Number(s))
        .filter((n) => Number.isFinite(n) && n > 0)
    )
  );
  if (numericIds.length === 0) return;
  try {
    const { supabase } = await import("./supabase");
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;

    for (let i = 0; i < numericIds.length; i += SYNC_CHUNK_SIZE) {
      const chunk = numericIds.slice(i, i + SYNC_CHUNK_SIZE);
      const res = await fetch("/api/track-share", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productIds: chunk, channel }),
        keepalive: true,
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { updatedIds?: Array<number | string> };
      if (Array.isArray(json.updatedIds) && json.updatedIds.length > 0) {
        recordSyncedIds(json.updatedIds.map(String), scopeKey);
      }
    }
  } catch {
    // Offline atau WebView diblokir: tetap aman tersimpan di localStorage
  }
}

export function markProductShared(
  productId: string | number,
  channel: ShareChannel = "wa_status",
  scopeKey?: string | null
): ShareMap {
  const id = String(productId);
  const current = readShareMap(scopeKey);
  const prev = current[id];
  const prevChannels = Array.isArray(prev?.channels) ? prev.channels : [];
  const nextChannels = prevChannels.includes(channel)
    ? prevChannels
    : [...prevChannels, channel];

  const next: ShareMap = {
    ...current,
    [id]: {
      sharedAt: new Date().toISOString(),
      shareCount: (prev?.shareCount ?? 0) + 1,
      syncedCount: Number(prev?.syncedCount ?? 0),
      lastChannel: channel,
      channels: nextChannels,
    },
  };
  writeShareMap(next, scopeKey);
  void syncSharesToServer([id], channel, scopeKey);
  return next;
}

export function markManyProductsShared(
  productIds: Array<string | number>,
  channel: ShareChannel = "queue",
  scopeKey?: string | null
): ShareMap {
  const current = readShareMap(scopeKey);
  const now = new Date().toISOString();
  const next: ShareMap = { ...current };

  for (const rawId of productIds) {
    const id = String(rawId);
    const prev = next[id];
    const prevChannels = Array.isArray(prev?.channels) ? prev.channels : [];
    next[id] = {
      sharedAt: now,
      shareCount: (prev?.shareCount ?? 0) + 1,
      syncedCount: Number(prev?.syncedCount ?? 0),
      lastChannel: channel,
      channels: prevChannels.includes(channel)
        ? prevChannels
        : [...prevChannels, channel],
    };
  }
  writeShareMap(next, scopeKey);
  void syncSharesToServer(productIds, channel, scopeKey);
  return next;
}

export function unmarkProductShared(
  productId: string | number,
  scopeKey?: string | null
): ShareMap {
  const id = String(productId);
  const current = readShareMap(scopeKey);
  if (!(id in current)) return current;
  const next: ShareMap = { ...current };
  delete next[id];
  writeShareMap(next, scopeKey);
  return next;
}

export function resetAllSharedStatus(scopeKey?: string | null): void {
  writeShareMap({}, scopeKey);
}

export function formatShareTimeId(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const diffMin = Math.floor((now.getTime() - d.getTime()) / 60000);

  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin} mnt lalu`;

  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  if (sameDay) return `Hari ini ${hh}.${mm}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();
  if (isYesterday) return `Kemarin ${hh}.${mm}`;

  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export function getShareSummary<T extends TrackableProduct>(
  products: T[],
  shareMap: ShareMap
): ShareSummary<T> {
  const sharedItems: T[] = [];
  const unsharedItems: T[] = [];

  for (const product of products) {
    if (shareMap[String(product.id)]) {
      sharedItems.push(product);
    } else {
      unsharedItems.push(product);
    }
  }

  const total = products.length;
  const sharedCount = sharedItems.length;
  const unsharedCount = unsharedItems.length;
  const percentDone = total > 0 ? Math.round((sharedCount / total) * 100) : 0;

  return {
    total,
    sharedCount,
    unsharedCount,
    sharedItems,
    unsharedItems,
    percentDone,
  };
}

export function getChannelLabel(channel?: ShareChannel): string {
  switch (channel) {
    case "wa_status":
      return "Status WA";
    case "wa_chat":
      return "Chat WA";
    case "fb":
      return "Facebook";
    case "tiktok":
      return "TikTok";
    case "ig":
      return "Instagram";
    case "tg":
      return "Telegram";
    case "copy_link":
      return "Salin Link";
    case "queue":
      return "Antrean WA";
    default:
      return "Share";
  }
}

export function useShareTracker(scopeKey?: string | null) {
  const storageKey = getStorageKey(scopeKey);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (typeof window === "undefined") return () => {};
      const handleStorage = (e: StorageEvent) => {
        if (e.key === null || e.key === storageKey) onStoreChange();
      };
      const handleCustom = (e: Event) => {
        const detail = (e as CustomEvent<{ key?: string }>).detail;
        if (!detail?.key || detail.key === storageKey) onStoreChange();
      };
      window.addEventListener("storage", handleStorage);
      window.addEventListener(CHANGE_EVENT, handleCustom);
      return () => {
        window.removeEventListener("storage", handleStorage);
        window.removeEventListener(CHANGE_EVENT, handleCustom);
      };
    },
    [storageKey]
  );

  const getSnapshot = useCallback(() => {
    if (typeof window === "undefined") return EMPTY_SNAPSHOT;
    try {
      return window.localStorage.getItem(storageKey) ?? EMPTY_SNAPSHOT;
    } catch {
      return EMPTY_SNAPSHOT;
    }
  }, [storageKey]);

  const rawSnapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => EMPTY_SNAPSHOT
  );

  const isHydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const shareMap = useMemo(() => parseShareMap(rawSnapshot), [rawSnapshot]);

  return {
    shareMap,
    isHydrated,
    isShared: (productId: string | number) =>
      Boolean(shareMap[String(productId)]),
    getRecord: (productId: string | number) =>
      shareMap[String(productId)] ?? null,
    markShared: (
      productId: string | number,
      channel: ShareChannel = "wa_status"
    ) => markProductShared(productId, channel, scopeKey),
    markManyShared: (
      productIds: Array<string | number>,
      channel: ShareChannel = "queue"
    ) => markManyProductsShared(productIds, channel, scopeKey),
    unmarkShared: (productId: string | number) =>
      unmarkProductShared(productId, scopeKey),
    resetAll: () => resetAllSharedStatus(scopeKey),
  };
}