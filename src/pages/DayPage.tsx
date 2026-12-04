import { Link, useParams } from 'react-router-dom';
import { localDateOf } from '../lib/dates';
import { ChevronLeftIcon } from '../components/Icons';
import { useSavedLocation } from '../hooks/useSavedLocation';
import { useWeek } from '../hooks/useWeek';
import { dayMonth, decimal, symbolText, temp, weekdayLong } from '../lib/format';

export function DayPage() {
  const { date = '' } = useParams();
  const { location } = useSavedLocation();
  const week = useWeek(location);

  const hours = week.data?.hours.filter((h) => localDateOf(h.time) === date) ?? [];
  const summary = week.data?.days.find((d) => d.date === date);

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

      <section className="card">
        <h2 style={{ margin: '0 0 6px', fontSize: 15 }}>Parhaat ajat</h2>
        <p className="muted small" style={{ margin: 0 }}>
          Purenta-arvio ja perustelut tulevat vaiheessa 1.
        </p>
      </section>

      {week.isPending && <div className="skeleton" aria-hidden="true" />}
      {week.isError && <p className="error">{week.error.message}</p>}

      {summary && (
        <p className="muted small" style={{ margin: 0 }}>
          {temp(summary.minTempC)} / {temp(summary.maxTempC)} · {decimal(summary.precipMm)} mm · tuuli enintään {Math.round(summary.maxWindMs)} m/s
        </p>
      )}

      {week.data && hours.length === 0 && (
        <p className="muted">Tälle päivälle ei ole vielä tuntikohtaista ennustetta.</p>
      )}

      {hours.length > 0 && (
        <section className="card">
          <h2 style={{ margin: '0 0 4px', fontSize: 15 }}>Sää tunneittain</h2>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Klo</th>
                <th scope="col">°C</th>
                <th scope="col">mm</th>
                <th scope="col">Pilvi</th>
                <th scope="col">m/s</th>
                <th scope="col">hPa</th>
              </tr>
            </thead>
            <tbody>
              {hours.map((h) => (
                <tr key={h.time} title={symbolText(h.symbol)}>
                  <td>{h.localHour}</td>
                  <td>{temp(h.tempC)}</td>
                  <td>{h.precipMm === null ? '–' : decimal(h.precipMm)}</td>
                  <td>{Math.round(h.cloudPct)} %</td>
                  <td>{Math.round(h.windMs)}</td>
                  <td>{Math.round(h.pressureHpa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
