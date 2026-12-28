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
export const WA_STATUS_SAFE_LIMIT = 680;
// Target aman agar Status WA tidak terpotong & link preview gambar selalu terpicu
export const WA_STATUS_PREVIEW_SAFE_LIMIT = 340;
const MAX_SINGLE_DESC_CHARS = 135;

const BOILERPLATE_PATTERNS: RegExp[] = [
  /merupakan pilihan unggulan di kategori/i,
  /dirancang praktis untuk pemakaian sehari-hari/i,
  /kualitas terkurasi dengan ulasan pembeli positif/i,
  /pengiriman aman melalui\s+(shopee|tokopedia|tiktok|lazada|blibli)/i,
  /estimasi harga mulai rp/i,
  /harga\s*&\s*voucher promo dapat berubah sewaktu-waktu/i,
  /cek di link resmi untuk melihat detail spesifikasi/i,
  /tautan afiliasi\s*[\u2022\u00B7\-]/i,
];

function normalizeText(text: string): string {
  return text.replace(/\uFFFD/g, "").replace(/\s+/g, " ").trim();
}

/** Hilangkan frasa panjang (3-10 kata) yang berulang berurutan pada judul */
function dedupeTitle(raw: string): string {
  const clean = normalizeText(raw);
  if (!clean) return "";
  const words = clean.split(" ");
  for (let k = Math.min(10, Math.floor(words.length / 2)); k >= 3; k--) {
    for (let i = 0; i <= words.length - k * 2; i++) {
      const first = words
        .slice(i, i + k)
        .join(" ")
        .toLowerCase()
        .replace(/^[\-\u2013\u2014\u2022,:\s]+|[\-\u2013\u2014\u2022,:\s]+$/g, "");
      const second = words
        .slice(i + k, i + k * 2)
        .join(" ")
        .toLowerCase()
        .replace(/^[\-\u2013\u2014\u2022,:\s]+|[\-\u2013\u2014\u2022,:\s]+$/g, "");
      if (first && first === second) {
        words.splice(i + k, k);
        return dedupeTitle(words.join(" "));
      }
    }
  }
  return clean;
}

/** Buang kalimat boilerplate template & pengulangan judul agar Status WA tetap ringkas */
function cleanDescriptionForWaStatus(
  rawDesc: string | undefined,
  cleanTitle: string
): string {
  if (!rawDesc) return "";
  const clean = normalizeText(rawDesc);
  if (!clean) return "";

  const sentences = clean.split(/(?<=[.!?])\s+/);
  const kept = sentences.filter((s) => {
    const trimmed = s.trim();
    if (!trimmed) return false;
    return !BOILERPLATE_PATTERNS.some((re) => re.test(trimmed));
  });

  let result = normalizeText(kept.join(" "));
  if (!result) return "";

  const titlePrefix = cleanTitle.toLowerCase().slice(0, 32);
  if (
    titlePrefix.length >= 16 &&
    result.toLowerCase().startsWith(titlePrefix)
  ) {
    if (result.length <= cleanTitle.length + 25) return "";
    result = normalizeText(
      result.slice(cleanTitle.length).replace(/^[\-\u2013\u2014:,.|\s]+/, "")
    );
  }

  return result;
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
 * - Target ringkas <= 340 karakter (aman dari pemotongan WA & selalu memicu preview gambar link)
 * - Link affiliate/pelacak SELALU dihitung duluan sehingga tidak pernah terpotong
 * - Bebas emoji 4-byte agar tidak berubah menjadi tanda tanya hitam di HP/Android
 */
export function buildSingleProductWaStatus(
  item: WaProductItem,
  options?: { badge?: string; maxLength?: number }
): WaStatusResult {
  const limit = options?.maxLength ?? WA_STATUS_PREVIEW_SAFE_LIMIT;
  const label = normalizeText(item.marketplaceLabel || "") || "Shopee (Resmi)";
  const cleanBadge = options?.badge ? normalizeText(options.badge) : "";
  const badgeLine = cleanBadge ? `${cleanBadge}\n` : "";
  const cleanUrl = (item.goUrl || "").trim();
  const priceText = item.price ? normalizeText(item.price) : "";
  const priceLine = priceText ? `\nHarga: ${priceText}` : "";
  const footer = `\n\nCek di ${label}:\n${cleanUrl}`;

  const cleanTitle = dedupeTitle(item.title);
  const maxTitleBudget = Math.min(
    82,
    Math.max(20, limit - badgeLine.length - priceLine.length - footer.length - 1)
  );
  const titleObj = truncateWords(cleanTitle, maxTitleBudget);

  const fixedBase = `${badgeLine}${titleObj.value}${priceLine}${footer}`;
  const availableForDesc = Math.min(
    MAX_SINGLE_DESC_CHARS,
    Math.max(0, limit - fixedBase.length - 2)
  );

  const cleanedDesc = cleanDescriptionForWaStatus(item.shortDesc, cleanTitle);
  let descLine = "";
  let descTruncated = false;

  if (cleanedDesc && availableForDesc > 24) {
    const descObj = truncateWords(cleanedDesc, availableForDesc);
    if (descObj.value) {
      descLine = `\n\n${descObj.value}`;
      descTruncated = descObj.truncated;
    }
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
 * Label "Rekomendasi X/Y" hanya muncul bila antrean lebih dari 1 produk.
 */
export function buildWaStatusQueue(
  items: WaProductItem[],
  options?: { includeCounterBadge?: boolean }
): WaStatusQueueItem[] {
  const total = items.length;
  return items.map((item, idx) => {
    const order = idx + 1;
    const badge =
      options?.includeCounterBadge && total > 1
        ? `Rekomendasi ${order}/${total}`
        : undefined;
    const result = buildSingleProductWaStatus(item, { badge });

    return {
      ...result,
      id: item.id || String(order),
      title: dedupeTitle(item.title),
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
  const maxMultiLimit = 450;
  const header = "Rekomendasi Pilihan Hari Ini:\n";
  const footer = catalogUrl
    ? `\nLihat semua promo:\n${catalogUrl}`
    : "";

  let body = "";
  let includedCount = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const shortTitle = truncateWords(dedupeTitle(item.title), 46).value;
    const price = item.price ? ` (${normalizeText(item.price)})` : "";
    const entry = `\n${i + 1}. ${shortTitle}${price}\n${(item.goUrl || "").trim()}\n`;

    if ((header + body + entry + footer).length <= maxMultiLimit) {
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
  const label = normalizeText(item.marketplaceLabel || "") || "Shopee (Resmi)";
  const cleanTitle = dedupeTitle(item.title);
  const parts = [cleanTitle];
  if (item.price) parts.push(`Harga: ${normalizeText(item.price)}`);
  const cleanedDesc = cleanDescriptionForWaStatus(item.shortDesc, cleanTitle);
  if (cleanedDesc) parts.push(`\n${cleanedDesc}`);
  parts.push(`\nCek detail & promo di ${label}:\n${(item.goUrl || "").trim()}`);
  return parts.join("\n").trim();
}