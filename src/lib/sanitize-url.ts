// Sanitasi URL 1-pintu: hapus markdown [label](url), URL ganda, dan karakter []()
export function cleanPlainShareUrl(raw: string): string {
  const text = (raw || "").trim();
  if (!text) return "";

  // Jika format Markdown [judul](https://...), ambil hanya URL di dalam kurung
  const mdMatch = text.match(/\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/i);
  if (mdMatch && mdMatch[1]) return mdMatch[1].replace(/[\]\[().,;]+$/g, "").trim();

  // Jika ada URL lebih dari satu / menempel teks lain, ambil URL pertama yang bersih
  const urlMatch = text.match(/https?:\/\/[^\s\]\[()<>"']+/i);
  if (urlMatch && urlMatch[0]) {
    return urlMatch[0].replace(/[\]\[().,;]+$/g, "").trim();
  }

  return text.replace(/[\[\]()]/g, "").trim();
}
