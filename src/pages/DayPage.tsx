import { Link, useParams } from 'react-router-dom';
import type { BiteWindow, ScoredHour } from '../../shared/types';
import { ChevronLeftIcon } from '../components/Icons';
import { useDayExplanation } from '../hooks/useDayExplanation';
import { useSavedLocation } from '../hooks/useSavedLocation';
import { useWeek } from '../hooks/useWeek';
import { dayMonth, decimal, highlightSentence, hourRange, symbolText, temp, time, weekdayLong } from '../lib/format';

const CHART_HEIGHT = 120;

export function DayPage() {
  const { date = '' } = useParams();
  const { location } = useSavedLocation();
  const week = useWeek(location);
  const explanation = useDayExplanation(location, date);

  const day = week.data?.days.find((d) => d.date === date);
  const hours = week.data?.hours.filter((h) => h.localDate === date) ?? [];
  const threshold = week.data?.threshold ?? 70;
  const bestScore = day ? Math.max(...day.windows.map((w) => w.score)) : 0;
  const reasonFor = (w: BiteWindow) =>
    explanation.data?.windows.find((r) => r.startHour === w.startHour && r.endHour === w.endHour)?.reason;

  return (
    <div className="page">
      <header className="page-header">
        <Link to="/" className="btn" style={{ border: 'none', background: 'none', paddingLeft: 0, color: 'var(--accent-text)' }}>
          <ChevronLeftIcon /> Viikko
        </Link>
        <h1 className="page-title" style={{ fontSize: 18 }}>
          {date ? `${weekdayLong(date)} ${dayMonth(date)}` : ''}
        </h1>
      </header>

      {week.isPending && <div className="skeleton" aria-hidden="true" />}
      {week.isError && <p className="error">{week.error.message}</p>}
      {week.data && !day && <p className="muted">Tälle päivälle ei ole ennustetta.</p>}

      {day && (
        <>
          <div className="muted small" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
            {day.sunrise && day.sunset && (
              <span>
                Aurinko {time(day.sunrise)}–{time(day.sunset)}
              </span>
            )}
            <span>
              {temp(day.minTempC)} / {temp(day.maxTempC)} · {decimal(day.precipMm)} mm · tuuli enintään {Math.round(day.maxWindMs)} m/s
            </span>
          </div>

          <section>
            <h2 className="section-title">{day.belowThreshold ? 'Paras mahdollinen aika' : 'Parhaat ajat'}</h2>
            {explanation.data?.summary ? (
              <p style={{ margin: '0 0 10px', lineHeight: 1.5 }}>{explanation.data.summary}</p>
            ) : (
              day.belowThreshold && (
                <p className="muted small" style={{ margin: '0 0 8px' }}>
                  Ei erityisen hyvä päivä: yksikään tunti ei yllä {threshold} pisteeseen.
                </p>
              )
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {day.windows.map((w) => (
                <WindowCard
                  key={w.startHour}
                  window={w}
                  best={w.score === bestScore && !day.belowThreshold}
                  good={!day.belowThreshold}
                  reason={reasonFor(w)}
                  loading={explanation.isPending}
                />
              ))}
            </div>
            {explanation.data?.source === 'claude' && (
              <p className="muted small" style={{ margin: '8px 0 0' }}>
                Perustelut: Claude. Pisteet lasketaan säädatasta.
              </p>
            )}
          </section>

          {hours.length > 0 && <ScoreChart hours={hours} threshold={threshold} />}

          {hours.some((h) => h.interpolated) && (
            <p className="muted small" style={{ margin: 0 }}>
              Osa tunneista on arvioitu 6 tunnin ennusteesta, joten pisteet ovat suuntaa antavia.
            </p>
          )}

          {hours.length > 0 && (
            <details className="card">
              <summary>Sää tunneittain</summary>
              <table className="table" style={{ marginTop: 8 }}>
                <thead>
                  <tr>
                    <th scope="col">Klo</th>
                    <th scope="col">Pisteet</th>
                    <th scope="col">°C</th>
                    <th scope="col">mm</th>
                    <th scope="col">m/s</th>
                    <th scope="col">hPa</th>
                  </tr>
                </thead>
                <tbody>
                  {hours.map((h) => (
                    <tr key={h.time} title={symbolText(h.symbol)}>
                      <td>{h.localHour}</td>
                      <td>{h.score}</td>
                      <td>{temp(h.tempC)}</td>
                      <td>{h.precipMm === null ? '–' : decimal(h.precipMm)}</td>
                      <td>{Math.round(h.windMs)}</td>
                      <td>{Math.round(h.pressureHpa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
        </>
      )}
    </div>
  );
}

interface WindowCardProps {
  window: BiteWindow;
  best: boolean;
  good: boolean;
  /** Clauden tai sääntöpohjainen perustelu; puuttuessa näytetään ikkunan omat syyt */
  reason: string | undefined;
  loading: boolean;
}

function WindowCard({ window: w, best, good, reason, loading }: WindowCardProps) {
  const text = reason ?? highlightSentence(w.highlights);
  return (
    <article className={`card window-card${best ? ' card--accent' : ''}`} aria-busy={loading && !reason}>
      <div className="window-card__head">
        <span className="window-card__time">klo {hourRange(w.startHour, w.endHour)}</span>
        <span className={`pill${good ? ' pill--good' : ''}`}>{w.score}</span>
      </div>
      {text && <p>{text}</p>}
      {loading && !reason && <span className="muted small">Perustelu latautuu…</span>}
    </article>
  );
}

function ScoreChart({ hours, threshold }: { hours: ScoredHour[]; threshold: number }) {
  // Pylväs jokaiselle vuorokauden tunnille; puuttuvat tunnit (esim. jo menneet) jäävät tyhjiksi.
  const byHour = new Map(hours.map((h) => [h.localHour, h]));
  const best = hours.reduce((a, b) => (b.score > a.score ? b : a));

  return (
    <section>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 className="section-title">Pisteet tunneittain</h2>
        <span className="muted small">katkoviiva = {threshold}</span>
      </div>
      <div
        className="score-chart"
        role="img"
        aria-label={`Pisteet tunneittain. Paras tunti klo ${best.localHour}, ${best.score} pistettä.`}
      >
        {Array.from({ length: 24 }, (_, hour) => {
          const h = byHour.get(hour);
          return (
            <div
              key={hour}
              className={`score-chart__bar${h && h.score >= threshold ? ' score-chart__bar--good' : ''}`}
              style={{ height: h ? `${(h.score / 100) * CHART_HEIGHT}px` : 0 }}
              title={h ? `klo ${hour}: ${h.score}` : undefined}
            />
          );
        })}
        <div className="score-chart__threshold" style={{ bottom: `${(threshold / 100) * CHART_HEIGHT}px` }} aria-hidden="true" />
      </div>
      <div className="score-chart__labels" aria-hidden="true">
        {Array.from({ length: 24 }, (_, hour) => (
          <span key={hour}>{hour % 6 === 0 ? hour : ''}</span>
        ))}
      </div>
    </section>
  );
}
