import { CACHE_HEADERS, errorResponse, getScoredWeek, json, parseForecastQuery } from './_lib/forecast.js';

/**
 * GET /api/week?lat=61.17&lon=28.77&species=yleinen
 *
 * Palauttaa 7 päivän sään sekä purenta-arvion: tuntien pisteet,
 * päivien aikaikkunat (kynnys 70) ja päivän pisteet.
 * Vercelin CDN välimuistittaa vastauksen 30 minuuttia per ruutu ja laji.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const query = parseForecastQuery(new URL(request.url).searchParams);
    const week = await getScoredWeek(query, process.env.MET_USER_AGENT);
    return json(week, 200, CACHE_HEADERS);
  } catch (err) {
    return errorResponse(err);
  }
}
