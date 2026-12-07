import { describe, expect, it } from 'vitest';
import { lightScore, moonScore, piecewise, pressureScore, rainScore, tempScore, tempStability, windScore } from './curves';

describe('piecewise', () => {
  const curve = [[0, 0], [10, 1], [20, 0.5]] as const;

  it('interpoloi pisteiden välillä', () => {
    expect(piecewise(5, curve)).toBeCloseTo(0.5);
    expect(piecewise(15, curve)).toBeCloseTo(0.75);
  });

  it('rajaa arvot käyrän päätepisteisiin', () => {
    expect(piecewise(-5, curve)).toBe(0);
    expect(piecewise(99, curve)).toBe(0.5);
  });

  it('antaa puuttuvalle arvolle neutraalin 0,5', () => {
    expect(piecewise(NaN, curve)).toBe(0.5);
  });
});

describe('valoisuus', () => {
  it('hämärä on hämärälajeille parasta aikaa', () => {
    expect(lightScore('hamara', 0)).toBe(1);
    expect(lightScore('hamara', 30)).toBeLessThan(0.5);
  });

  it('kuha viihtyy pimeässä, ahven päivänvalossa', () => {
    expect(lightScore('hamara_ja_pimea', -20)).toBeGreaterThan(lightScore('paiva', -20));
    expect(lightScore('paiva', 15)).toBeGreaterThan(lightScore('hamara_ja_pimea', 15));
  });
});

describe('ilmanpaine', () => {
  it('hauki pitää laskevasta paineesta enemmän kuin nousevasta', () => {
    expect(pressureScore('laskeva', -2)).toBeGreaterThan(pressureScore('laskeva', 2));
  });

  it('jyrkkä nousu on huono kaikille', () => {
    for (const pref of ['vakaa_tai_laskeva', 'laskeva', 'vakaa'] as const) {
      expect(pressureScore(pref, 4)).toBeLessThanOrEqual(0.3);
    }
  });
});

describe('tuuli', () => {
  it('siika suosii tyyntä, kuha kohtalaista tai kovaa', () => {
    expect(windScore('tyyni', 1)).toBeGreaterThan(windScore('tyyni', 8));
    expect(windScore('kohtalainen_kova', 8)).toBeGreaterThan(windScore('kohtalainen_kova', 1));
  });

  it('myrsky on huono kaikille', () => {
    for (const pref of ['tyyni', 'kohtalainen', 'kohtalainen_kova'] as const) {
      expect(windScore(pref, 16)).toBeLessThanOrEqual(0.1);
    }
  });
});

describe('sade', () => {
  it('rankka sade on huonompi kuin heikko', () => {
    expect(rainScore('heikko_ok', 0.3)).toBeGreaterThan(rainScore('heikko_ok', 4));
    expect(rainScore('heikko_hyva', 0.5)).toBeGreaterThan(rainScore('heikko_hyva', 0));
  });

  it('puuttuva sadetieto tulkitaan poudaksi', () => {
    expect(rainScore('heikko_ok', null)).toBe(rainScore('heikko_ok', 0));
  });
});

describe('lämpötila', () => {
  it('jyrkkä viileneminen on huonompi kuin lämpeneminen', () => {
    expect(tempStability(-6)).toBeLessThan(tempStability(6));
    expect(tempStability(0)).toBeGreaterThan(tempStability(-3));
  });

  it('lämpöä suosiva laji saa lämpimällä enemmän pisteitä', () => {
    expect(tempScore('lammin_vakaa', 18, 0)).toBeGreaterThan(tempScore('lammin_vakaa', -5, 0));
    expect(tempScore('viilea_vakaa', 5, 0)).toBeGreaterThan(tempScore('viilea_vakaa', 24, 0));
  });
});

describe('kalibrointi', () => {
  it('tavanomainen sää antaa keskitason osapisteen, vain suotuisa lähes täydet', () => {
    expect(pressureScore('vakaa_tai_laskeva', 0)).toBeLessThan(0.75);
    expect(pressureScore('vakaa_tai_laskeva', -2)).toBe(1);
    expect(rainScore('heikko_ok', 0)).toBeLessThan(0.75);
  });
});

describe('kuu', () => {
  it('uusi- ja täysikuu saavat parhaat pisteet', () => {
    expect(moonScore(0)).toBe(1);
    expect(moonScore(0.5)).toBe(1);
    expect(moonScore(0.25)).toBeLessThan(0.5);
  });
});
