type IconName = 'cup' | 'plate' | 'game' | 'coin' | 'heart' | 'bolt' | 'clock' | 'people' | 'trophy' | 'down' | 'up' | 'settings' | 'star';
const paths: Record<IconName, string> = {
  cup: '<path d="M4 7h11v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7Zm11 2h2a3 3 0 0 1 0 6h-2M3 20h14M8 3v2m4-2v2"/>',
  plate: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="3"/><path d="M2 5v14M22 5v14"/>',
  game: '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M7 12h4m-2-2v4m7-3h.01m2 3h.01"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 6v12m3-9c-1-2-6-2-6 1s6 1 6 4-5 3-6 1"/>',
  heart: '<path d="M12 20 4 12C-1 7 6 2 12 8c6-6 13-1 8 4l-8 8Z"/>',
  bolt: '<path d="M13 2 5 13h6l-1 9 9-12h-6l1-8Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 19c0-4 2-6 6-6s6 2 6 6m2-13a3 3 0 0 1 0 6m1 2c2 1 3 3 3 5"/>',
  trophy: '<path d="M7 4h10v5c0 4-2 6-5 6s-5-2-5-6V4Zm0 2H4v2c0 3 2 4 4 4m9-6h3v2c0 3-2 4-4 4m-4 3v4m-4 1h8"/>',
  down: '<path d="M12 5v14m-5-5 5 5 5-5"/>',
  up: '<path d="M12 19V5m-5 5 5-5 5 5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/><circle cx="12" cy="12" r="8"/>',
  star: '<path d="m12 2 3.1 6.3 7 1-5.1 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5.1-5 7-1L12 2Z"/>',
};
export function icon(name: IconName) { return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`; }
