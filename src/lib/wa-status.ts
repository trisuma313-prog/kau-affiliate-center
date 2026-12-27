export interface WaProductItem {
  id?: string;
  title: string;
  price?: string;
  shortDesc?: string;
  goUrl: string;
  marketplaceLabel?: string;
}

export interface WaStatusResult {
  text: string;
  length: number;
  maxLength: number;
  isSafe: boolean;
  isTruncated: boolean;
}

export interface WaStatusQueueItem extends WaStatusResult {
  id: string;
  title: string;
  goUrl: string;
  order: number;
  total: number;
}

export const WA_STATUS_HARD_LIMIT = 700;
export const WA_STATUS_SAFE_LIMIT = 680; // margin aman 20 karakter dari batas 700 WA

function normalizeText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Potong teks rapi per kata tanpa memutus kata di tengah */
function truncateWords(
  text: string,
  maxLen: number
): { value: string; truncated: boolean } {
  const clean = normalizeText(text);
  if (clean.length <= maxLen) return { value: clean, truncated: false };
  if (maxLen <= 1) return { value: "", truncated: true };

  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  const cut =
    lastSpace > Math.floor(maxLen * 0.4) ? sliced.slice(0, lastSpace) : sliced;

  return { value: cut.trimEnd() + "\u2026", truncated: true };
}

/**
 * Buat draf Status WA untuk 1 produk:
 * - Panjang aman <= 680 karakter (batas WA 700)
 * - Link /go/[id] SELALU utuh dan tidak pernah terpotong
 * - Deskripsi dipotong rapi per kata jika melebihi sisa ruang
 */
export function buildSingleProductWaStatus(
  item: WaProductItem,
  options?: { badge?: string; maxLength?: number }
): WaStatusResult {
  const limit = options?.maxLength ?? WA_STATUS_SAFE_LIMIT;
  const label = item.marketplaceLabel?.trim() || "Shopee (Resmi)";
  const badgeLine = options?.badge ? `${options.badge}\n` : "";
  const titleObj = truncateWords(item.title, 90);
  const priceLine = item.price ? `\n\u{1F4B0} ${item.price}` : "";
  const footer = `\n\nCek di ${label}:\n${item.goUrl}`;

  const fixedBase = `${badgeLine}${titleObj.value}${priceLine}${footer}`;
  const availableForDesc = Math.max(0, limit - fixedBase.length - 2);

  let descLine = "";
  let descTruncated = false;

  if (item.shortDesc && availableForDesc > 20) {
    const descObj = truncateWords(item.shortDesc, availableForDesc);
    descLine = `\n\n${descObj.value}`;
    descTruncated = descObj.truncated;
  }

  const text = `${badgeLine}${titleObj.value}${priceLine}${descLine}${footer}`;
  return {
    text,
    length: text.length,
    maxLength: WA_STATUS_HARD_LIMIT,
    isSafe: text.length <= WA_STATUS_HARD_LIMIT,
    isTruncated: titleObj.truncated || descTruncated,
  };
}

/**
 * Ubah hasil Multi-Select menjadi ANTREAN Status WA terpisah (1 produk = 1 status).
 * Digunakan untuk alur kirim bertahap: #1 terkirim -> lanjut #2 -> dst.
 */
export function buildWaStatusQueue(
  items: WaProductItem[],
  options?: { includeCounterBadge?: boolean }
): WaStatusQueueItem[] {
  const total = items.length;
  return items.map((item, idx) => {
    const order = idx + 1;
    const badge = options?.includeCounterBadge
      ? `\u{1F4CC} Rekomendasi ${order}/${total}`
      : undefined;
    const result = buildSingleProductWaStatus(item, { badge });

    return {
      ...result,
      id: item.id || String(order),
      title: item.title,
      goUrl: item.goUrl,
      order,
      total,
    };
  });
}

/**
 * Opsi ringkas cadangan: gabungkan beberapa produk jadi 1 teaser Status WA + link katalog.
 */
export function buildMultiProductWaStatus(
  items: WaProductItem[],
  catalogUrl?: string
): WaStatusResult & { includedCount: number } {
  const header = "\u{1F525} Rekomendasi Pilihan Hari Ini:\n";
  const footer = catalogUrl
    ? `\nLihat semua promo di Shopee:\n${catalogUrl}`
    : "";

  let body = "";
  let includedCount = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const shortTitle = truncateWords(item.title, 48).value;
    const price = item.price ? ` (${item.price})` : "";
    const entry = `\n${i + 1}. ${shortTitle}${price}\n${item.goUrl}\n`;

    if ((header + body + entry + footer).length <= WA_STATUS_SAFE_LIMIT) {
      body += entry;
      includedCount++;
    } else {
      break;
    }
  }

  const text = `${header}${body}${footer}`.trim();
  return {
    text,
    length: text.length,
    maxLength: WA_STATUS_HARD_LIMIT,
    includedCount,
    isSafe: text.length <= WA_STATUS_HARD_LIMIT,
    isTruncated: includedCount < items.length,
  };
}

/**
 * Draf lengkap tanpa batas 700 karakter (untuk Facebook / WA Chat / Grup).
 */
export function buildLongCaptionForChatOrFb(item: WaProductItem): string {
  const label = item.marketplaceLabel?.trim() || "Shopee (Resmi)";
  const parts = [item.title.trim()];
  if (item.price) parts.push(`\u{1F4B0} Harga: ${item.price}`);
  if (item.shortDesc?.trim()) parts.push(`\n${item.shortDesc.trim()}`);
  parts.push(`\n\u{1F6D2} Cek detail & promo di ${label}:\n${item.goUrl}`);
  return parts.join("\n").trim();
}