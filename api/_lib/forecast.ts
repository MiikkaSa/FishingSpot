import { isRoughlyInFinland, roundToGrid } from '../../shared/geo.js';
import { isSpeciesId, PROFILES } from '../../shared/scoring/profiles.js';
import { findWindows, scoreHours, WINDOW_THRESHOLD } from '../../shared/scoring/score.js';
import type { DaySummary, SpeciesId, WeekResponse } from '../../shared/types.js';
import { hourAstro, sunTimes } from './astro.js';
import { normalizeMet, type MetCompact } from './met.js';

const MET_URL = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';

/** Virhe, jolla on valmis HTTP-tila ja käyttäjälle näytettävä viesti. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
  }
}

export interface ForecastQuery {
  lat: number;
  lon: number;
  species: SpeciesId;
}

/** Lukee ja tarkistaa lat-, lon- ja species-parametrit. */
export function parseForecastQuery(params: URLSearchParams): ForecastQuery {
  const lat = Number(params.get('lat'));
  const lon = Number(params.get('lon'));
  const species = params.get('species') ?? 'yleinen';

  if (!params.has('lat') || !params.has('lon') || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new HttpError(400, 'Parametrit lat ja lon puuttuvat tai ovat virheellisiä.');
  }
  if (!isRoughlyInFinland(lat, lon)) {
    throw new HttpError(400, 'Sijainti on Suomen ulkopuolella.');
  }
  if (!isSpeciesId(species)) {
    throw new HttpError(400, `Tuntematon laji: ${species}.`);
  }
  // Pyöristetään myös palvelimella, ettei tarkkaa sijaintia lähde eteenpäin.
  return { lat: roundToGrid(lat), lon: roundToGrid(lon), species };
}

/**
 * Hakee MET Norwayn ennusteen ja laskee purenta-arvion:
 * tuntien pisteet, päivien aikaikkunat ja päivän pisteet.
 */
export async function getScoredWeek(query: ForecastQuery, userAgent: string | undefined): Promise<WeekResponse> {
  if (!userAgent) {
    throw new HttpError(500, 'MET_USER_AGENT puuttuu palvelimen ympäristömuuttujista.');
  }
  const { lat, lon, species } = query;

  const metRes = await fetch(`${MET_URL}?lat=${lat}&lon=${lon}`, {
    headers: { 'User-Agent': userAgent, Accept: 'application/json' },
  });
  if (!metRes.ok) {
    throw new HttpError(502, `MET Norway vastasi ${metRes.status}.`);
  }

  const weather = normalizeMet((await metRes.json()) as MetCompact);
  const profile = PROFILES[species];
  const hours = scoreHours(
    weather.hours,
    weather.hours.map((h) => hourAstro(h.time, lat, lon)),
    profile,
  );

  const days: DaySummary[] = weather.days.map((day) => ({
    ...day,
    ...findWindows(
      hours.filter((h) => h.localDate === day.date),
      profile,
    ),
    ...sunTimes(day.date, lat, lon),
  }));

  return {
    lat,
    lon,
    species,
    threshold: WINDOW_THRESHOLD,
    forecastUpdatedAt: weather.forecastUpdatedAt,
    days,
    hours,
  };
}

export function json(body: unknown, status: number, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });
}

/** Muuntaa käsittelijän virheen JSON-vastaukseksi. */
export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) return json({ error: err.message }, err.status, err.headers);
  console.error(err);
  return json({ error: 'Palvelinvirhe.' }, 500);
}

/** CDN-välimuisti 30 min (MET Norwayn ehdot: Pohjoismaissa vähintään 30 min). */
export const CACHE_HEADERS = { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' };
