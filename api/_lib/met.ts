import type { DaySummary, HourWeather, WeekResponse } from '../../shared/types.js';

/** MET Norway Locationforecast 2.0 (compact) -vastauksen tarvittava osa. */
export interface MetCompact {
  properties: {
    meta: { updated_at: string };
    timeseries: Array<{
      time: string;
      data: {
        instant: {
          details: {
            air_pressure_at_sea_level?: number;
            air_temperature?: number;
            cloud_area_fraction?: number;
            wind_from_direction?: number;
            wind_speed?: number;
          };
        };
        next_1_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } };
        next_6_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } };
      };
    }>;
  };
}

const TZ = 'Europe/Helsinki';
const dateFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' });

export function localDate(iso: string): string {
  return dateFmt.format(new Date(iso));
}

export function localHour(iso: string): number {
  return Number(hourFmt.format(new Date(iso)));
}

function toHour(entry: MetCompact['properties']['timeseries'][number]): HourWeather {
  const d = entry.data.instant.details;
  const next1 = entry.data.next_1_hours;
  const next6 = entry.data.next_6_hours;
  return {
    time: entry.time,
    localHour: localHour(entry.time),
    tempC: d.air_temperature ?? NaN,
    precipMm: next1?.details?.precipitation_amount ?? null,
    cloudPct: d.cloud_area_fraction ?? NaN,
    windMs: d.wind_speed ?? NaN,
    windFromDeg: d.wind_from_direction ?? NaN,
    pressureHpa: d.air_pressure_at_sea_level ?? NaN,
    symbol: next1?.summary?.symbol_code ?? next6?.summary?.symbol_code ?? null,
  };
}

/**
 * Muuntaa MET Norwayn vastauksen sovelluksen muotoon:
 * tunnit (vain tuntiresoluution osuus) ja enintään 7 päivän koosteet.
 */
export function normalizeMet(met: MetCompact, lat: number, lon: number, days = 7): WeekResponse {
  const series = met.properties.timeseries;
  const hours = series.filter((e) => e.data.next_1_hours !== undefined).map(toHour);

  const byDate = new Map<string, typeof series>();
  for (const entry of series) {
    const key = localDate(entry.time);
    const list = byDate.get(key) ?? [];
    list.push(entry);
    byDate.set(key, list);
  }

  const summaries: DaySummary[] = [];
  for (const [date, entries] of byDate) {
    if (summaries.length >= days) break;
    const temps = entries.map((e) => e.data.instant.details.air_temperature).filter((v): v is number => v !== undefined);
    const winds = entries.map((e) => e.data.instant.details.wind_speed).filter((v): v is number => v !== undefined);
    const hasHourly = entries.some((e) => e.data.next_1_hours !== undefined);
    // Sademäärä: tunnin jaksot siltä osin kuin niitä on, muuten 6 tunnin jaksot
    // (kauempana MET antaa rivit 6 tunnin välein, joten jaksot eivät mene päällekkäin).
    let precip = 0;
    for (const e of entries) {
      precip += e.data.next_1_hours?.details?.precipitation_amount ?? e.data.next_6_hours?.details?.precipitation_amount ?? 0;
    }
    const noon = entries.reduce((best, e) =>
      Math.abs(localHour(e.time) - 12) < Math.abs(localHour(best.time) - 12) ? e : best,
    );
    if (temps.length === 0) continue;
    summaries.push({
      date,
      minTempC: Math.min(...temps),
      maxTempC: Math.max(...temps),
      precipMm: Math.round(precip * 10) / 10,
      maxWindMs: winds.length ? Math.max(...winds) : NaN,
      symbol: noon.data.next_1_hours?.summary?.symbol_code ?? noon.data.next_6_hours?.summary?.symbol_code ?? null,
      hourly: hasHourly,
    });
  }

  return { lat, lon, forecastUpdatedAt: met.properties.meta.updated_at, days: summaries, hours };
}
