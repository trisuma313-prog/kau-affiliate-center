import { supabase } from "./supabase";

async function compressImage(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file);
  const maxDim = 1080;
  let { width, height } = bitmap;
  if (width > maxDim || height > maxDim) {
    if (width > height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  // Isi latar putih agar PNG transparan tidak berubah hitam saat diubah ke JPEG
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  return await new Promise<Blob>((resolve) => {
    canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", 0.86);
  });
}

export async function uploadProductImage(file: File): Promise<string> {
  const compressed = await compressImage(file);
  const outType = compressed.type || file.type || "image/jpeg";
  const ext = outType.includes("png")
    ? "png"
    : outType.includes("webp")
      ? "webp"
      : "jpg";
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const filePath = `catalog/${fileName}`;

  const { error } = await supabase.storage
    .from("product-images")
    .upload(filePath, compressed, {
      contentType: outType,
      upsert: true,
    });

  if (error) {
    throw new Error(`Gagal unggah gambar ke Storage: ${error.message}`);
  }

  const { data } = supabase.storage
    .from("product-images")
    .getPublicUrl(filePath);

  return data.publicUrl;
}
