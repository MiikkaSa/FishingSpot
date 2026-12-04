import { roundToGrid } from '../../shared/geo';
import type { WeekResponse } from '../../shared/types';

/** Hakee viikon sään. Koordinaatit pyöristetään ennen lähetystä (ETV-05). */
export async function fetchWeek(lat: number, lon: number): Promise<WeekResponse> {
  const res = await fetch(`/api/week?lat=${roundToGrid(lat)}&lon=${roundToGrid(lon)}`);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Säähaku epäonnistui (${res.status}).`);
  }
  return (await res.json()) as WeekResponse;
}
