const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Helsinki', year: 'numeric', month: '2-digit', day: '2-digit' });

/** ISO-aikaleima → paikallinen päivä YYYY-MM-DD (Europe/Helsinki). */
export function localDateOf(iso: string): string {
  return fmt.format(new Date(iso));
}
