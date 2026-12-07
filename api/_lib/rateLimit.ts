import { createHash } from 'node:crypto';
import type { RateLimitStore } from './db.js';
import { HttpError } from './forecast.js';

/** Pyyntöjä tunnissa yhdestä IP-osoitteesta, ellei ympäristömuuttuja muuta sitä. */
export const DEFAULT_LIMIT_PER_HOUR = 60;

/**
 * Asiakkaan IP-osoite Vercelin otsakkeista. Vercel asettaa x-forwarded-for-otsakkeen
 * itse, joten asiakas ei voi väärentää sen ensimmäistä arvoa.
 */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

/** IP-osoitetta ei tallenneta sellaisenaan: tietokantaan menee vain tiiviste. */
export function hashIp(ip: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
}

/**
 * Tarkistaa tunnin pyyntörajan. Heittää 429-virheen, kun raja ylittyy.
 * Jos laskuria ei ole (ei tietokantaa) tai se epäonnistuu, pyyntö päästetään läpi:
 * rajoitus suojaa kuluilta, mutta ei saa estää sovelluksen käyttöä.
 */
export async function enforceRateLimit(
  request: Request,
  store: RateLimitStore | null,
  limitPerHour: number,
  salt: string,
  now = new Date(),
): Promise<void> {
  if (!store) return;
  const hour = now.toISOString().slice(0, 13); // esim. 2026-12-07T12
  const bucket = `day:${hashIp(clientIp(request), salt)}:${hour}`;

  let count: number;
  try {
    count = await store.hit(bucket, 2 * 3600);
  } catch (err) {
    console.error('Pyyntörajoituksen tarkistus epäonnistui:', err);
    return;
  }

  if (count > limitPerHour) {
    const secondsToNextHour = 3600 - (now.getUTCMinutes() * 60 + now.getUTCSeconds());
    throw new HttpError(429, 'Liikaa pyyntöjä. Yritä hetken päästä uudelleen.', {
      'Retry-After': String(secondsToNextHour),
    });
  }
}
