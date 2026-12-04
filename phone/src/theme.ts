// V4.1 design tokens: the V4 low-saturation palette of the Unity app (LumiTheme.uss, Dec 2026).
// Keys keep their V2 names so screens did not have to change; the VALUES are V4:
//   yellow = primary action (V4 brand green button), blue = chat blue, green = pale green, purple = companion purple.
// The V5 game palette is kept in app/_v5-src/theme.ts.
export const C = {
  skyTop: '#D3E1E6',
  skyMid: '#EEF1EC',
  skyLow: '#F8ECDC',
  ink: '#29252C',
  inkSoft: '#68616B',
  inkMute: '#9A939D',
  card: '#FFFFFF',
  cardLine: '#E5E1DA',
  cream: '#FAF8F3',
  peach: '#FFF1DE',
  leaf: '#437568',
  leafDeep: '#345C52',
  leafBtn: '#5E9A88',
  leafPale: '#E7EFEB',
  leafLine: '#C3D6CC',
  yellow: '#5E9A88',
  yellowDeep: '#437568',
  yellowLine: '#F2C66D',
  tag: '#F2C66D',
  blue: '#6F92AC',
  blueDeep: '#55788F',
  bluePale: '#E4ECF2',
  green: '#E7EFEB',
  greenDeep: '#C3D6CC',
  purple: '#563653',
  purpleDeep: '#3F273D',
  coral: '#F3C9B8',
  coralDeep: '#C46A50',
  mark: '#B5553B', // key words inside guidance text (Rich in pics.tsx)
  tagLumi: '#F2C66D',
  tagKiri: '#F3C9B8',
  tagDina: '#CFE3D7',
  tagVan: '#D3DEE8',
  night: '#262A39',
  white: '#FFFFFF',
};

export type Tone = 'yellow' | 'blue' | 'green' | 'purple' | 'coral' | 'white';

/** bg = face, edge = thin outline / flat tiles, deep = the darker side a raised button stands on. */
export const TONE: Record<Tone, { bg: string; edge: string; deep: string; text: string }> = {
  yellow: { bg: C.leafBtn, edge: C.leaf, deep: '#3B6A5E', text: C.white },
  blue: { bg: C.blue, edge: C.blueDeep, deep: '#4B6C83', text: C.white },
  green: { bg: C.leafPale, edge: C.leafLine, deep: '#A9C4B7', text: C.leafDeep },
  purple: { bg: C.purple, edge: C.purpleDeep, deep: '#37213A', text: C.white },
  coral: { bg: C.peach, edge: '#EBD3B3', deep: '#DDBE94', text: C.ink },
  white: { bg: C.white, edge: C.cardLine, deep: '#CFC8BC', text: C.ink },
};

export const R = { card: 20, btn: 18, tag: 8, pill: 12 };

export const F = {
  h1: { fontSize: 28, fontWeight: '800' as const, color: C.ink, letterSpacing: 0.4 },
  h2: { fontSize: 19, fontWeight: '800' as const, color: C.ink },
  h3: { fontSize: 16, fontWeight: '700' as const, color: C.ink },
  body: { fontSize: 15, fontWeight: '500' as const, color: C.ink, lineHeight: 23, letterSpacing: 0.3 },
  small: { fontSize: 12.5, fontWeight: '500' as const, color: C.inkSoft },
};
