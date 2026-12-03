import { describe, expect, it } from 'vitest';
import { localDate, localHour, normalizeMet, type MetCompact } from './met';

type Entry = MetCompact['properties']['timeseries'][number];

function hourly(time: string, temp: number, precip = 0, wind = 3): Entry {
  return {
    time,
    data: {
      instant: { details: { air_temperature: temp, wind_speed: wind, cloud_area_fraction: 80, air_pressure_at_sea_level: 1010, wind_from_direction: 200 } },
      next_1_hours: { summary: { symbol_code: 'cloudy' }, details: { precipitation_amount: precip } },
      next_6_hours: { summary: { symbol_code: 'cloudy' }, details: { precipitation_amount: precip * 6 } },
    },
  };
}

function sixHourly(time: string, temp: number, precip6: number): Entry {
  return {
    time,
    data: {
      instant: { details: { air_temperature: temp, wind_speed: 5 } },
      next_6_hours: { summary: { symbol_code: 'lightrain' }, details: { precipitation_amount: precip6 } },
    },
  };
}

const fixture: MetCompact = {
  properties: {
    meta: { updated_at: '2026-12-03T10:00:00Z' },
    timeseries: [
      hourly('2026-12-03T21:00:00Z', -4, 0.2), // 3.12. klo 23
      hourly('2026-12-03T22:00:00Z', -5, 0.3), // 4.12. klo 0
      hourly('2026-12-03T23:00:00Z', -6, 0, 7), // 4.12. klo 1
      sixHourly('2026-12-04T04:00:00Z', -2, 1.5), // 4.12. klo 6
      sixHourly('2026-12-04T10:00:00Z', 1, 0.5), // 4.12. klo 12
    ],
  },
};

describe('aikavyöhykkeet', () => {
  it('muuntaa UTC-ajan Helsingin päiväksi ja tunniksi', () => {
    expect(localDate('2026-12-03T21:00:00Z')).toBe('2026-12-03');
    expect(localHour('2026-12-03T21:00:00Z')).toBe(23);
    expect(localDate('2026-12-03T22:00:00Z')).toBe('2026-12-04');
    expect(localHour('2026-12-03T22:00:00Z')).toBe(0);
  });
});

describe('normalizeMet', () => {
  const result = normalizeMet(fixture, 61.15, 28.75);

  it('palauttaa vain tuntiresoluution rivit tunteina', () => {
    expect(result.hours).toHaveLength(3);
    expect(result.hours[0]).toMatchObject({ localHour: 23, tempC: -4, precipMm: 0.2, symbol: 'cloudy' });
  });

  it('ryhmittelee päivät Helsingin ajan mukaan', () => {
    expect(result.days.map((d) => d.date)).toEqual(['2026-12-03', '2026-12-04']);
  });

  it('laskee päivän koosteen tunti- ja 6 tunnin jaksoista', () => {
    const day = result.days[1];
    expect(day.minTempC).toBe(-6);
    expect(day.maxTempC).toBe(1);
    expect(day.maxWindMs).toBe(7);
    expect(day.precipMm).toBe(2.3); // 0,3 + 0 + 1,5 + 0,5
    expect(day.symbol).toBe('lightrain'); // lähin klo 12
    expect(day.hourly).toBe(true);
  });

  it('säilyttää ennusteen aikaleiman ja koordinaatit', () => {
    expect(result).toMatchObject({ lat: 61.15, lon: 28.75, forecastUpdatedAt: '2026-12-03T10:00:00Z' });
  });
});
