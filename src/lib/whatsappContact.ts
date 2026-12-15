export const RAW_ADMIN_WA_LOCAL = "081354565391";
export const ADMIN_WA_INTL = "6281354565391";

export function normalizeWaNumber(input?: string | null): string {
  const digits = String(input || "").replace(/\D+/g, "");
  if (!digits) return ADMIN_WA_INTL;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

export function buildWhatsAppUrl(message: string, customPhone?: string | null): string {
  const phone = normalizeWaNumber(customPhone);
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
