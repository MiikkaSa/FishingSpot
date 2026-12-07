import { afterEach, describe, expect, it, vi } from 'vitest';
import type { WeekResponse } from '../../shared/types';
import { GET } from '../week';

const metBody = {
  properties: {
    meta: { updated_at: '2026-12-03T10:00:00Z' },
    timeseries: [
      {
        time: '2026-12-03T12:00:00Z',
        data: {
          instant: { details: { air_temperature: -2, wind_speed: 4, cloud_area_fraction: 90, air_pressure_at_sea_level: 1008, wind_from_direction: 180 } },
          next_1_hours: { summary: { symbol_code: 'cloudy' }, details: { precipitation_amount: 0 } },
        },
      },
    ],
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('GET /api/week', () => {
  it('hylkää puuttuvat koordinaatit', async () => {
    const res = await GET(new Request('https://x.test/api/week'));
    expect(res.status).toBe(400);
  });

  it('hylkää Suomen ulkopuoliset koordinaatit', async () => {
    const res = await GET(new Request('https://x.test/api/week?lat=59.33&lon=18.06'));
    expect(res.status).toBe(400);
  });

  it('hylkää tuntemattoman lajin', async () => {
    const res = await GET(new Request('https://x.test/api/week?lat=61.17&lon=28.77&species=lahna'));
    expect(res.status).toBe(400);
  });

  it('vaatii MET_USER_AGENT-muuttujan', async () => {
    vi.stubEnv('MET_USER_AGENT', '');
    const res = await GET(new Request('https://x.test/api/week?lat=61.17&lon=28.77'));
    expect(res.status).toBe(500);
  });

  it('kutsuu MET Norwayta pyöristetyillä koordinaateilla ja User-Agentilla', async () => {
    vi.stubEnv('MET_USER_AGENT', 'FishingSpot/0.1 test@example.com');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(metBody), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await GET(new Request('https://x.test/api/week?lat=61.1712&lon=28.7749'));

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=1800');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('lat=61.15&lon=28.75');
    expect((init.headers as Record<string, string>)['User-Agent']).toBe('FishingSpot/0.1 test@example.com');
    const body = (await res.json()) as WeekResponse;
    expect(body.species).toBe('yleinen');
    expect(body.threshold).toBe(70);
    expect(body.days[0]).toMatchObject({ date: '2026-12-03', minTempC: -2 });
    expect(body.days[0].windows.length).toBeGreaterThan(0);
    expect(body.days[0].score).toBeGreaterThan(0);
    expect(body.hours[0].score).toBeGreaterThan(0);
    expect(body.days[0].sunrise).toMatch(/^2026-12-03T/);
  });

  it('palauttaa 502, jos MET Norway ei vastaa', async () => {
    vi.stubEnv('MET_USER_AGENT', 'FishingSpot/0.1 test@example.com');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    const res = await GET(new Request('https://x.test/api/week?lat=61.17&lon=28.77'));
    expect(res.status).toBe(502);
  });
});
