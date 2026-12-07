import type Anthropic from '@anthropic-ai/sdk';
import type { SpeciesProfile } from '../../shared/scoring/profiles.js';
import { highlightSentence, hourRange } from '../../shared/text.js';
import type { DayExplanation, DaySummary, FactorId, ScoredHour, WindowReason } from '../../shared/types.js';

/** Edullinen ja nopea malli riittää lyhyisiin perusteluihin. Vaihdettavissa ympäristömuuttujalla. */
export const DEFAULT_MODEL = 'claude-haiku-5-5';

const FACTOR_DESCRIPTIONS: Record<FactorId, string> = {
  valoisuus: 'auringon korkeuteen perustuva valoisuus (hämärä, päivä, pimeä)',
  paine: 'ilmanpaineen muutos kolmessa tunnissa',
  tuuli: 'tuulen nopeus',
  pilvisyys: 'pilvisyys',
  sade: 'sademäärä',
  lampotila: 'lämpötilan vakaus ja taso',
  kuu: 'kuun vaihe',
};

const SYSTEM_PROMPT = `Olet FishingSpot-kalastussovelluksen avustaja. Saat JSON-muotoisena yhden päivän purenta-arvion: kalalajin, päivän sään, aikaikkunat pisteineen sekä kunkin tekijän osapisteet (0–1) ja painot.

Kirjoita suomeksi:
- jokaiselle aikaikkunalle 1–2 lauseen perustelu, miksi se on hyvä (tai paras mahdollinen) aika kalastaa,
- koko päivälle yhden lauseen yhteenveto.

Säännöt:
- Käytä vain syötteen tietoja. Älä keksi lukuja, paikkoja, vieheitä, syvyyksiä tai muita neuvoja, joita syötteessä ei ole.
- Nosta esiin tärkeimmät syyt: tekijät, joilla on korkea osapiste ja suuri paino. Voit mainita myös selvästi heikon tekijän.
- Jos belowThreshold on true, sano suoraan, ettei päivä ole erityisen hyvä, ja kerro miksi.
- Älä toista pisteitä numeroina. Säätietoja (esim. tuuli m/s) voit mainita, jos ne selventävät.
- Kirjoita rennosti mutta asiallisesti, kuin kokenut kalakaveri.
- Palauta ikkunat samassa järjestyksessä ja samoilla startHour- ja endHour-arvoilla kuin syötteessä.`;

const OUTPUT_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string', description: 'Yhden lauseen yhteenveto päivästä' },
    windows: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          startHour: { type: 'integer' },
          endHour: { type: 'integer' },
          reason: { type: 'string', description: '1–2 lauseen perustelu' },
        },
        required: ['startHour', 'endHour', 'reason'],
        additionalProperties: false,
      },
    },
  },
  required: ['summary', 'windows'],
  additionalProperties: false,
} as const;

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const r1 = (v: number) => Math.round(v * 10) / 10;

function hoursOf(dayHours: ScoredHour[], startHour: number, endHour: number): ScoredHour[] {
  return dayHours.filter((h) => h.localHour >= startHour && h.localHour < endHour);
}

/** Clauden syöte: vain tiedot, joista perustelun saa kirjoittaa. */
export function buildPromptInput(day: DaySummary, dayHours: ScoredHour[], profile: SpeciesProfile) {
  return {
    laji: profile.name,
    paiva: day.date,
    belowThreshold: day.belowThreshold,
    paivanSaa: {
      minTempC: day.minTempC,
      maxTempC: day.maxTempC,
      sadeMm: day.precipMm,
      maxTuuliMs: day.maxWindMs,
      ennusteOsinArvioitu: dayHours.some((h) => h.interpolated),
    },
    tekijat: (Object.keys(profile.weights) as FactorId[]).map((id) => ({
      id,
      kuvaus: FACTOR_DESCRIPTIONS[id],
      paino: profile.weights[id],
    })),
    aikaikkunat: day.windows.map((w) => {
      const hs = hoursOf(dayHours, w.startHour, w.endHour);
      const factorAvg = Object.fromEntries(
        (Object.keys(profile.weights) as FactorId[]).map((id) => [id, r1(avg(hs.map((h) => h.factors[id])))]),
      );
      return {
        startHour: w.startHour,
        endHour: w.endHour,
        pisteet: w.score,
        osapisteet: factorAvg,
        saa: {
          tempC: r1(avg(hs.map((h) => h.tempC))),
          tuuliMs: r1(avg(hs.map((h) => h.windMs))),
          pilvisyysPct: Math.round(avg(hs.map((h) => h.cloudPct))),
          sadeMmTunnissa: r1(avg(hs.map((h) => h.precipMm ?? 0))),
          painetrendiHpa3h: r1(avg(hs.map((h) => h.pressureTrend3h))),
          auringonKorkeusAst: r1(avg(hs.map((h) => h.sunAltitudeDeg))),
        },
        syyt: w.highlights,
      };
    }),
  };
}

/** Sääntöpohjainen perustelu: toimii aina, myös ilman Claudea ja tietokantaa. */
export function ruleBasedExplanation(day: DaySummary, species: DayExplanation['species']): DayExplanation {
  const best = day.windows.reduce((a, w) => (w.score > a.score ? w : a), day.windows[0]);
  const summary = !best
    ? 'Tälle päivälle ei ole arviota.'
    : day.belowThreshold
      ? `Ei erityisen hyvä päivä. Paras mahdollinen aika on klo ${hourRange(best.startHour, best.endHour)}.`
      : `Paras aika on klo ${hourRange(best.startHour, best.endHour)}.`;
  return {
    date: day.date,
    species,
    source: 'rules',
    summary,
    windows: day.windows.map((w) => ({
      startHour: w.startHour,
      endHour: w.endHour,
      reason: highlightSentence(w.highlights) || 'Päivän paras mahdollinen aika.',
    })),
  };
}

/**
 * Yhdistää Clauden vastauksen päivän ikkunoihin. Jos jokin ikkuna puuttuu
 * tai perustelu on tyhjä, sille käytetään sääntöpohjaista perustelua.
 */
export function mergeClaudeOutput(raw: unknown, fallback: DayExplanation): DayExplanation {
  const out = raw as { summary?: unknown; windows?: Array<{ startHour?: unknown; endHour?: unknown; reason?: unknown }> };
  const summary = typeof out?.summary === 'string' && out.summary.trim() ? out.summary.trim() : fallback.summary;
  const windows: WindowReason[] = fallback.windows.map((fw) => {
    const match = Array.isArray(out?.windows)
      ? out.windows.find((w) => w.startHour === fw.startHour && w.endHour === fw.endHour)
      : undefined;
    const reason = typeof match?.reason === 'string' && match.reason.trim() ? match.reason.trim() : fw.reason;
    return { ...fw, reason };
  });
  return { ...fallback, source: 'claude', summary, windows };
}

/** Pyytää Claudelta perustelut. Heittää virheen, jos vastausta ei voi käyttää. */
export async function explainWithClaude(
  client: Pick<Anthropic, 'messages'>,
  model: string,
  input: ReturnType<typeof buildPromptInput>,
  fallback: DayExplanation,
): Promise<DayExplanation> {
  const response = await client.messages.create({
    model,
    max_tokens: 800,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: JSON.stringify(input) }],
    output_config: { format: { type: 'json_schema', schema: OUTPUT_SCHEMA } },
  });

  if (response.stop_reason !== 'end_turn') {
    throw new Error(`Claude lopetti syystä ${response.stop_reason}.`);
  }
  const text = response.content.find((b) => b.type === 'text');
  if (!text || text.type !== 'text') throw new Error('Clauden vastauksessa ei ollut tekstiä.');
  return mergeClaudeOutput(JSON.parse(text.text), fallback);
}

/** Välimuistiavain muuttuu vain, kun päivän ikkunat tai niiden pisteet muuttuvat. */
export function windowsSignature(day: DaySummary): string {
  return day.windows.map((w) => `${w.startHour}-${w.endHour}:${w.score}`).join(',') + (day.belowThreshold ? '!' : '');
}
