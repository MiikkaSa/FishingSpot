/** Yhden tunnin sää, normalisoituna MET Norwayn vastauksesta. */
export interface HourWeather {
  /** ISO-aikaleima (UTC) */
  time: string;
  /** Paikallinen päivä YYYY-MM-DD (Europe/Helsinki) */
  localDate: string;
  /** Paikallinen tunti 0–23 (Europe/Helsinki) */
  localHour: number;
  tempC: number;
  /** Sade tunnin aikana, mm */
  precipMm: number | null;
  cloudPct: number;
  windMs: number;
  windFromDeg: number;
  pressureHpa: number;
  /** MET Norwayn symbolikoodi, esim. "cloudy" tai "lightrain" */
  symbol: string | null;
  /** true, jos tunti on arvioitu 6 tunnin ennusteesta (kauempana olevat päivät) */
  interpolated: boolean;
}

/** Yhden päivän sääkooste. */
export interface DayWeather {
  /** Paikallinen päivä, YYYY-MM-DD (Europe/Helsinki) */
  date: string;
  minTempC: number;
  maxTempC: number;
  precipMm: number;
  maxWindMs: number;
  /** Päivän edustava symboli (lähin klo 12) */
  symbol: string | null;
  /** Onko päivälle tuntikohtaista ennustetta (lähipäivät) vai vain 6 h jaksoja */
  hourly: boolean;
}

export type SpeciesId = 'yleinen' | 'kuha' | 'ahven' | 'kirjolohi' | 'taimen' | 'hauki' | 'siika' | 'toutain';

export type FactorId = 'valoisuus' | 'paine' | 'tuuli' | 'pilvisyys' | 'sade' | 'lampotila' | 'kuu';

/** Tekijöiden osapisteet 0–1. */
export type FactorScores = Record<FactorId, number>;

/** Tunti purentapisteineen. */
export interface ScoredHour extends HourWeather {
  /** Purentapisteet 0–100 */
  score: number;
  factors: FactorScores;
  /** Auringon korkeus asteina */
  sunAltitudeDeg: number;
  /** Ilmanpaineen muutos edelliseen kolmeen tuntiin, hPa */
  pressureTrend3h: number;
}

/** Yhtenäinen hyvä kalastusaika. */
export interface BiteWindow {
  /** Alkutunti 0–23 (paikallinen) */
  startHour: number;
  /** Lopputunti 1–24, ei sisälly ikkunaan */
  endHour: number;
  /** Ikkunan tuntien keskiarvopisteet */
  score: number;
  /** Lyhyet sääntöpohjaiset syyt, esim. "hämärä", "laskeva paine" */
  highlights: string[];
}

/** Päivän kooste viikkonäkymää varten: sää ja purenta-arvio. */
export interface DaySummary extends DayWeather {
  /** Päivän pisteet = parhaan aikaikkunan pisteet */
  score: number;
  /** Enintään 3 aikaikkunaa aikajärjestyksessä */
  windows: BiteWindow[];
  /** true, jos yksikään tunti ei yltänyt kynnykseen ja näytetään paras mahdollinen jakso */
  belowThreshold: boolean;
  /** Auringonnousu ja -lasku ISO-aikana; null napapäivänä tai -yönä */
  sunrise: string | null;
  sunset: string | null;
}

export interface WeekResponse {
  lat: number;
  lon: number;
  species: SpeciesId;
  /** Aikaikkunan kynnyspisteet */
  threshold: number;
  /** MET Norwayn ennusteen päivitysaika */
  forecastUpdatedAt: string;
  days: DaySummary[];
  hours: ScoredHour[];
}

/** Yhden aikaikkunan perustelu. */
export interface WindowReason {
  startHour: number;
  endHour: number;
  reason: string;
}

/** GET /api/day -vastaus: päivän perustelut. */
export interface DayExplanation {
  date: string;
  species: SpeciesId;
  /** "claude" = Clauden kirjoittama, "rules" = sääntöpohjainen varaperustelu */
  source: 'claude' | 'rules';
  /** Yhden lauseen yhteenveto päivästä */
  summary: string;
  windows: WindowReason[];
}
