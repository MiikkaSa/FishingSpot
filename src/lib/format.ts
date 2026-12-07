const WEEKDAYS = ['Su', 'Ma', 'Ti', 'Ke', 'To', 'Pe', 'La'];
const WEEKDAYS_LONG = ['Sunnuntai', 'Maanantai', 'Tiistai', 'Keskiviikko', 'Torstai', 'Perjantai', 'Lauantai'];

/** "2026-12-05" → Date keskipäivällä, ettei aikavyöhyke siirrä päivää. */
function parseDate(date: string): Date {
  return new Date(`${date}T12:00:00`);
}

export function weekdayShort(date: string): string {
  return WEEKDAYS[parseDate(date).getDay()];
}

export function weekdayLong(date: string): string {
  return WEEKDAYS_LONG[parseDate(date).getDay()];
}

/** "2026-12-05" → "5.12." */
export function dayMonth(date: string): string {
  const [, m, d] = date.split('-');
  return `${Number(d)}.${Number(m)}.`;
}

export function temp(value: number): string {
  return `${Math.round(value)}°`.replace('-', '−');
}

export function decimal(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}

export function time(iso: string): string {
  return new Intl.DateTimeFormat('fi-FI', { timeZone: 'Europe/Helsinki', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

/** MET Norwayn symbolikoodi suomeksi. */
export function symbolText(symbol: string | null): string {
  if (!symbol) return '';
  const base = symbol.replace(/_(day|night|polartwilight)$/, '');
  if (base.includes('thunder')) return 'ukkonen';
  if (base.includes('sleet')) return 'räntä';
  if (base.includes('snow')) return base.startsWith('heavy') ? 'runsas lumi' : base.startsWith('light') ? 'heikko lumi' : 'lumi';
  if (base.includes('rain')) return base.startsWith('heavy') ? 'rankka sade' : base.startsWith('light') ? 'heikko sade' : 'sade';
  const map: Record<string, string> = {
    clearsky: 'selkeä',
    fair: 'enimmäkseen selkeä',
    partlycloudy: 'puolipilvinen',
    cloudy: 'pilvinen',
    fog: 'sumu',
  };
  return map[base] ?? base;
}

/** Aikaikkuna tekstinä, esim. "8–11". */
export function hourRange(startHour: number, endHour: number): string {
  return `${startHour}–${endHour}`;
}

/** ["hämärä", "pilvistä", "heikko tuuli"] → "Hämärä, pilvistä ja heikko tuuli." */
export function highlightSentence(items: string[]): string {
  if (items.length === 0) return '';
  const text = items.length === 1 ? items[0] : `${items.slice(0, -1).join(', ')} ja ${items[items.length - 1]}`;
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}
