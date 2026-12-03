import { isRoughlyInFinland, roundToGrid } from '../shared/geo.js';
import { normalizeMet, type MetCompact } from './_lib/met.js';

const MET_URL = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';

/**
 * GET /api/week?lat=61.17&lon=28.77
 *
 * Hakee MET Norwayn ennusteen ja palauttaa 7 päivän koosteet sekä tuntisään.
 * Vercelin CDN välimuistittaa vastauksen 30 minuuttia per ruutu
 * (MET Norwayn ehdot: Pohjoismaissa vähintään 30 min).
 * Vaihe 1 lisää tähän purentapisteet.
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return json({ error: 'Parametrit lat ja lon puuttuvat tai ovat virheellisiä.' }, 400);
  }
  if (!isRoughlyInFinland(lat, lon)) {
    return json({ error: 'Sijainti on Suomen ulkopuolella.' }, 400);
  }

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

  const met = (await metRes.json()) as MetCompact;
  const body = normalizeMet(met, gLat, gLon);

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
