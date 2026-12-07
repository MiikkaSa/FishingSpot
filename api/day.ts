import Anthropic from '@anthropic-ai/sdk';
import { PROFILES } from '../shared/scoring/profiles.js';
import type { DayExplanation } from '../shared/types.js';
import { neonRateLimitStore, neonStore, type ExplanationStore, type RateLimitStore } from './_lib/db.js';
import { buildPromptInput, DEFAULT_MODEL, explainWithClaude, ruleBasedExplanation, windowsSignature } from './_lib/explain.js';
import { CACHE_HEADERS, errorResponse, getScoredWeek, HttpError, json, parseForecastQuery } from './_lib/forecast.js';
import { DEFAULT_LIMIT_PER_HOUR, enforceRateLimit } from './_lib/rateLimit.js';

/** Clauden kutsujen enimmäismäärä vuorokaudessa (koko sovellus), ellei ympäristömuuttuja muuta sitä. */
const DEFAULT_DAILY_LIMIT = 200;

export interface DayDeps {
  userAgent: string | undefined;
  claude: Pick<Anthropic, 'messages'> | null;
  model: string;
  store: ExplanationStore | null;
  dailyLimit: number;
  rateLimit: { store: RateLimitStore | null; perHour: number; salt: string };
}

function defaultDeps(): DayDeps {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  return {
    userAgent: process.env.MET_USER_AGENT,
    claude: apiKey ? new Anthropic({ apiKey }) : null,
    model: process.env.CLAUDE_MODEL || DEFAULT_MODEL,
    store: neonStore(),
    dailyLimit: Number(process.env.CLAUDE_DAILY_LIMIT) || DEFAULT_DAILY_LIMIT,
    rateLimit: {
      store: neonRateLimitStore(),
      perHour: Number(process.env.RATE_LIMIT_PER_HOUR) || DEFAULT_LIMIT_PER_HOUR,
      salt: process.env.RATE_LIMIT_SALT || 'fishingspot',
    },
  };
}

/**
 * GET /api/day?lat=61.17&lon=28.77&date=2026-12-08&species=yleinen
 *
 * Palauttaa päivän aikaikkunoiden perustelut. Yhdestä IP-osoitteesta sallitaan
 * RATE_LIMIT_PER_HOUR pyyntöä tunnissa (oletus 60). Järjestys:
 * 1. Neonin välimuisti (avain: ruutu, päivä, laji ja ikkunoiden pisteet)
 * 2. Claude, jos avain on asetettu ja päiväkatto ei ole täynnä
 * 3. Sääntöpohjainen perustelu, jos Claude ei ole käytettävissä tai epäonnistuu
 */
export async function handleDay(request: Request, deps: DayDeps): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    const query = parseForecastQuery(params);
    const date = params.get('date') ?? '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'Parametri date puuttuu tai ei ole muotoa VVVV-KK-PP.');

    // Vain CDN-välimuistin ohi tulevat pyynnöt lasketaan, koska välimuistista vastattu ei kutsu funktiota.
    await enforceRateLimit(request, deps.rateLimit.store, deps.rateLimit.perHour, deps.rateLimit.salt);

    const week = await getScoredWeek(query, deps.userAgent);
    const day = week.days.find((d) => d.date === date);
    if (!day) throw new HttpError(404, 'Päivälle ei ole ennustetta.');

    const fallback = ruleBasedExplanation(day, query.species);
    const explanation = await explain(day, week.hours.filter((h) => h.localDate === date), query, fallback, deps);
    return json(explanation, 200, CACHE_HEADERS);
  } catch (err) {
    return errorResponse(err);
  }
}

async function explain(
  day: Parameters<typeof buildPromptInput>[0],
  dayHours: Parameters<typeof buildPromptInput>[1],
  query: ReturnType<typeof parseForecastQuery>,
  fallback: DayExplanation,
  deps: DayDeps,
): Promise<DayExplanation> {
  if (!deps.claude || day.windows.length === 0) return fallback;

  const profile = PROFILES[query.species];
  const key = `v${profile.version}:${query.lat},${query.lon}:${day.date}:${query.species}:${windowsSignature(day)}`;

  try {
    const cached = await deps.store?.get(key);
    if (cached) return cached;

    if (deps.store && (await deps.store.incrementUsage()) > deps.dailyLimit) {
      console.warn('Clauden päiväkatto täynnä, käytetään sääntöpohjaista perustelua.');
      return fallback;
    }

    const result = await explainWithClaude(deps.claude, deps.model, buildPromptInput(day, dayHours, profile), fallback);
    await deps.store?.put(key, result);
    return result;
  } catch (err) {
    // Perustelu ei saa kaataa näkymää: virheessä näytetään sääntöpohjainen perustelu.
    console.error('Perustelun haku epäonnistui:', err);
    return fallback;
  }
}

export function GET(request: Request): Promise<Response> {
  return handleDay(request, defaultDeps());
}
