import { describe, expect, it } from 'vitest';
import type { FactorScores, HourWeather, ScoredHour } from '../types';
import { isSpeciesId, PROFILES, SPECIES_IDS } from './profiles';
import { findWindows, scoreHours, windowHighlights } from './score';

const yleinen = PROFILES.yleinen;

function hour(i: number, over: Partial<HourWeather> = {}): HourWeather {
  const t = new Date(Date.UTC(2026, 11, 5, 4 + i)).toISOString().replace('.000Z', 'Z');
  return {
    time: t,
    localDate: '2026-12-05',
    localHour: 6 + i,
    tempC: -2,
    precipMm: 0,
    cloudPct: 85,
    windMs: 4,
    windFromDeg: 180,
    pressureHpa: 1010,
    symbol: 'cloudy',
    interpolated: false,
    ...over,
  };
}

const neutralFactors: FactorScores = { valoisuus: 0.5, paine: 0.5, tuuli: 0.5, pilvisyys: 0.5, sade: 0.5, lampotila: 0.5, kuu: 0.5 };

/** Tunnit annetuilla pisteillä peräkkäisinä tunteina klo 6 alkaen. */
function scored(scores: number[]): ScoredHour[] {
  return scores.map((score, i) => ({ ...hour(i), score, factors: neutralFactors, sunAltitudeDeg: 0, pressureTrend3h: 0 }));
}

describe('lajiprofiilit', () => {
  it('jokaisen profiilin painot ovat yhteensä 1', () => {
    for (const id of SPECIES_IDS) {
      const sum = Object.values(PROFILES[id].weights).reduce((a, b) => a + b, 0);
      expect(sum, id).toBeCloseTo(1, 10);
    }
  });

  it('tunnistaa lajit, eikä hyväksy olion perittyjä avaimia', () => {
    expect(isSpeciesId('kuha')).toBe(true);
    expect(isSpeciesId('lahna')).toBe(false);
    expect(isSpeciesId('toString')).toBe(false);
  });
});

describe('scoreHours', () => {
  it('antaa pisteet 0–100 ja osapisteet 0–1', () => {
    const hours = [hour(0), hour(1), hour(2)];
    const result = scoreHours(hours, hours.map(() => ({ sunAltitudeDeg: 0, moonPhase: 0.5 })), yleinen);
    for (const h of result) {
      expect(h.score).toBeGreaterThanOrEqual(0);
      expect(h.score).toBeLessThanOrEqual(100);
      for (const v of Object.values(h.factors)) expect(v).toBeGreaterThanOrEqual(0);
    }
  });

  it('laskee painetrendin kolmen tunnin takaa', () => {
    const hours = [0, 1, 2, 3].map((i) => hour(i, { pressureHpa: 1010 - i }));
    const result = scoreHours(hours, hours.map(() => ({ sunAltitudeDeg: 0, moonPhase: 0.25 })), yleinen);
    expect(result[3].pressureTrend3h).toBe(-3);
    // Ensimmäinen tunti käyttää tulevaa muutosta
    expect(result[0].pressureTrend3h).toBe(-3);
  });

  it('hämärä ja pilvinen tunti on parempi kuin kirkas keskipäivä myrskyssä', () => {
    const good = hour(0, { cloudPct: 90, windMs: 4 });
    const bad = hour(1, { cloudPct: 0, windMs: 14 });
    const [g, b] = scoreHours([good, bad], [{ sunAltitudeDeg: 0, moonPhase: 0 }, { sunAltitudeDeg: 30, moonPhase: 0 }], yleinen);
    expect(g.score).toBeGreaterThan(b.score);
    expect(g.score).toBeGreaterThanOrEqual(70);
  });

  it('kuha saa pimeällä paremmat pisteet kuin ahven', () => {
    const h = [hour(0)];
    const night = [{ sunAltitudeDeg: -25, moonPhase: 0.25 }];
    expect(scoreHours(h, night, PROFILES.kuha)[0].score).toBeGreaterThan(scoreHours(h, night, PROFILES.ahven)[0].score);
  });
});

describe('findWindows', () => {
  it('muodostaa ikkunat kynnyksen ylittävistä peräkkäisistä tunneista', () => {
    // klo 6  7  8  9  10 11 12
    const r = findWindows(scored([60, 72, 75, 71, 65, 80, 50]), yleinen);
    expect(r.belowThreshold).toBe(false);
    expect(r.windows.map((w) => [w.startHour, w.endHour, w.score])).toEqual([
      [7, 10, 73],
      [11, 12, 80],
    ]);
    expect(r.score).toBe(80);
  });

  it('palauttaa enintään kolme parasta ikkunaa aikajärjestyksessä', () => {
    const r = findWindows(scored([71, 0, 90, 0, 72, 0, 85, 0, 80]), yleinen);
    expect(r.windows.map((w) => w.startHour)).toEqual([8, 12, 14]);
  });

  it('huonona päivänä palauttaa parhaan kahden tunnin jakson', () => {
    const r = findWindows(scored([40, 55, 62, 58, 30]), yleinen);
    expect(r.belowThreshold).toBe(true);
    expect(r.windows).toHaveLength(1);
    expect(r.windows[0]).toMatchObject({ startHour: 8, endHour: 10, score: 60 }); // 62 + 58
    expect(r.score).toBe(60);
  });

  it('ei yhdistä tunteja, joiden välissä on aukko', () => {
    const hours = scored([80, 80]);
    hours[1] = { ...hours[1], time: '2026-12-05T08:00:00Z', localHour: 10 };
    expect(findWindows(hours, yleinen).windows).toHaveLength(2);
  });

  it('palauttaa tyhjälle päivälle nollan', () => {
    expect(findWindows([], yleinen)).toEqual({ score: 0, windows: [], belowThreshold: true });
  });
});

describe('windowHighlights', () => {
  it('nostaa esiin korkeat ja painavat tekijät luettavassa muodossa', () => {
    const run = scored([80, 80]).map((h) => ({
      ...h,
      sunAltitudeDeg: 2,
      pressureTrend3h: -1.2,
      factors: { ...neutralFactors, valoisuus: 1, paine: 0.95, pilvisyys: 0.9 },
    }));
    expect(windowHighlights(run, yleinen)).toEqual(['hämärä', 'laskeva ilmanpaine', 'pilvistä']);
  });
});
