import { useEffect, useState } from 'react';
import { getSetting, setSetting } from '../lib/db';
import { isIos, isStandalone } from '../hooks/useStandalone';

/**
 * Asetukset sekä vaiheen 0 tarkistukset: toimiiko kotivalikkotila,
 * säilyykö IndexedDB-data ja onko tallennus pysyvä.
 */
export function SettingsPage() {
  const [firstOpened, setFirstOpened] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [geoState, setGeoState] = useState<string>('ei testattu');

  useEffect(() => {
    void (async () => {
      let first = await getSetting<string>('firstOpenedAt');
      if (!first) {
        first = new Date().toISOString();
        await setSetting('firstOpenedAt', first);
      }
      setFirstOpened(first);
      if (navigator.storage?.persisted) setPersisted(await navigator.storage.persisted());
    })();
  }, []);

  function testGeo() {
    setGeoState('haetaan…');
    navigator.geolocation.getCurrentPosition(
      (p) => setGeoState(`toimii (tarkkuus ${Math.round(p.coords.accuracy)} m)`),
      (e) => setGeoState(`virhe ${e.code}: ${e.message}`),
      { timeout: 15000 },
    );
  }

  const daysSince = firstOpened ? Math.floor((Date.now() - new Date(firstOpened).getTime()) / 86_400_000) : null;

  return (
    <div className="page">
      <header className="page-header">
        <h1 className="page-title">Asetukset</h1>
      </header>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 15 }}>Paikkamerkinnät</h2>
        <p className="muted small" style={{ margin: 0 }}>
          Merkinnät ovat vain tällä laitteella. Vienti ja tuonti tulevat vaiheessa 1.
        </p>
        <button type="button" className="btn btn--primary" disabled>
          Vie merkinnät (JSON)
        </button>
        <button type="button" className="btn" disabled>
          Tuo merkinnät tiedostosta
        </button>
      </section>

      <section className="card">
        <h2 style={{ margin: '0 0 8px', fontSize: 15 }}>Lisää kotivalikkoon</h2>
        <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.6 }}>
          <li>Avaa sovellus Safarissa</li>
          <li>Napauta Jaa-painiketta</li>
          <li>Valitse Lisää Koti-valikkoon</li>
        </ol>
      </section>

      <section className="card">
        <h2 style={{ margin: '0 0 8px', fontSize: 15 }}>Vaiheen 0 tarkistukset</h2>
        <table className="table">
          <tbody>
            <tr><td>iOS-laite</td><td>{isIos() ? 'kyllä' : 'ei'}</td></tr>
            <tr><td>Avattu kotivalikosta</td><td>{isStandalone() ? 'kyllä' : 'ei'}</td></tr>
            <tr><td>Pysyvä tallennus</td><td>{persisted === null ? 'ei tietoa' : persisted ? 'kyllä' : 'ei'}</td></tr>
            <tr><td>Data säilynyt</td><td>{daysSince === null ? '…' : `${daysSince} pv`}</td></tr>
            <tr><td>Sijainti</td><td>{geoState}</td></tr>
          </tbody>
        </table>
        <button type="button" className="btn" style={{ marginTop: 10 }} onClick={testGeo}>
          Testaa sijainti
        </button>
      </section>

      <section className="card">
        <h2 style={{ margin: '0 0 8px', fontSize: 15 }}>Lähteet ja lisenssit</h2>
        <ul className="small" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
          <li>Sää: MET Norway</li>
          <li>Järvien syvyydet: Syke (CC BY 4.0)</li>
          <li>Pohjakartta: OpenFreeMap, © OpenMapTiles, data © OpenStreetMap</li>
          <li>Syvyystiedot eivät sovellu navigointiin.</li>
        </ul>
      </section>

      <p className="muted small" style={{ textAlign: 'center' }}>FishingSpot · versio {__APP_VERSION__}</p>
    </div>
  );
}
