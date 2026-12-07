import { getMoonIllumination, getPosition, getTimes } from 'suncalc';
import type { HourAstro } from '../../shared/scoring/score.js';

/** Auringon korkeus ja kuun vaihe tunnin alussa. */
export function hourAstro(timeIso: string, lat: number, lon: number): HourAstro {
  const date = new Date(timeIso);
  return {
    sunAltitudeDeg: getPosition(date, lat, lon).altitude,
    moonPhase: getMoonIllumination(date).phase,
  };
}

/**
 * Auringonnousu ja -lasku paikalliselle päivälle (YYYY-MM-DD).
 * Napapäivänä tai -yönä arvo on null.
 */
export function sunTimes(localDate: string, lat: number, lon: number): { sunrise: string | null; sunset: string | null } {
  // Klo 10 UTC on Suomessa keskipäivän tienoilla ympäri vuoden.
  const times = getTimes(new Date(`${localDate}T10:00:00Z`), lat, lon);
  return {
    sunrise: times.sunrise ? times.sunrise.toISOString() : null,
    sunset: times.sunset ? times.sunset.toISOString() : null,
  };
}
