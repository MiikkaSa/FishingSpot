import type { FactorId, SpeciesId } from '../types.js';
import type { CloudPreference, LightPreference, PressurePreference, RainPreference, TempPreference, WindPreference } from './curves.js';

export interface SpeciesProfile {
  id: SpeciesId;
  name: string;
  version: number;
  /** Painot, summa 1,00 (määrittelydokumentin taulukko) */
  weights: Record<FactorId, number>;
  /** Millaiset olosuhteet antavat tekijälle korkean osapisteen */
  prefers: {
    valoisuus: LightPreference;
    paine: PressurePreference;
    tuuli: WindPreference;
    pilvisyys: CloudPreference;
    sade: RainPreference;
    lampotila: TempPreference;
  };
}

const w = (valoisuus: number, paine: number, tuuli: number, pilvisyys: number, sade: number, lampotila: number, kuu: number) => ({
  valoisuus,
  paine,
  tuuli,
  pilvisyys,
  sade,
  lampotila,
  kuu,
});

export const PROFILES: Record<SpeciesId, SpeciesProfile> = {
  yleinen: {
    id: 'yleinen', name: 'Yleinen', version: 1,
    weights: w(0.3, 0.2, 0.15, 0.15, 0.1, 0.05, 0.05),
    prefers: { valoisuus: 'hamara', paine: 'vakaa_tai_laskeva', tuuli: 'kohtalainen', pilvisyys: 'pilvinen', sade: 'heikko_ok', lampotila: 'vakaa' },
  },
  kuha: {
    id: 'kuha', name: 'Kuha', version: 1,
    weights: w(0.4, 0.15, 0.15, 0.15, 0.05, 0.05, 0.05),
    prefers: { valoisuus: 'hamara_ja_pimea', paine: 'vakaa_tai_laskeva', tuuli: 'kohtalainen_kova', pilvisyys: 'pilvinen', sade: 'heikko_ok', lampotila: 'vakaa' },
  },
  ahven: {
    id: 'ahven', name: 'Ahven', version: 1,
    weights: w(0.2, 0.25, 0.1, 0.1, 0.1, 0.2, 0.05),
    prefers: { valoisuus: 'paiva', paine: 'vakaa', tuuli: 'kohtalainen', pilvisyys: 'puolipilvinen', sade: 'heikko_ok', lampotila: 'lammin_vakaa' },
  },
  kirjolohi: {
    id: 'kirjolohi', name: 'Kirjolohi', version: 1,
    weights: w(0.2, 0.15, 0.15, 0.2, 0.1, 0.15, 0.05),
    prefers: { valoisuus: 'aamu_ilta', paine: 'vakaa_tai_laskeva', tuuli: 'kohtalainen', pilvisyys: 'pilvinen', sade: 'heikko_ok', lampotila: 'viilea_vakaa' },
  },
  taimen: {
    id: 'taimen', name: 'Taimen', version: 1,
    weights: w(0.3, 0.15, 0.15, 0.2, 0.1, 0.05, 0.05),
    prefers: { valoisuus: 'hamara', paine: 'vakaa_tai_laskeva', tuuli: 'kohtalainen', pilvisyys: 'pilvinen', sade: 'heikko_hyva', lampotila: 'vakaa' },
  },
  hauki: {
    id: 'hauki', name: 'Hauki', version: 1,
    weights: w(0.2, 0.25, 0.15, 0.2, 0.1, 0.05, 0.05),
    prefers: { valoisuus: 'paiva', paine: 'laskeva', tuuli: 'kohtalainen', pilvisyys: 'pilvinen', sade: 'heikko_ok', lampotila: 'vakaa' },
  },
  siika: {
    id: 'siika', name: 'Siika', version: 1,
    weights: w(0.35, 0.2, 0.2, 0.1, 0.05, 0.05, 0.05),
    prefers: { valoisuus: 'hamara', paine: 'vakaa', tuuli: 'tyyni', pilvisyys: 'puolipilvinen', sade: 'heikko_ok', lampotila: 'vakaa' },
  },
  toutain: {
    id: 'toutain', name: 'Toutain', version: 1,
    weights: w(0.25, 0.15, 0.1, 0.1, 0.05, 0.3, 0.05),
    prefers: { valoisuus: 'paiva', paine: 'vakaa_tai_laskeva', tuuli: 'kohtalainen', pilvisyys: 'aurinkoinen_ok', sade: 'heikko_ok', lampotila: 'lammin_vakaa' },
  },
};

export const SPECIES_IDS = Object.keys(PROFILES) as SpeciesId[];

export function isSpeciesId(value: string): value is SpeciesId {
  return Object.hasOwn(PROFILES, value);
}
