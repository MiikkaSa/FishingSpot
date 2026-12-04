import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import { db, setSetting, type SavedLocation } from '../lib/db';

const KEY = 'location';

/**
 * Viimeksi käytetty sijainti (TV-03) sekä GPS-haku (TV-01).
 * `location` on `undefined`, kun IndexedDB:tä vielä luetaan, ja `null`, kun sijaintia ei ole.
 */
export function useSavedLocation() {
  const location = useLiveQuery(async () => {
    const row = await db.settings.get(KEY);
    return (row?.value as SavedLocation | undefined) ?? null;
  });
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const saveLocation = useCallback((loc: SavedLocation) => setSetting(KEY, loc), []);

  const requestGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsError('Laite ei tue sijaintia. Valitse sijainti kartalta.');
      return;
    }
    setLocating(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        void saveLocation({ lat: pos.coords.latitude, lon: pos.coords.longitude, source: 'gps', name: 'Oma sijainti' });
      },
      (err) => {
        setLocating(false);
        setGpsError(
          err.code === err.PERMISSION_DENIED
            ? 'Sijaintilupa evättiin. Salli sijainti asetuksista tai valitse sijainti kartalta.'
            : 'Sijaintia ei saatu. Yritä uudelleen tai valitse sijainti kartalta.',
        );
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60 * 1000 },
    );
  }, [saveLocation]);

  return { location, saveLocation, requestGps, gpsError, locating };
}
