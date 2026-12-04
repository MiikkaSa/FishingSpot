import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { TabBar } from './components/TabBar';
import { DayPage } from './pages/DayPage';
import { SettingsPage } from './pages/SettingsPage';
import { WeekPage } from './pages/WeekPage';

// Kartta (MapLibre) ladataan vasta, kun sitä tarvitaan.
const MapPage = lazy(() => import('./pages/MapPage').then((m) => ({ default: m.MapPage })));

export function App() {
  const { pathname } = useLocation();
  const fullBleed = pathname.startsWith('/kartta');

  return (
    <div className="app">
      <main className={`app__main${fullBleed ? ' app__main--full' : ''}`}>
        <Routes>
          <Route path="/" element={<WeekPage />} />
          <Route path="/paiva/:date" element={<DayPage />} />
          <Route path="/kartta" element={<Suspense fallback={null}><MapPage /></Suspense>} />
          <Route path="/asetukset" element={<SettingsPage />} />
          <Route path="*" element={<WeekPage />} />
        </Routes>
      </main>
      <TabBar />
    </div>
  );
}
