export function pickRotatedHook(product: {
  id: number;
  name?: string | null;
  marketplace?: string | null;
  price?: number | null;
  ai_hook?: string | null;
}): string {
  const nama = product.name?.trim() || "Produk pilihan ini";
  const toko = product.marketplace?.trim() || "Shopee";
  const harga =
    product.price && Number(product.price) > 0
      ? ` (cuma sekitar Rp ${Number(product.price).toLocaleString("id-ID")})`
      : "";

  const templates: string[] = [
    `🔥 Lagi banyak dicari di ${toko}: ${nama}${harga}!`,
    `💡 Baru nemu yang worth it nih — ${nama}${harga}. Cek sendiri detailnya:`,
    `⚡ Stok promo ${toko} cepat berubah! Sebelum habis, intip dulu ${nama}${harga}:`,
  ];

  if (product.ai_hook?.trim()) {
    templates.unshift(product.ai_hook.trim());
  }

  // Rotasi berdasarkan menit/detik agar setiap klik salin atau share bisa dapat variasi berbeda
  const idx = Math.floor(Date.now() / 1000) % templates.length;
  return templates[idx];
}