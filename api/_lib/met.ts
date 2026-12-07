import type { DayWeather, HourWeather } from '../../shared/types.js';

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

type Entry = MetCompact['properties']['timeseries'][number];
type Details = Entry['data']['instant']['details'];

export interface NormalizedWeather {
  forecastUpdatedAt: string;
  days: DayWeather[];
  /** Yhtenäinen tuntisarja koko jaksolle; kaukaiset tunnit interpoloitu 6 h datasta */
  hours: HourWeather[];
}

const TZ = 'Europe/Helsinki';
const HOUR_MS = 3_600_000;
const dateFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const hourFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' });

export function localDate(iso: string): string {
  return dateFmt.format(new Date(iso));
}

export function localHour(iso: string): number {
  return Number(hourFmt.format(new Date(iso)));
}

const round1 = (v: number) => Math.round(v * 10) / 10;

function lerp(a: number | undefined, b: number | undefined, t: number): number {
  if (a === undefined && b === undefined) return NaN;
  if (a === undefined) return b!;
  if (b === undefined) return a;
  return a + (b - a) * t;
}

/**
 * Muodostaa yhtenäisen tuntisarjan. MET antaa lähipäiville tuntidatan ja
 * kauemmas 6 tunnin välein. Välitunnit interpoloidaan lineaarisesti ja
 * 6 tunnin sademäärä jaetaan tasan tunneille.
 */
export function hourlyTimeline(series: Entry[]): HourWeather[] {
  if (series.length === 0) return [];
  const points = series.map((e) => ({ t: Date.parse(e.time), e }));
  const out: HourWeather[] = [];
  let j = 0;

  for (let t = points[0].t; t <= points[points.length - 1].t; t += HOUR_MS) {
    while (j + 1 < points.length && points[j + 1].t <= t) j++;
    const a = points[j];
    const b = points[j + 1] ?? a;
    const exact = a.t === t;
    const frac = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
    const da: Details = a.e.data.instant.details;
    const db: Details = b.e.data.instant.details;
    const next1 = a.e.data.next_1_hours;
    const next6 = a.e.data.next_6_hours;

    let precipMm: number | null = null;
    if (exact && next1?.details?.precipitation_amount !== undefined) precipMm = next1.details.precipitation_amount;
    else if (next6?.details?.precipitation_amount !== undefined) precipMm = round1(next6.details.precipitation_amount / 6);
    else if (next1?.details?.precipitation_amount !== undefined) precipMm = next1.details.precipitation_amount;

    const iso = new Date(t).toISOString().replace('.000Z', 'Z');
    out.push({
      time: iso,
      localDate: localDate(iso),
      localHour: localHour(iso),
      tempC: round1(lerp(da.air_temperature, db.air_temperature, frac)),
      precipMm,
      cloudPct: Math.round(lerp(da.cloud_area_fraction, db.cloud_area_fraction, frac)),
      windMs: round1(lerp(da.wind_speed, db.wind_speed, frac)),
      windFromDeg: (frac < 0.5 ? da : db).wind_from_direction ?? NaN,
      pressureHpa: round1(lerp(da.air_pressure_at_sea_level, db.air_pressure_at_sea_level, frac)),
      symbol: (exact ? next1?.summary?.symbol_code : undefined) ?? next6?.summary?.symbol_code ?? next1?.summary?.symbol_code ?? null,
      interpolated: !(exact && next1 !== undefined),
    });
  }
  return out;
}

/**
 * Muuntaa MET Norwayn vastauksen sovelluksen muotoon:
 * enintään `days` päivän koosteet ja niiden yhtenäinen tuntisarja.
 */
export function normalizeMet(met: MetCompact, days = 7): NormalizedWeather {
  const series = [...met.properties.timeseries].sort((a, b) => Date.parse(a.time) - Date.parse(b.time));

  const byDate = new Map<string, Entry[]>();
  for (const entry of series) {
    const key = localDate(entry.time);
    const list = byDate.get(key) ?? [];
    list.push(entry);
    byDate.set(key, list);
  }

  const summaries: DayWeather[] = [];
  for (const [date, entries] of byDate) {
    if (summaries.length >= days) break;
    const temps = entries.map((e) => e.data.instant.details.air_temperature).filter((v): v is number => v !== undefined);
    if (temps.length === 0) continue;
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
    summaries.push({
      date,
      minTempC: Math.min(...temps),
      maxTempC: Math.max(...temps),
      precipMm: round1(precip),
      maxWindMs: winds.length ? Math.max(...winds) : NaN,
      symbol: noon.data.next_1_hours?.summary?.symbol_code ?? noon.data.next_6_hours?.summary?.symbol_code ?? null,
      hourly: hasHourly,
    });
  }

  const included = new Set(summaries.map((d) => d.date));
  const hours = hourlyTimeline(series).filter((h) => included.has(h.localDate));

  return { forecastUpdatedAt: met.properties.meta.updated_at, days: summaries, hours };
}
