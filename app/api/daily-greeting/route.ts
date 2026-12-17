import { NextResponse } from "next/server";
import { getLumajangWeather, getUsdToIdrRate } from "../../../src/lib/trisuma-api-hub";

export const dynamic = "force-dynamic";

export async function GET() {
  const [weather, usdIdr] = await Promise.all([
    getLumajangWeather(),
    getUsdToIdrRate(),
  ]);

  const now = new Date();
  const hourWib = Number(
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    }).format(now)
  );

  let greeting = "Assalamu alaikum, MAS KU! Selamat pagi";
  if (hourWib >= 11 && hourWib < 15) greeting = "Assalamu alaikum, MAS KU! Selamat siang";
  else if (hourWib >= 15 && hourWib < 18) greeting = "Assalamu alaikum, MAS KU! Selamat sore";
  else if (hourWib >= 18 || hourWib < 4) greeting = "Assalamu alaikum, MAS KU! Selamat malam";

  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(now);

  return NextResponse.json({
    greeting,
    dateLabel,
    temperatureC: weather.temperatureC,
    windKmh: weather.windKmh,
    usdIdr: Math.round(usdIdr),
  });
}
