const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true } as const;

export const CloudIcon = () => (
  <svg {...base}><path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z" /></svg>
);

export const MapIcon = () => (
  <svg {...base}><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" /><path d="M9 4v14M15 6v14" /></svg>
);

export const SettingsIcon = () => (
  <svg {...base}><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
);

export const ChevronLeftIcon = () => (
  <svg {...base} width={20} height={20} strokeWidth={2}><path d="m15 18-6-6 6-6" /></svg>
);

export const ChevronDownIcon = () => (
  <svg {...base} width={14} height={14} strokeWidth={2}><path d="m6 9 6 6 6-6" /></svg>
);
