/** Ruudukon koko asteina. Saman ruudun käyttäjät jakavat välimuistin. */
export const GRID_DEG = 0.05;

/** Pyöristää koordinaatin ruudukkoon. Tarkka sijainti ei lähde laitteelta. */
export function roundToGrid(value: number, grid = GRID_DEG): number {
  const rounded = Math.round(value / grid) * grid;
  return Number(rounded.toFixed(4));
}

/** Suomen karkea rajaus: sovellus on tarkoitettu Suomen vesille. */
export function isRoughlyInFinland(lat: number, lon: number): boolean {
  return lat >= 59 && lat <= 70.2 && lon >= 19 && lon <= 31.7;
}
