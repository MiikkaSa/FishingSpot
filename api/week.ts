import { isRoughlyInFinland, roundToGrid } from '../shared/geo.js';
import { isSpeciesId, PROFILES } from '../shared/scoring/profiles.js';
import { findWindows, scoreHours, WINDOW_THRESHOLD } from '../shared/scoring/score.js';
import type { DaySummary, SpeciesId, WeekResponse } from '../shared/types.js';
import { hourAstro, sunTimes } from './_lib/astro.js';
import { normalizeMet, type MetCompact } from './_lib/met.js';

const MET_URL = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';

/**
 * GET /api/week?lat=61.17&lon=28.77&species=yleinen
 *
 * Hakee MET Norwayn ennusteen ja palauttaa 7 päivän sään sekä purenta-arvion:
 * tuntien pisteet, päivien aikaikkunat (kynnys 70) ja päivän pisteet.
 * Vercelin CDN välimuistittaa vastauksen 30 minuuttia per ruutu ja laji
 * (MET Norwayn ehdot: Pohjoismaissa vähintään 30 min).
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));
  const speciesParam = url.searchParams.get('species') ?? 'yleinen';

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return json({ error: 'Parametrit lat ja lon puuttuvat tai ovat virheellisiä.' }, 400);
  }
  if (!isRoughlyInFinland(lat, lon)) {
    return json({ error: 'Sijainti on Suomen ulkopuolella.' }, 400);
  }
  if (!isSpeciesId(speciesParam)) {
    return json({ error: `Tuntematon laji: ${speciesParam}.` }, 400);
  }
  const species: SpeciesId = speciesParam;

  const userAgent = process.env.MET_USER_AGENT;
  if (!userAgent) {
    return json({ error: 'MET_USER_AGENT puuttuu palvelimen ympäristömuuttujista.' }, 500);
  }

  // Pyöristetään myös palvelimella, ettei tarkkaa sijaintia lähde MET:lle.
  const gLat = roundToGrid(lat);
  const gLon = roundToGrid(lon);

  const metRes = await fetch(`${MET_URL}?lat=${gLat}&lon=${gLon}`, {
    headers: { 'User-Agent': userAgent, Accept: 'application/json' },
  });

  if (!metRes.ok) {
    return json({ error: `MET Norway vastasi ${metRes.status}.` }, 502);
  }

  const weather = normalizeMet((await metRes.json()) as MetCompact);
  const profile = PROFILES[species];
  const hours = scoreHours(
    weather.hours,
    weather.hours.map((h) => hourAstro(h.time, gLat, gLon)),
    profile,
  );

  const days: DaySummary[] = weather.days.map((day) => ({
    ...day,
    ...findWindows(
      hours.filter((h) => h.localDate === day.date),
      profile,
    ),
    ...sunTimes(day.date, gLat, gLon),
  }));

  const body: WeekResponse = {
    lat: gLat,
    lon: gLon,
    species,
    threshold: WINDOW_THRESHOLD,
    forecastUpdatedAt: weather.forecastUpdatedAt,
    days,
    hours,
  };

  return json(body, 200, {
    'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
  });
}

function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });
}
