import type { BiteWindow, FactorId, FactorScores, HourWeather, ScoredHour } from '../types.js';
import { cloudScore, lightScore, moonScore, pressureScore, rainScore, tempScore, windScore } from './curves.js';
import type { SpeciesProfile } from './profiles.js';

/** Aikaikkunan kynnys (määrittelydokumentti, Purenta-arvio). */
export const WINDOW_THRESHOLD = 70;
/** Päivältä näytettävien aikaikkunoiden enimmäismäärä. */
export const MAX_WINDOWS = 3;

const HOUR_MS = 3_600_000;

/** Tunnin tähtitieteelliset tiedot (lasketaan palvelimella suncalc-kirjastolla). */
export interface HourAstro {
  sunAltitudeDeg: number;
  /** Kuun vaihe 0–1: 0 uusikuu, 0,5 täysikuu */
  moonPhase: number;
}

/** Arvon muutos `hoursBack` tunnin takaa, jos aikasarja on siltä osin yhtenäinen. */
function changeOver(hours: HourWeather[], i: number, hoursBack: number, pick: (h: HourWeather) => number): number {
  const now = hours[i];
  const past = hours[i - hoursBack];
  if (past && Date.parse(now.time) - Date.parse(past.time) === hoursBack * HOUR_MS) {
    const diff = pick(now) - pick(past);
    return Number.isFinite(diff) ? diff : 0;
  }
  // Aikasarjan alussa käytetään tulevaa muutosta, jotta ensimmäisetkin tunnit saavat trendin.
  const future = hours[i + hoursBack];
  if (future && Date.parse(future.time) - Date.parse(now.time) === hoursBack * HOUR_MS) {
    const diff = pick(future) - pick(now);
    return Number.isFinite(diff) ? diff : 0;
  }
  return 0;
}

/** Laskee jokaiselle tunnille osapisteet ja purentapisteet 0–100. */
export function scoreHours(hours: HourWeather[], astro: HourAstro[], profile: SpeciesProfile): ScoredHour[] {
  return hours.map((h, i) => {
    const pressureTrend3h = changeOver(hours, i, 3, (x) => x.pressureHpa);
    const tempChange6h = changeOver(hours, i, 6, (x) => x.tempC);
    const { sunAltitudeDeg, moonPhase } = astro[i];
    const p = profile.prefers;

    const factors: FactorScores = {
      valoisuus: lightScore(p.valoisuus, sunAltitudeDeg),
      paine: pressureScore(p.paine, pressureTrend3h),
      tuuli: windScore(p.tuuli, h.windMs),
      pilvisyys: cloudScore(p.pilvisyys, h.cloudPct),
      sade: rainScore(p.sade, h.precipMm),
      lampotila: tempScore(p.lampotila, h.tempC, tempChange6h),
      kuu: moonScore(moonPhase),
    };

    let total = 0;
    for (const id of Object.keys(factors) as FactorId[]) total += profile.weights[id] * factors[id];

    return {
      ...h,
      score: Math.round(Math.min(1, Math.max(0, total)) * 100),
      factors: roundFactors(factors),
      sunAltitudeDeg: Math.round(sunAltitudeDeg * 10) / 10,
      pressureTrend3h: Math.round(pressureTrend3h * 10) / 10,
    };
  });
}

function roundFactors(f: FactorScores): FactorScores {
  const out = { ...f };
  for (const id of Object.keys(out) as FactorId[]) out[id] = Math.round(out[id] * 100) / 100;
  return out;
}

const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function isNextHour(a: ScoredHour, b: ScoredHour): boolean {
  return Date.parse(b.time) - Date.parse(a.time) === HOUR_MS;
}

/** Yhtenäiset jaksot, joiden jokainen tunti ylittää kynnyksen. */
function runsAbove(hours: ScoredHour[], threshold: number): ScoredHour[][] {
  const runs: ScoredHour[][] = [];
  let current: ScoredHour[] = [];
  for (const h of hours) {
    if (h.score >= threshold && (current.length === 0 || isNextHour(current[current.length - 1], h))) {
      current.push(h);
    } else {
      if (current.length) runs.push(current);
      current = h.score >= threshold ? [h] : [];
    }
  }
  if (current.length) runs.push(current);
  return runs;
}

/** Päivän paras kahden tunnin jakso (tai yksi tunti, jos tunteja on vain yksi). */
function bestBlock(hours: ScoredHour[]): ScoredHour[] {
  let best: ScoredHour[] = hours.slice(0, 1);
  for (let i = 0; i + 1 < hours.length; i++) {
    if (!isNextHour(hours[i], hours[i + 1])) continue;
    const pair = [hours[i], hours[i + 1]];
    if (best.length < 2 || average(pair.map((h) => h.score)) > average(best.map((h) => h.score))) best = pair;
  }
  return best;
}

export interface DayBiteResult {
  score: number;
  windows: BiteWindow[];
  belowThreshold: boolean;
}

/**
 * Etsii yhden päivän (aikajärjestyksessä olevat tunnit) aikaikkunat.
 * Ikkunat valitaan pisteiden mukaan ja palautetaan aikajärjestyksessä.
 * Jos mikään tunti ei ylitä kynnystä, palautetaan päivän paras kahden tunnin jakso.
 */
export function findWindows(
  dayHours: ScoredHour[],
  profile: SpeciesProfile,
  threshold = WINDOW_THRESHOLD,
  max = MAX_WINDOWS,
): DayBiteResult {
  if (dayHours.length === 0) return { score: 0, windows: [], belowThreshold: true };

  const runs = runsAbove(dayHours, threshold);
  const belowThreshold = runs.length === 0;
  const chosen = belowThreshold
    ? [bestBlock(dayHours)]
    : runs
        .map((run) => ({ run, avg: average(run.map((h) => h.score)) }))
        .sort((a, b) => b.avg - a.avg || b.run.length - a.run.length)
        .slice(0, max)
        .map((r) => r.run);

  const windows = chosen
    .map((run) => toWindow(run, profile))
    .sort((a, b) => a.startHour - b.startHour);

  return { score: Math.max(...windows.map((w) => w.score)), windows, belowThreshold };
}

function toWindow(run: ScoredHour[], profile: SpeciesProfile): BiteWindow {
  return {
    startHour: run[0].localHour,
    endHour: run[run.length - 1].localHour + 1,
    score: Math.round(average(run.map((h) => h.score))),
    highlights: windowHighlights(run, profile),
  };
}

/**
 * Sääntöpohjaiset syyt ikkunalle: tekijät, joiden osapiste on korkea ja paino suurin.
 * Toimii myös varaperusteluna, jos Clauden perustelua ei saada.
 */
export function windowHighlights(run: ScoredHour[], profile: SpeciesProfile, limit = 3): string[] {
  const avgFactor = (id: FactorId) => average(run.map((h) => h.factors[id]));
  // Pienipainoiset tekijät (kuu, lämpötila useimmilla lajeilla) eivät yksin selitä hyvää aikaa.
  const ids = (Object.keys(profile.weights) as FactorId[])
    .filter((id) => profile.weights[id] >= 0.1 && avgFactor(id) >= 0.75)
    .sort((a, b) => profile.weights[b] * avgFactor(b) - profile.weights[a] * avgFactor(a))
    .slice(0, limit);
  return ids.map((id) => factorLabel(id, run, profile));
}

function factorLabel(id: FactorId, run: ScoredHour[], profile: SpeciesProfile): string {
  const avg = (pick: (h: ScoredHour) => number) => average(run.map(pick));
  switch (id) {
    case 'valoisuus': {
      const alt = avg((h) => h.sunAltitudeDeg);
      if (alt < -6) return 'pimeä';
      if (alt <= 6) return 'hämärä';
      return 'päivänvalo';
    }
    case 'paine': {
      const trend = avg((h) => h.pressureTrend3h);
      if (trend <= -0.5) return 'laskeva ilmanpaine';
      if (trend >= 0.5) return 'nouseva ilmanpaine';
      return 'vakaa ilmanpaine';
    }
    case 'tuuli': {
      const wind = avg((h) => h.windMs);
      if (wind < 2) return 'tyyntä';
      return wind <= 6 ? 'heikko tuuli' : 'kohtalainen tuuli';
    }
    case 'pilvisyys': {
      const cloud = avg((h) => h.cloudPct);
      if (cloud >= 70) return 'pilvistä';
      return cloud >= 30 ? 'puolipilvistä' : 'aurinkoista';
    }
    case 'sade':
      return avg((h) => h.precipMm ?? 0) > 0.05 ? 'heikko sade' : 'poutaa';
    case 'lampotila':
      return profile.prefers.lampotila === 'vakaa' ? 'vakaa lämpötila' : 'sopiva lämpötila';
    case 'kuu':
      return 'uusi- tai täysikuu';
  }
}
