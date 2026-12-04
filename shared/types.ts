/** Yhden tunnin sää, normalisoituna MET Norwayn vastauksesta. */
export interface HourWeather {
  /** ISO-aikaleima (UTC) */
  time: string;
  /** Paikallinen tunti 0–23 (Europe/Helsinki) */
  localHour: number;
  tempC: number;
  /** Sade seuraavan tunnin aikana, mm */
  precipMm: number | null;
  cloudPct: number;
  windMs: number;
  windFromDeg: number;
  pressureHpa: number;
  /** MET Norwayn symbolikoodi, esim. "cloudy" tai "lightrain" */
  symbol: string | null;
}

/** Yhden päivän kooste viikkonäkymää varten. */
export interface DaySummary {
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

export interface WeekResponse {
  lat: number;
  lon: number;
  /** MET Norwayn ennusteen päivitysaika */
  forecastUpdatedAt: string;
  days: DaySummary[];
  hours: HourWeather[];
}
