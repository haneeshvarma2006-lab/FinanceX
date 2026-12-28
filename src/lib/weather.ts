import { getCloudflareContext } from '@opennextjs/cloudflare';

export type Sky = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';
export type Weather = { city: string; degrees: number; sky: Sky; night: boolean };
type Spot = { city: string; lat: number; lon: number };

/** The World Meteorological Organization's weather codes, in the few kinds the app draws. */
export function skyOf(code: number): Sky {
  if (code <= 1) return 'clear';
  if (code <= 3) return 'cloudy';
  if (code <= 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return code >= 95 ? 'storm' : 'rain';
}

const KEPT = new Map<string, { at: number; value: unknown }>();

/** Asks Open-Meteo, and remembers the answer for half an hour. Null when it does not answer. */
async function ask<T>(url: string): Promise<T | null> {
  const kept = KEPT.get(url);
  if (kept && Date.now() - kept.at < 1_800_000) return kept.value as T;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2500) });
    if (!response.ok) return null;
    const value = (await response.json()) as T;
    if (KEPT.size > 500) KEPT.clear();
    KEPT.set(url, { at: Date.now(), value });
    return value;
  } catch {
    return null;
  }
}

/** The place a name means, or null. */
async function find(city: string): Promise<Spot | null> {
  const found = await ask<{
    results?: { name: string; latitude: number; longitude: number }[];
  }>(
    `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city.toLowerCase())}`,
  );
  const place = found?.results?.[0];
  return place ? { city: place.name, lat: place.latitude, lon: place.longitude } : null;
}

/** Roughly where the request came from, as Cloudflare sees it. */
function here(): Spot | null {
  try {
    const cf = getCloudflareContext().cf as Record<string, string | undefined> | undefined;
    if (!cf?.city || !cf.latitude || !cf.longitude) return null;
    return { city: cf.city, lat: Number(cf.latitude), lon: Number(cf.longitude) };
  } catch {
    return null;
  }
}

/**
 * The weather in a city, or around the visitor when none is given. Open-Meteo
 * is told a spot rounded to about 10 km and nothing about who asks.
 * shortcut: its free service is for non-commercial use up to 10,000 calls a day,
 * take its paid plan before the app earns money.
 */
export async function weatherIn(city?: string): Promise<Weather | null> {
  const spot = city ? await find(city) : here();
  if (!spot) return null;
  const data = await ask<{
    current?: { temperature_2m: number; weather_code: number; is_day: number };
  }>(
    `https://api.open-meteo.com/v1/forecast?current=temperature_2m,weather_code,is_day&latitude=${spot.lat.toFixed(1)}&longitude=${spot.lon.toFixed(1)}`,
  );
  if (!data?.current) return null;
  return {
    city: spot.city,
    degrees: Math.round(data.current.temperature_2m),
    sky: skyOf(data.current.weather_code),
    night: data.current.is_day === 0,
  };
}
