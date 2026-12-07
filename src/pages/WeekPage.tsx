import { Link } from 'react-router-dom';
import { InstallHint } from '../components/InstallHint';
import { ChevronDownIcon } from '../components/Icons';
import { useSavedLocation } from '../hooks/useSavedLocation';
import { useWeek } from '../hooks/useWeek';
import { dayMonth, decimal, hourRange, symbolText, temp, time, weekdayShort } from '../lib/format';

/** Päivät, joiden ennuste on epävarmempi (TV-11): 5.–7. päivä. */
const UNCERTAIN_FROM_INDEX = 4;

export function WeekPage() {
  const { location, requestGps, gpsError, locating } = useSavedLocation();
  const week = useWeek(location);

  // Viikon paras päivä korostetaan, jos se ylittää kynnyksen.
  const bestDay = week.data?.days.reduce((a, d) => (d.score > a.score ? d : a), week.data.days[0]);
  const bestDayDate = bestDay && !bestDay.belowThreshold ? bestDay.date : null;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <div className="muted small">Sijainti</div>
          <h1 className="page-title">{location?.name ?? 'Ei sijaintia'}</h1>
        </div>
        <button type="button" className="btn btn--pill" disabled title="Lajivalinta tulee versiossa 2">
          Yleinen <ChevronDownIcon />
        </button>
      </header>

      <InstallHint />

      {location === null && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0 }}>Valitse paikka, jonka sään ja purenta-arvion haluat nähdä.</p>
          <button type="button" className="btn btn--primary" onClick={requestGps} disabled={locating}>
            {locating ? 'Haetaan sijaintia…' : 'Käytä nykyistä sijaintia'}
          </button>
          <Link to="/kartta?valitse=1" className="btn">
            Valitse kartalta
          </Link>
          {gpsError && <p className="error small" style={{ margin: 0 }}>{gpsError}</p>}
        </div>
      )}

      {location && (
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn" onClick={requestGps} disabled={locating}>
            {locating ? 'Haetaan…' : 'Päivitä GPS-sijainti'}
          </button>
          <Link to="/kartta?valitse=1" className="btn">
            Valitse kartalta
          </Link>
        </div>
      )}
      {location && gpsError && <p className="error small" style={{ margin: 0 }}>{gpsError}</p>}

      {week.isPending && location && Array.from({ length: 7 }, (_, i) => <div key={i} className="skeleton" aria-hidden="true" />)}
      {week.isError && <p className="error">{week.error.message}</p>}

      {week.data && (
        <>
          <div className="muted small">Ennuste päivitetty klo {time(week.data.forecastUpdatedAt)} · MET Norway</div>
          {week.data.days.map((day, i) => {
            const uncertain = i >= UNCERTAIN_FROM_INDEX;
            const bestWindow = day.windows.reduce((a, w) => (w.score > a.score ? w : a), day.windows[0]);
            const isBestDay = day.date === bestDayDate;
            const cls = `card day-card${isBestDay ? ' card--accent' : uncertain ? ' card--uncertain' : ''}`;
            return (
              <Link key={day.date} to={`/paiva/${day.date}`} className={cls}>
                <div className="day-card__day">
                  <strong>{i === 0 ? 'Tänään' : weekdayShort(day.date)}</strong>
                  <span className="muted small">{i === 0 ? `${weekdayShort(day.date)} ${dayMonth(day.date)}` : dayMonth(day.date)}</span>
                </div>
                <div className="day-card__weather">
                  <span>
                    {temp(day.minTempC)} / {temp(day.maxTempC)}
                  </span>
                  <span className="muted small">
                    {decimal(day.precipMm)} mm · {Math.round(day.maxWindMs)} m/s · {uncertain ? 'epävarma' : symbolText(day.symbol)}
                  </span>
                </div>
                <div className="day-card__score">
                  <span className={`pill${day.belowThreshold ? '' : ' pill--good'}`} aria-label={`Purentapisteet ${day.score}`}>
                    {day.score}
                  </span>
                  {bestWindow && (
                    <span className="muted small">
                      {day.belowThreshold ? 'paras' : 'klo'} {hourRange(bestWindow.startHour, bestWindow.endHour)}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </>
      )}
    </div>
  );
}
