/**
 * Osapistefunktiot: muuttavat yksittäisen säätekijän arvon osapisteeksi 0–1.
 *
 * Kalibrointi: tavanomainen sää antaa noin 0,5–0,6 ja vain selvästi suotuisa
 * olosuhde lähelle 1. Näin kynnys 70 vaatii useamman suotuisan tekijän yhtä aikaa.
 *
 * Käyrät ovat paloittain lineaarisia, ja niiden pisteet ovat alustavia
 * kalastusperinteeseen perustuvia oletuksia. Säädä niitä kokemusten mukaan:
 * yksikkötestit (curves.test.ts) kertovat, jos muutos rikkoo perusoletuksen.
 */

/** Pistepari [x, y]. x-arvojen on oltava kasvavassa järjestyksessä. */
export type Curve = ReadonlyArray<readonly [number, number]>;

/** Paloittain lineaarinen interpolointi. Arvot käyrän ulkopuolella saavat lähimmän päätepisteen y:n. */
export function piecewise(x: number, curve: Curve): number {
  if (!Number.isFinite(x)) return 0.5;
  const first = curve[0];
  const last = curve[curve.length - 1];
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < curve.length; i++) {
    const [x1, y1] = curve[i];
    if (x <= x1) {
      const [x0, y0] = curve[i - 1];
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return last[1];
}

// ---------- Valoisuus: auringon korkeus asteina ----------

export type LightPreference = 'hamara' | 'hamara_ja_pimea' | 'paiva' | 'aamu_ilta';

const LIGHT: Record<LightPreference, Curve> = {
  // Paras porvarillisen hämärän ja matalan auringon aikaan (−6°…+6°).
  hamara: [[-18, 0.2], [-6, 1], [6, 1], [20, 0.3]],
  // Kuten hämärä, mutta myös pimeä on hyvää aikaa.
  hamara_ja_pimea: [[-18, 0.65], [-12, 0.8], [-6, 1], [6, 1], [20, 0.2]],
  // Päivänvalossa saalistava kala; yö heikko.
  paiva: [[-12, 0.1], [-6, 0.3], [0, 0.6], [10, 1]],
  // Aamut ja illat parhaita, päiväkin kohtalainen.
  aamu_ilta: [[-18, 0.2], [-6, 0.9], [0, 1], [6, 1], [20, 0.5]],
};

export function lightScore(pref: LightPreference, sunAltitudeDeg: number): number {
  return piecewise(sunAltitudeDeg, LIGHT[pref]);
}

// ---------- Ilmanpaine: muutos 3 tunnissa, hPa ----------

export type PressurePreference = 'vakaa_tai_laskeva' | 'laskeva' | 'vakaa';

const PRESSURE: Record<PressurePreference, Curve> = {
  vakaa_tai_laskeva: [[-4, 0.6], [-2, 1], [-0.5, 0.8], [0, 0.6], [1, 0.5], [2, 0.3], [4, 0.1]],
  laskeva: [[-4, 0.8], [-1.5, 1], [0, 0.5], [1, 0.35], [2.5, 0.2], [4, 0.1]],
  vakaa: [[-4, 0.2], [-1, 0.7], [0, 0.9], [1, 0.7], [3, 0.2], [5, 0.1]],
};

export function pressureScore(pref: PressurePreference, trend3h: number): number {
  return piecewise(trend3h, PRESSURE[pref]);
}

// ---------- Tuuli: nopeus m/s ----------

export type WindPreference = 'tyyni' | 'kohtalainen' | 'kohtalainen_kova';

const WIND: Record<WindPreference, Curve> = {
  tyyni: [[0, 0.9], [2, 0.9], [6, 0.3], [12, 0]],
  kohtalainen: [[0, 0.4], [3, 0.9], [5, 0.9], [8, 0.5], [12, 0.2], [15, 0]],
  kohtalainen_kova: [[0, 0.3], [4, 0.9], [8, 0.9], [12, 0.3], [16, 0]],
};

export function windScore(pref: WindPreference, windMs: number): number {
  return piecewise(windMs, WIND[pref]);
}

// ---------- Pilvisyys: % ----------

export type CloudPreference = 'pilvinen' | 'puolipilvinen' | 'aurinkoinen_ok';

const CLOUD: Record<CloudPreference, Curve> = {
  pilvinen: [[0, 0.2], [50, 0.5], [85, 0.9], [100, 0.9]],
  puolipilvinen: [[0, 0.4], [40, 0.9], [80, 0.9], [100, 0.7]],
  aurinkoinen_ok: [[0, 0.8], [100, 0.5]],
};

export function cloudScore(pref: CloudPreference, cloudPct: number): number {
  return piecewise(cloudPct, CLOUD[pref]);
}

// ---------- Sade: mm/h ----------

export type RainPreference = 'heikko_ok' | 'heikko_hyva';

const RAIN: Record<RainPreference, Curve> = {
  // Pouta hyvä, heikko sade vielä parempi, rankka sade huono.
  heikko_ok: [[0, 0.6], [0.1, 0.8], [0.5, 0.8], [2, 0.4], [5, 0.1]],
  // Heikko sade samentaa vettä ja aktivoi (taimen).
  heikko_hyva: [[0, 0.5], [0.1, 0.9], [1, 0.9], [3, 0.4], [6, 0.2]],
};

export function rainScore(pref: RainPreference, precipMm: number | null): number {
  return piecewise(precipMm ?? 0, RAIN[pref]);
}

// ---------- Lämpötila: vakaus ja taso ----------

export type TempPreference = 'vakaa' | 'lammin_vakaa' | 'viilea_vakaa';

/** Lämpötilan muutos 6 tunnissa: jyrkkä lasku on huonompi kuin nousu. */
export function tempStability(change6h: number): number {
  return change6h < 0
    ? piecewise(-change6h, [[0, 0.8], [2, 0.7], [5, 0.3], [8, 0.1]])
    : piecewise(change6h, [[0, 0.8], [4, 0.7], [8, 0.4]]);
}

// Ilman lämpötila on karkea korvike veden lämpötilalle.
const WARMTH: Curve = [[-10, 0.1], [0, 0.3], [10, 0.7], [18, 1]];
const COOLNESS: Curve = [[-15, 0.5], [0, 0.9], [12, 1], [18, 0.6], [24, 0.2]];

export function tempScore(pref: TempPreference, tempC: number, change6h: number): number {
  const stability = tempStability(change6h);
  if (pref === 'lammin_vakaa') return 0.6 * stability + 0.4 * piecewise(tempC, WARMTH);
  if (pref === 'viilea_vakaa') return 0.6 * stability + 0.4 * piecewise(tempC, COOLNESS);
  return stability;
}

// ---------- Kuu: vaihe 0–1 (0 uusikuu, 0,5 täysikuu) ----------

/** Perinne: uusi- ja täysikuun aikaan syönti on vilkkaampaa. Paino on pieni. */
export function moonScore(phase: number): number {
  const distance = Math.min(phase, Math.abs(phase - 0.5), 1 - phase);
  return piecewise(distance, [[0, 1], [0.25, 0.3]]);
}
