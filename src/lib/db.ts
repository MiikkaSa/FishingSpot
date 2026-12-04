import Dexie, { type EntityTable } from 'dexie';

/** Oma paikkamerkintä. Tallentuu vain tälle laitteelle. */
export interface Placemark {
  id: string;
  name: string;
  note: string;
  lat: number;
  lon: number;
  /** YYYY-MM-DD */
  visitedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Setting {
  key: string;
  value: unknown;
}

export interface SavedLocation {
  lat: number;
  lon: number;
  /** "gps" tai "kartta" */
  source: 'gps' | 'map';
  name: string;
}

export const db = new Dexie('fishingspot') as Dexie & {
  placemarks: EntityTable<Placemark, 'id'>;
  settings: EntityTable<Setting, 'key'>;
};

db.version(1).stores({
  placemarks: 'id, name, updatedAt',
  settings: 'key',
});

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const row = await db.settings.get(key);
  return row?.value as T | undefined;
}

export async function setSetting<T>(key: string, value: T): Promise<void> {
  await db.settings.put({ key, value });
}
