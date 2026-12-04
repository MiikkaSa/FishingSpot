import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import Map, { AttributionControl, GeolocateControl, Layer, Marker, NavigationControl, Source, type MapLayerMouseEvent } from 'react-map-gl/maplibre';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSavedLocation } from '../hooks/useSavedLocation';
import { db } from '../lib/db';
import { BASEMAP_ATTRIBUTION, BASEMAP_STYLE, DEPTH_DISCLAIMER, DEPTH_LAYERS, wmsTileUrl } from '../lib/mapLayers';

// MapLibre 6 hakee web workerinsa omana tiedostonaan. Bundlauksen jälkeen
// sen osoite pitää kertoa erikseen, muuten kartta ei piirry.
setWorkerUrl(maplibreWorkerUrl);

const FINLAND_VIEW = { latitude: 62.5, longitude: 26, zoom: 5 };

export function MapPage() {
  const [params] = useSearchParams();
  const selectMode = params.get('valitse') === '1';
  const navigate = useNavigate();
  const { location, saveLocation } = useSavedLocation();
  const placemarks = useLiveQuery(() => db.placemarks.toArray(), []) ?? [];

  const [enabled, setEnabled] = useState<Record<string, boolean>>(
    Object.fromEntries(DEPTH_LAYERS.map((l) => [l.id, l.defaultOn && !l.disabledReason])),
  );

  const activeLayers = DEPTH_LAYERS.filter((l) => enabled[l.id]);
  const attribution = [BASEMAP_ATTRIBUTION, ...new Set(activeLayers.map((l) => l.attribution)), DEPTH_DISCLAIMER].join(' · ');

  async function handleClick(e: MapLayerMouseEvent) {
    if (!selectMode) return;
    await saveLocation({ lat: e.lngLat.lat, lon: e.lngLat.lng, source: 'map', name: 'Valittu paikka' });
    navigate('/');
  }

  // Odotetaan, kunnes tallennettu sijainti on luettu, jotta kartta avautuu oikeaan kohtaan.
  if (location === undefined) return null;

  return (
    <div className="map-wrap">
      <Map
        initialViewState={location ? { latitude: location.lat, longitude: location.lon, zoom: 11 } : FINLAND_VIEW}
        mapStyle={BASEMAP_STYLE}
        style={{ width: '100%', height: '100%' }}
        attributionControl={false}
        onClick={handleClick}
        cursor={selectMode ? 'crosshair' : undefined}
      >
        {activeLayers.map((l) => (
          <Source key={l.id} id={l.id} type="raster" tiles={[wmsTileUrl(l)]} tileSize={256}>
            <Layer id={`${l.id}-layer`} type="raster" paint={{ 'raster-opacity': 0.9 }} />
          </Source>
        ))}
        {placemarks.map((p) => (
          <Marker key={p.id} latitude={p.lat} longitude={p.lon} anchor="bottom" />
        ))}
        <NavigationControl position="bottom-right" showCompass={false} />
        <GeolocateControl position="bottom-right" />
        <AttributionControl position="bottom-left" compact customAttribution={attribution} />
      </Map>

      {selectMode && (
        <div className="card map-hint" role="status">
          Napauta karttaa valitaksesi sijainnin.
        </div>
      )}

      <div className="card map-panel">
        <div className="muted small" style={{ fontWeight: 600, paddingBottom: 4 }}>
          Tasot
        </div>
        {DEPTH_LAYERS.map((l) => (
          <label key={l.id} className="check" title={l.disabledReason}>
            <input
              type="checkbox"
              checked={enabled[l.id]}
              disabled={Boolean(l.disabledReason)}
              onChange={(e) => setEnabled((s) => ({ ...s, [l.id]: e.target.checked }))}
            />
            <span>
              {l.label}
              {l.disabledReason && <span className="muted small"> (tarkistettava)</span>}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
