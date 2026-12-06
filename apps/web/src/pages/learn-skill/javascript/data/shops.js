// Byte Street: ten shops, five repairs each (the fifth is the Grand Reopening).
import { SHOPS_A } from './shops1.js';
import { SHOPS_B } from './shops2.js';

const BASE_XP = [0, 60, 80, 100, 120, 140, 170, 200, 240, 280, 330];

export const SHOPS = [...SHOPS_A, ...SHOPS_B].map((s) => ({
  ...s,
  levels: s.levels.map((l, index) => ({ ...l, shop: s.id, shopN: s.n, index })),
}));

export const ALL_LEVELS = SHOPS.flatMap((s) => s.levels);
export const LEVEL_BY_ID = Object.fromEntries(ALL_LEVELS.map((l) => [l.id, l]));
export const SHOP_BY_ID = Object.fromEntries(SHOPS.map((s) => [s.id, s]));

export const levelXp = (l) => (BASE_XP[l.shopN] || 100) * (l.big ? 3 : 1);

// What a run of this level needs from its shop.
export function pageFor(level) {
  const shop = SHOP_BY_ID[level.shop];
  return { html: level.html, css: shop.css + (level.css || ''), setup: level.setup || '', api: level.api || null, chalk: level.chalk || null };
}

// The blank page the Playground and Field Guide examples run in.
export const PLAYGROUND_PAGE = {
  html: '<main id="app"><h1>Playground</h1><p>Anything goes. Your code runs in this page.</p></main>',
  css: 'body{font-family:system-ui,sans-serif;background:#0f1020;color:#e8e9ff;padding:22px}h1{margin:0 0 6px;color:#7df9ff}p{color:#a9abd6}',
  setup: '',
  api: {
    '/api/hello': { body: { message: 'Hello from the fake Byte Street API' } },
    '/api/shops': { body: [{ id: 1, name: 'Bean There' }, { id: 2, name: 'Pixel Bakery' }, { id: 3, name: 'Volt Arcade' }] },
  },
  chalk: null,
};
