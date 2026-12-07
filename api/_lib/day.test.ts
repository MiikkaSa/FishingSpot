import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DayExplanation } from '../../shared/types';
import { handleDay, type DayDeps } from '../day';
import type { ExplanationStore } from './db';
import { metFixture } from './testFixtures';

const URL_OK = 'https://x.test/api/day?lat=61.17&lon=28.77&date=2026-12-08';

function memoryStore(): ExplanationStore & { data: Map<string, DayExplanation>; calls: number } {
  const data = new Map<string, DayExplanation>();
  return {
    data,
    calls: 0,
    async get(key) {
      return data.get(key) ?? null;
    },
    async put(key, value) {
      data.set(key, value);
    },
    async incrementUsage() {
      return ++this.calls;
    },
  };
}

/** Claude-asiakkaan korvike: vastaa jokaiseen ikkunaan samalla perustelulla. */
function fakeClaude(reply: (input: { aikaikkunat: Array<{ startHour: number; endHour: number }> }) => unknown, stop = 'end_turn') {
  const create = vi.fn(async (params: { messages: Array<{ content: string }> }) => {
    const input = JSON.parse(params.messages[0].content);
    return { stop_reason: stop, content: [{ type: 'text', text: JSON.stringify(reply(input)) }] };
  });
  return { client: { messages: { create } } as unknown as DayDeps['claude'], create };
}

const goodReply = (input: { aikaikkunat: Array<{ startHour: number; endHour: number }> }) => ({
  summary: 'Pilvinen päivä ja laskeva paine.',
  windows: input.aikaikkunat.map((w) => ({ startHour: w.startHour, endHour: w.endHour, reason: 'Hämärä ja laskeva paine aktivoivat kalat.' })),
});

function deps(over: Partial<DayDeps> = {}): DayDeps {
  return {
    userAgent: 'FishingSpot/test t@example.com',
    claude: null,
    model: 'test-model',
    store: null,
    dailyLimit: 10,
    rateLimit: { store: null, perHour: 60, salt: 'test' },
    ...over,
  };
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(metFixture()), { status: 200 })));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function call(url: string, d: DayDeps) {
  const res = await handleDay(new Request(url), d);
  return { status: res.status, body: (await res.json()) as DayExplanation & { error?: string } };
}

describe('GET /api/day', () => {
  it('tarkistaa päivämäärän muodon', async () => {
    const { status } = await call('https://x.test/api/day?lat=61.17&lon=28.77&date=8.12.', deps());
    expect(status).toBe(400);
  });

  it('palauttaa 404, jos päivälle ei ole ennustetta', async () => {
    const { status } = await call('https://x.test/api/day?lat=61.17&lon=28.77&date=2027-01-01', deps());
    expect(status).toBe(404);
  });

  it('käyttää sääntöpohjaista perustelua ilman Claude-avainta', async () => {
    const { status, body } = await call(URL_OK, deps());
    expect(status).toBe(200);
    expect(body.source).toBe('rules');
    expect(body.windows.length).toBeGreaterThan(0);
    expect(body.windows[0].reason).toMatch(/\.$/);
  });

  it('pyytää perustelut Claudelta ja tallentaa ne välimuistiin', async () => {
    const store = memoryStore();
    const { client, create } = fakeClaude(goodReply);
    const first = await call(URL_OK, deps({ claude: client, store }));
    expect(first.body.source).toBe('claude');
    expect(first.body.summary).toBe('Pilvinen päivä ja laskeva paine.');
    expect(first.body.windows[0].reason).toContain('laskeva paine');

    const second = await call(URL_OK, deps({ claude: client, store }));
    expect(second.body).toEqual(first.body);
    expect(create).toHaveBeenCalledTimes(1); // toinen haku tuli välimuistista
  });

  it('lähettää Claudelle strukturoidun tulostemuodon ja vain syötetiedot', async () => {
    const { client, create } = fakeClaude(goodReply);
    await call(URL_OK, deps({ claude: client }));
    const params = create.mock.calls[0][0] as unknown as { model: string; output_config: { format: { type: string } }; messages: Array<{ content: string }> };
    expect(params.model).toBe('test-model');
    expect(params.output_config.format.type).toBe('json_schema');
    const input = JSON.parse(params.messages[0].content);
    expect(input.laji).toBe('Yleinen');
    expect(input.aikaikkunat[0]).toHaveProperty('osapisteet.valoisuus');
  });

  it('käyttää sääntöpohjaista perustelua, kun päiväkatto on täynnä', async () => {
    const store = memoryStore();
    store.calls = 10;
    const { client, create } = fakeClaude(goodReply);
    const { body } = await call(URL_OK, deps({ claude: client, store, dailyLimit: 10 }));
    expect(body.source).toBe('rules');
    expect(create).not.toHaveBeenCalled();
  });

  it('ei kaadu, jos Claude epäonnistuu', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const create = vi.fn(async () => {
      throw new Error('overloaded');
    });
    const { status, body } = await call(URL_OK, deps({ claude: { messages: { create } } as unknown as DayDeps['claude'] }));
    expect(status).toBe(200);
    expect(body.source).toBe('rules');
  });

  it('hylkää katkenneen vastauksen ja palaa sääntöihin', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { client } = fakeClaude(goodReply, 'max_tokens');
    const { body } = await call(URL_OK, deps({ claude: client }));
    expect(body.source).toBe('rules');
  });

  it('palauttaa 429, kun IP-osoitteen tuntiraja ylittyy', async () => {
    const counts = new Map<string, number>();
    const rateStore = { hit: async (bucket: string) => counts.set(bucket, (counts.get(bucket) ?? 0) + 1).get(bucket)! };
    const d = deps({ rateLimit: { store: rateStore, perHour: 2, salt: 'test' } });
    const req = () => handleDay(new Request(URL_OK, { headers: { 'x-forwarded-for': '203.0.113.7' } }), d);
    expect((await req()).status).toBe(200);
    expect((await req()).status).toBe(200);
    const blocked = await req();
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(0);
  });

  it('täydentää puuttuvan ikkunan perustelun säännöillä', async () => {
    const { client } = fakeClaude(() => ({ summary: 'Hyvä päivä.', windows: [] }));
    const { body } = await call(URL_OK, deps({ claude: client }));
    expect(body.source).toBe('claude');
    expect(body.summary).toBe('Hyvä päivä.');
    expect(body.windows.every((w) => w.reason.length > 0)).toBe(true);
  });
});
