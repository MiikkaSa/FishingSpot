import type { MetCompact } from './met';

/**
 * Testien MET Norway -vastaus: tuntidataa `hourlyCount` tuntia klo 6 (paikallista) alkaen.
 * Pilvinen, heikkotuulinen ja hitaasti laskeva paine tuottavat hyviä aikaikkunoita.
 */
export function metFixture(hourlyCount = 48): MetCompact {
  const start = Date.UTC(2026, 11, 8, 4); // 8.12.2026 klo 6 Helsingissä
  const timeseries: MetCompact['properties']['timeseries'] = [];
  for (let i = 0; i < hourlyCount; i++) {
    timeseries.push({
      time: new Date(start + i * 3_600_000).toISOString().replace('.000Z', 'Z'),
      data: {
        instant: {
          details: {
            air_temperature: -2,
            wind_speed: 4,
            cloud_area_fraction: 90,
            air_pressure_at_sea_level: 1012 - i * 0.4,
            wind_from_direction: 200,
          },
        },
        next_1_hours: { summary: { symbol_code: 'cloudy' }, details: { precipitation_amount: 0 } },
      },
    });
  }
  return { properties: { meta: { updated_at: '2026-12-08T03:30:00Z' }, timeseries } };
}
