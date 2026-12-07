import { neon } from '@neondatabase/serverless';
import type { DayExplanation } from '../../shared/types.js';

/**
 * Neon Postgres -välimuisti Clauden perusteluille ja päivittäinen käyttölaskuri.
 * Jos DATABASE_URL puuttuu, välimuistia ei käytetä ja sovellus toimii silti.
 */

type Sql = ReturnType<typeof neon>;

let sql: Sql | null | undefined;
let schemaReady: Promise<void> | null = null;

function getSql(): Sql | null {
  if (sql === undefined) sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;
  return sql;
}

function ensureSchema(db: Sql): Promise<void> {
  schemaReady ??= (async () => {
    await db`
      CREATE TABLE IF NOT EXISTS explanation_cache (
        cache_key   text PRIMARY KEY,
        payload     jsonb NOT NULL,
        created_at  timestamptz NOT NULL DEFAULT now()
      )`;
    await db`
      CREATE TABLE IF NOT EXISTS rate_limit (
        bucket      text PRIMARY KEY,
        count       integer NOT NULL DEFAULT 0,
        expires_at  timestamptz NOT NULL
      )`;
    await db`
      CREATE TABLE IF NOT EXISTS usage_daily (
        day           date PRIMARY KEY,
        claude_calls  integer NOT NULL DEFAULT 0
      )`;
  })().catch((err) => {
    schemaReady = null;
    throw err;
  });
  return schemaReady;
}

export interface RateLimitStore {
  /** Kasvattaa ämpärin laskuria ja palauttaa uuden arvon. Ämpäri vanhenee `ttlSeconds` sekunnin päästä. */
  hit(bucket: string, ttlSeconds: number): Promise<number>;
}

/** Palauttaa Neon-pohjaisen pyyntölaskurin tai null, jos tietokantaa ei ole määritetty. */
export function neonRateLimitStore(): RateLimitStore | null {
  const db = getSql();
  if (!db) return null;
  return {
    async hit(bucket, ttlSeconds) {
      await ensureSchema(db);
      const rows = (await db`
        INSERT INTO rate_limit (bucket, count, expires_at)
        VALUES (${bucket}, 1, now() + make_interval(secs => ${ttlSeconds}))
        ON CONFLICT (bucket) DO UPDATE SET count = rate_limit.count + 1
        RETURNING count`) as Array<{ count: number }>;
      const count = rows[0]?.count ?? 0;
      // Siivotaan vanhentuneet ämpärit, kun uusi ämpäri aloitetaan.
      if (count === 1) await db`DELETE FROM rate_limit WHERE expires_at < now()`;
      return count;
    },
  };
}

export interface ExplanationStore {
  get(key: string): Promise<DayExplanation | null>;
  put(key: string, value: DayExplanation): Promise<void>;
  /** Kasvattaa päivän Claude-kutsujen määrää ja palauttaa uuden määrän. */
  incrementUsage(): Promise<number>;
}

/** Palauttaa Neon-varaston tai null, jos tietokantaa ei ole määritetty. */
export function neonStore(): ExplanationStore | null {
  const db = getSql();
  if (!db) return null;
  return {
    async get(key) {
      await ensureSchema(db);
      const rows = (await db`SELECT payload FROM explanation_cache WHERE cache_key = ${key}`) as Array<{ payload: DayExplanation }>;
      return rows[0]?.payload ?? null;
    },
    async put(key, value) {
      await ensureSchema(db);
      await db`
        INSERT INTO explanation_cache (cache_key, payload) VALUES (${key}, ${JSON.stringify(value)}::jsonb)
        ON CONFLICT (cache_key) DO UPDATE SET payload = EXCLUDED.payload, created_at = now()`;
    },
    async incrementUsage() {
      await ensureSchema(db);
      const rows = (await db`
        INSERT INTO usage_daily (day, claude_calls) VALUES (CURRENT_DATE, 1)
        ON CONFLICT (day) DO UPDATE SET claude_calls = usage_daily.claude_calls + 1
        RETURNING claude_calls`) as Array<{ claude_calls: number }>;
      return rows[0]?.claude_calls ?? 0;
    },
  };
}
