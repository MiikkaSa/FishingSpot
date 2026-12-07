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
