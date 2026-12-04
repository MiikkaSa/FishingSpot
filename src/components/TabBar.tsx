import { NavLink } from 'react-router-dom';
import { CloudIcon, MapIcon, SettingsIcon } from './Icons';

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Päävalikko">
      <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : undefined)}>
        <CloudIcon />
        Sää
      </NavLink>
      <NavLink to="/kartta" className={({ isActive }) => (isActive ? 'active' : undefined)}>
        <MapIcon />
        Kartta
      </NavLink>
      <NavLink to="/asetukset" className={({ isActive }) => (isActive ? 'active' : undefined)}>
        <SettingsIcon />
        Asetukset
      </NavLink>
    </nav>
  );
}
