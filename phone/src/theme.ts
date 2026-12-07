// V4.1 design tokens: the V4 low-saturation palette of the Unity app (LumiTheme.uss, Dec 2026).
// Keys keep their V2 names so screens did not have to change; the VALUES are V4:
//   yellow = primary action (V4 brand green button), blue = chat blue, green = pale green, purple = companion purple.
// The V5 game palette is kept in app/_v5-src/theme.ts.
const DAY = {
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

/** Night values (Unity: 界面设置 > 白天和夜晚). Same keys; `white` stays white because it is the text colour on filled buttons. */
const NIGHT: typeof DAY = {
  ...DAY,
  skyTop: '#1C2030',
  skyMid: '#262A39',
  skyLow: '#36303F',
  ink: '#F1EEE8',
  inkSoft: '#BDB8C2',
  inkMute: '#8A8593',
  card: '#2E3343',
  cardLine: '#434859',
  cream: '#353A4B',
  peach: '#463C44',
  leaf: '#8CC4B1',
  leafDeep: '#B4DCCD',
  leafBtn: '#4F8A79',
  leafPale: '#2D413E',
  leafLine: '#44625A',
  yellow: '#4F8A79',
  yellowDeep: '#8CC4B1',
  blue: '#5F86A2',
  blueDeep: '#9DBBD0',
  bluePale: '#2C3A49',
  green: '#2D413E',
  greenDeep: '#44625A',
  coral: '#5A3F3A',
  coralDeep: '#EDA28B',
  mark: '#F0A58E',
  tagLumi: '#7A6230',
  tagKiri: '#7A4E42',
  tagDina: '#3F6152',
  tagVan: '#45586B',
};

export type Mode = 'day' | 'night';
let mode: Mode = 'day';
export const themeMode = () => mode;
export function setThemeMode(m: Mode) { mode = m; }
/** auto: night outside 6:00 to 18:00, the same rule as the Unity app. */
export function resolveMode(pref: 'auto' | 'day' | 'night', hour = new Date().getHours()): Mode {
  return pref === 'auto' ? (hour >= 6 && hour < 18 ? 'day' : 'night') : pref;
}

/** Reads the palette of the current mode at the moment of use, so screens keep writing `C.ink`. */
export const C = new Proxy(DAY, { get: (_, k: string) => (mode === 'night' ? NIGHT : DAY)[k as keyof typeof DAY] }) as typeof DAY;

function perMode<T extends object>(make: () => T): T {
  const cache: Partial<Record<Mode, T>> = {};
  return new Proxy({} as T, { get: (_, k) => ((cache[mode] ??= make()) as any)[k] });
}
/** Style sheets that follow the mode: `const s = themed(() => StyleSheet.create({...}))`. */
export const themed = perMode;

export type Tone = 'yellow' | 'blue' | 'green' | 'purple' | 'coral' | 'white';

/** bg = face, edge = thin outline / flat tiles, deep = the darker side a raised button stands on. */
export const TONE: Record<Tone, { bg: string; edge: string; deep: string; text: string }> = perMode(() => {
  const n = mode === 'night';
  return {
    yellow: { bg: C.leafBtn, edge: C.leaf, deep: n ? '#335F53' : '#3B6A5E', text: C.white },
    blue: { bg: C.blue, edge: C.blueDeep, deep: n ? '#415F74' : '#4B6C83', text: C.white },
    green: { bg: C.leafPale, edge: C.leafLine, deep: n ? '#3A554E' : '#A9C4B7', text: C.leafDeep },
    purple: { bg: C.purple, edge: C.purpleDeep, deep: '#37213A', text: C.white },
    coral: { bg: C.peach, edge: n ? '#5A4D52' : '#EBD3B3', deep: n ? '#34292F' : '#DDBE94', text: C.ink },
    white: { bg: C.card, edge: C.cardLine, deep: n ? '#1F2330' : '#CFC8BC', text: C.ink },
  };
});

export const R = { card: 20, btn: 18, tag: 8, pill: 12 };

export const F = perMode(() => ({
  h1: { fontSize: 28, fontWeight: '800' as const, color: C.ink, letterSpacing: 0.4 },
  h2: { fontSize: 19, fontWeight: '800' as const, color: C.ink },
  h3: { fontSize: 16, fontWeight: '700' as const, color: C.ink },
  body: { fontSize: 15, fontWeight: '500' as const, color: C.ink, lineHeight: 23, letterSpacing: 0.3 },
  small: { fontSize: 12.5, fontWeight: '500' as const, color: C.inkSoft },
}));
