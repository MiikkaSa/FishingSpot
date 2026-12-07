import { roundToGrid } from '../../shared/geo';
import type { DayExplanation, WeekResponse } from '../../shared/types';

async function getJson<T>(url: string, errorPrefix: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `${errorPrefix} (${res.status}).`);
  }
  return (await res.json()) as T;
}

/** Hakee viikon sään ja purenta-arvion. Koordinaatit pyöristetään ennen lähetystä (ETV-05). */
export function fetchWeek(lat: number, lon: number): Promise<WeekResponse> {
  return getJson(`/api/week?lat=${roundToGrid(lat)}&lon=${roundToGrid(lon)}`, 'Säähaku epäonnistui');
}

/** Hakee päivän aikaikkunoiden perustelut (Claude tai sääntöpohjainen). */
export function fetchDay(lat: number, lon: number, date: string): Promise<DayExplanation> {
  return getJson(`/api/day?lat=${roundToGrid(lat)}&lon=${roundToGrid(lon)}&date=${date}`, 'Perustelujen haku epäonnistui');
}
