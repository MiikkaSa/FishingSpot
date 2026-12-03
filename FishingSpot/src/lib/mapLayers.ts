/** Pohjakartta: OpenFreeMapin tumma tyyli (ei API-avainta). */
export const BASEMAP_STYLE = 'https://tiles.openfreemap.org/styles/dark';

export const BASEMAP_ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

export const DEPTH_DISCLAIMER = 'Ei navigointikäyttöön.';

export interface WmsLayerConfig {
  id: string;
  label: string;
  /** WMS-palvelun GetMap-osoite ilman kyselyparametreja */
  url: string;
  layer: string;
  attribution: string;
  defaultOn: boolean;
  /** Pois käytöstä, kunnes käyttöehdot on tarkistettu */
  disabledReason?: string;
}

/**
 * Syken järvien ja jokien syvyysaineisto (INSPIRE Korkeus, CC BY 4.0).
 * Tasot tarkistettu GetCapabilities-vastauksesta 3.12.2026: EPSG:3857 tuettu.
 */
const SYKE_WMS = 'https://paikkatiedot.ymparisto.fi/geoserver/inspire_el/ows';

export const DEPTH_LAYERS: WmsLayerConfig[] = [
  { id: 'syke-alueet', label: 'Syvyysalueet (järvet)', url: SYKE_WMS, layer: 'EL.Syvyysalue', attribution: 'Syvyydet: Syke', defaultOn: false },
  { id: 'syke-kayrat', label: 'Syvyyskäyrät (järvet)', url: SYKE_WMS, layer: 'EL.ContourLine', attribution: 'Syvyydet: Syke', defaultOn: true },
  { id: 'syke-pisteet', label: 'Syvyyspisteet (järvet)', url: SYKE_WMS, layer: 'EL.SpotElevation', attribution: 'Syvyydet: Syke', defaultOn: false },
  {
    id: 'traficom',
    label: 'Merialueiden syvyydet',
    url: 'https://julkinen.traficom.fi/inspirepalvelu/rajoitettu/wms',
    layer: 'Syvyyskayra_v',
    attribution: 'Lähde: Traficom. Ei navigointikäyttöön. Ei täytä virallisen merikartan vaatimuksia.',
    defaultOn: false,
    disabledReason: 'Traficomin syvyystasot ovat rajoitetussa WMS:ssä, jolla on suppeampi lisenssi. Tarkista ehdot ennen käyttöönottoa.',
  },
];

/** MapLibren raster-lähteen tiili-URL WMS-palvelulle (WMS 1.3.0, EPSG:3857). */
export function wmsTileUrl(cfg: WmsLayerConfig): string {
  const params = new URLSearchParams({
    service: 'WMS',
    version: '1.3.0',
    request: 'GetMap',
    layers: cfg.layer,
    styles: '',
    format: 'image/png',
    transparent: 'true',
    crs: 'EPSG:3857',
    width: '256',
    height: '256',
  });
  // {bbox-epsg-3857} ei saa URL-koodautua, joten se lisätään lopuksi.
  return `${cfg.url}?${params.toString()}&bbox={bbox-epsg-3857}`;
}
