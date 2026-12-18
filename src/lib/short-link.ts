export function slugifyShort(text: string, maxLen = 22): string {
  return (text || "produk")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, maxLen)
    .replace(/-+$/, "");
}

export function buildCleanGoUrl(
  id: number | string,
  productName?: string | null,
  baseUrl?: string
): string {
  const origin = (
    baseUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://kau-affiliate-center.vercel.app"
  ).replace(/\/+$/, "");

  const slug = productName ? slugifyShort(productName, 22) : "";
  return slug ? `${origin}/go/${id}-${slug}` : `${origin}/go/${id}`;
}