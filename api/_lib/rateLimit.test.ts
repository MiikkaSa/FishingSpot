import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RateLimitStore } from './db';
import { HttpError } from './forecast';
import { clientIp, enforceRateLimit, hashIp } from './rateLimit';

const req = (ip?: string) => new Request('https://x.test/api/day', { headers: ip ? { 'x-forwarded-for': ip } : {} });

function counter(): RateLimitStore & { buckets: Map<string, number> } {
  const buckets = new Map<string, number>();
  return {
    buckets,
    async hit(bucket) {
      const n = (buckets.get(bucket) ?? 0) + 1;
      buckets.set(bucket, n);
      return n;
    },
  };
}

afterEach(() => vi.restoreAllMocks());

describe('clientIp', () => {
  it('ottaa x-forwarded-for-otsakkeen ensimmäisen osoitteen', () => {
    expect(clientIp(req('203.0.113.7, 10.0.0.1'))).toBe('203.0.113.7');
    expect(clientIp(req())).toBe('unknown');
  });
});

describe('hashIp', () => {
  it('ei tallenna IP-osoitetta sellaisenaan ja tiiviste riippuu suolasta', () => {
    const h = hashIp('203.0.113.7', 'a');
    expect(h).not.toContain('203');
    expect(h).toHaveLength(32);
    expect(hashIp('203.0.113.7', 'b')).not.toBe(h);
  });
});

describe('enforceRateLimit', () => {
  const now = new Date('2026-12-07T12:45:00Z');

  it('päästää läpi rajaan asti ja estää sen jälkeen', async () => {
    const store = counter();
    await enforceRateLimit(req('203.0.113.7'), store, 2, 's', now);
    await enforceRateLimit(req('203.0.113.7'), store, 2, 's', now);
    const err = await enforceRateLimit(req('203.0.113.7'), store, 2, 's', now).catch((e) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err.status).toBe(429);
    expect(err.headers['Retry-After']).toBe('900'); // 15 min seuraavaan tasatuntiin
  });

  it('laskee eri IP-osoitteet ja eri tunnit erikseen', async () => {
    const store = counter();
    await enforceRateLimit(req('203.0.113.7'), store, 1, 's', now);
    await enforceRateLimit(req('198.51.100.2'), store, 1, 's', now);
    await enforceRateLimit(req('203.0.113.7'), store, 1, 's', new Date('2026-12-07T13:01:00Z'));
    expect(store.buckets.size).toBe(3);
  });

  it('päästää pyynnön läpi, jos laskuria ei ole tai se epäonnistuu', async () => {
    await expect(enforceRateLimit(req('203.0.113.7'), null, 0, 's', now)).resolves.toBeUndefined();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken: RateLimitStore = { hit: async () => Promise.reject(new Error('db down')) };
    await expect(enforceRateLimit(req('203.0.113.7'), broken, 0, 's', now)).resolves.toBeUndefined();
  });
});
