/**
 * TRISUMA Unified API Hub (Kurasi API-mega-list)
 * Mengintegrasikan Public Free APIs (tanpa API key) + Gemini AI untuk efisiensi maksimal.
 */

export interface ApiProviderStatus {
  name: string;
  category: string;
  configured: boolean;
  purpose: string;
}

export function getConfiguredApiProviders(): ApiProviderStatus[] {
  return [
    {
      name: "Google Gemini 2.5 Flash",
      category: "AI & Copywriting",
      configured: Boolean(process.env.GEMINI_API_KEY?.startsWith("AIza")),
      purpose: "Otak utama asisten, generator naskah, diagnosis, dan analisis data.",
    },
    {
      name: "Microlink Metadata API",
      category: "Web Scraping & Open Graph (Gratis Tanpa Key)",
      configured: true,
      purpose: "Menyedot judul, deskripsi, dan gambar produk dari link marketplace.",
    },
    {
      name: "QuickChart Visual Analytics",
      category: "Charts & Reporting (Gratis Tanpa Key)",
      configured: true,
      purpose: "Membuat gambar grafik PNG klik & penjualan untuk laporan WhatsApp.",
    },
    {
      name: "Frankfurter Currency API",
      category: "Finance & Kurs USD-IDR (Gratis Tanpa Key)",
      configured: true,
      purpose: "Konversi kurs Dolar ke Rupiah real-time untuk estimasi komisi & stok.",
    },
    {
      name: "Open-Meteo Weather API",
      category: "Cuaca Lokal Lumajang (Gratis Tanpa Key)",
      configured: true,
      purpose: "Info cuaca & suhu real-time Lumajang untuk briefing harian.",
    },
  ];
}

/** 1. Microlink API: Ekstrak metadata judul, deskripsi & gambar dari URL produk */
export async function fetchLinkMetadata(targetUrl: string): Promise<{
  title: string;
  description: string;
  image: string;
}> {
  try {
    const endpoint = `https://api.microlink.io/?url=${encodeURIComponent(targetUrl)}`;
    const res = await fetch(endpoint, { next: { revalidate: 3600 } });
    if (!res.ok) return { title: "", description: "", image: "" };
    const json = await res.json();
    const data = json?.data ?? {};
    return {
      title: String(data.title || "").trim(),
      description: String(data.description || "").trim(),
      image: String(data.image?.url || data.logo?.url || "").trim(),
    };
  } catch {
    return { title: "", description: "", image: "" };
  }
}

/** 2. QuickChart API: Buat URL gambar grafik PNG siap kirim ke WhatsApp */
export function buildQuickChartUrl(
  labels: string[],
  values: number[],
  datasetLabel = "Total Klik Produk"
): string {
  const chartConfig = {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: datasetLabel,
          data: values,
          backgroundColor: "#f59e0b",
          borderRadius: 6,
        },
      ],
    },
    options: {
      plugins: {
        legend: { labels: { color: "#ffffff" } },
      },
      scales: {
        x: { ticks: { color: "#e2e8f0" } },
        y: { ticks: { color: "#e2e8f0" } },
      },
    },
  };
  return `https://quickchart.io/chart?width=800&height=420&backgroundColor=%230f172a&c=${encodeURIComponent(
    JSON.stringify(chartConfig)
  )}`;
}

/** 3. Frankfurter API: Kurs USD ke IDR terkini */
export async function getUsdToIdrRate(): Promise<number> {
  try {
    const res = await fetch("https://api.frankfurter.app/latest?from=USD&to=IDR", {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return 16200;
    const data = await res.json();
    return Number(data?.rates?.IDR) || 16200;
  } catch {
    return 16200;
  }
}

/** 4. Open-Meteo API: Cuaca & suhu real-time Kabupaten Lumajang (-8.1335, 113.2246) */
export async function getLumajangWeather(): Promise<{
  temperatureC: number;
  windKmh: number;
}> {
  try {
    const res = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=-8.1335&longitude=113.2246&current=temperature_2m,wind_speed_10m",
      { next: { revalidate: 1800 } }
    );
    if (!res.ok) return { temperatureC: 27, windKmh: 8 };
    const data = await res.json();
    return {
      temperatureC: Number(data?.current?.temperature_2m ?? 27),
      windKmh: Number(data?.current?.wind_speed_10m ?? 8),
    };
  } catch {
    return { temperatureC: 27, windKmh: 8 };
  }
}
