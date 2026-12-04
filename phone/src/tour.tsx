import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { COMPANIONS } from './lore';
import { useApp, useTr } from './store';
import { C, F, TONE } from './theme';
import { Raised } from './ui';

/**
 * Guidance (test: H6 / H10 severity 3: 7 of 8 did not find home or explore, nobody understood Spark, "if you do not
 * tell me I really do not know"). Two parts:
 *  - a first-run TOUR on the companion page: the companion points at each thing in turn (a spotlight over the real
 *    element), says what it is for in one or two sentences; skip any time, replay from the Me page;
 *  - one-time HINTS at the top of other pages, in the companion's voice, the first time each page is opened.
 */
type Rect = { x: number; y: number; w: number; h: number };
type Measure = () => Promise<Rect | null>;
export type Step = { target?: string; zh: string; en: string };

type Ctx = { register: (id: string, m: Measure) => void; start: (steps: Step[]) => void; active: boolean };
const TourCtx = createContext<Ctx>({ register: () => {}, start: () => {}, active: false });

/** Mark an element the tour can point at. Spread the result on a View: <View {...useTarget('stage')}>. */
export function useTarget(id: string) {
  const { register } = useContext(TourCtx);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- host element type differs across RN versions
  const ref = useRef<any>(null);
  useEffect(() => {
    register(id, () => new Promise((res) => {
      if (!ref.current) return res(null);
      ref.current.measureInWindow((x: number, y: number, w: number, h: number) => res(w > 0 ? { x, y, w, h } : null));
    }));
  }, [id, register]);
  return { ref, collapsable: false };
}

export function useTour() { return useContext(TourCtx); }

export function TourProvider({ children }: { children: ReactNode }) {
  const targets = useRef(new Map<string, Measure>());
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const register = useCallback((id: string, m: Measure) => { targets.current.set(id, m); }, []);
  const start = useCallback((s: Step[]) => { setI(0); setSteps(s); }, []);

  useEffect(() => {
    if (!steps) return;
    const st = steps[i];
    const m = st?.target ? targets.current.get(st.target) : undefined;
    let live = true;
    (m ? m() : Promise.resolve(null)).then((r) => live && setRect(r));
    return () => { live = false; };
  }, [steps, i]);

  const end = () => { setSteps(null); setRect(null); useApp.getState().set({ tourDone: true }); };
  const next = () => {
    Haptics.selectionAsync().catch(() => {});
    if (!steps || i >= steps.length - 1) end(); else setI(i + 1);
  };

  return (
    <TourCtx.Provider value={{ register, start, active: !!steps }}>
      {children}
      {steps && <Overlay step={steps[i]} n={i} of={steps.length} rect={rect} onNext={next} onSkip={end} />}
    </TourCtx.Provider>
  );
}

function Overlay({ step, n, of, rect, onNext, onSkip }: { step: Step; n: number; of: number; rect: Rect | null; onNext: () => void; onSkip: () => void }) {
  const tr = useTr();
  const { width: W, height: H } = useWindowDimensions();
  const active = useApp((s) => s.active);
  const c = COMPANIONS[active];
  const pad = 8;
  const r = rect && rect.y < H - 40 && rect.y + rect.h > 40 ? { x: rect.x - pad, y: rect.y - pad, w: rect.w + pad * 2, h: rect.h + pad * 2 } : null;
  const dim = 'rgba(28,32,48,0.72)';
  const below = !r || r.y + r.h / 2 < H / 2;
  const bubbleTop = r ? (below ? Math.min(r.y + r.h + 14, H - 230) : undefined) : H * 0.32;
  const bubbleBottom = r && !below ? Math.max(H - r.y + 14, 20) : undefined;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {r ? (
        <>
          <View style={[s.dim, { backgroundColor: dim, top: 0, left: 0, right: 0, height: Math.max(0, r.y) }]} />
          <View style={[s.dim, { backgroundColor: dim, top: r.y + r.h, left: 0, right: 0, bottom: 0 }]} />
          <View style={[s.dim, { backgroundColor: dim, top: r.y, left: 0, width: Math.max(0, r.x), height: r.h }]} />
          <View style={[s.dim, { backgroundColor: dim, top: r.y, left: r.x + r.w, right: 0, height: r.h }]} />
          <Animated.View key={`h${n}`} entering={FadeIn.duration(250)} style={[s.hole, { left: r.x, top: r.y, width: r.w, height: r.h }]} pointerEvents="none" />
        </>
      ) : <View style={[StyleSheet.absoluteFill, { backgroundColor: dim }]} />}
      <Animated.View key={`b${n}`} entering={FadeInDown.duration(280)}
        style={[s.bubble, { left: 18, width: W - 36 }, bubbleTop !== undefined ? { top: bubbleTop } : { bottom: bubbleBottom }]}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Image source={c.avatar} style={s.ava} />
          <Text style={[F.body, { flex: 1 }]}>{tr(step.zh, step.en)}</Text>
        </View>
        <View style={s.foot}>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {Array.from({ length: of }, (_, k) => <View key={k} style={[s.dot, k === n && { backgroundColor: C.leafBtn, width: 14 }]} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            {n < of - 1 && <Pressable onPress={onSkip} hitSlop={10}><Text style={[F.small, { fontWeight: '700' }]}>{tr('跳过', 'Skip')}</Text></Pressable>}
            <Raised onPress={onNext} bg={C.leafBtn} edge={TONE.yellow.deep} radius={13} depth={4} face={s.next}><Text style={s.nextText}>{n < of - 1 ? tr('下一步', 'Next') : tr('知道了', 'Got it')}</Text></Raised>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

/** One-time tip at the top of a page, in the companion's voice. */
export function Hint({ id, zh, en, children }: { id: string; zh: string; en: string; children?: ReactNode }) {
  const tr = useTr();
  const seen = useApp((s) => !!s.tips[id]);
  const active = useApp((s) => s.active);
  if (seen) return null;
  return (
    <Animated.View entering={FadeInDown.duration(300)} style={s.hint}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Image source={COMPANIONS[active].avatar} style={s.ava} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={F.body}>{tr(zh, en)}</Text>
          {children}
        </View>
      </View>
      <Raised onPress={() => { const st = useApp.getState(); st.set({ tips: { ...st.tips, [id]: true } }); }} bg={C.leafBtn} edge={TONE.yellow.deep} radius={13} depth={4} style={{ alignSelf: 'flex-end', marginTop: 8 }} face={s.next}>
        <Text style={s.nextText}>{tr('知道了', 'Got it')}</Text>
      </Raised>
    </Animated.View>
  );
}

/** "Move → Spark → trade at the campfire → build" as four chips (test: 4/4 did not get the direction). */
export function SparkFlow({ hi = 1 }: { hi?: number }) {
  const tr = useTr();
  const steps = [tr('运动', 'Move'), tr('得到 Spark', 'Get Spark'), tr('营火兑换材料', 'Trade at the fire'), tr('建设小岛', 'Build')];
  return (
    <View style={s.flow}>
      {steps.map((t, k) => (
        <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <View style={[s.flowStep, k === hi && { backgroundColor: C.tag }]}><Text style={s.flowText}>{t}</Text></View>
          {k < steps.length - 1 && <Text style={{ color: C.inkMute }}>›</Text>}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  dim: { position: 'absolute' },
  hole: { position: 'absolute', borderRadius: 18, borderWidth: 2.5, borderColor: '#FFE3A3' },
  bubble: {
    position: 'absolute', backgroundColor: C.white, borderRadius: 20, padding: 14, gap: 12,
    borderWidth: 1.5, borderColor: C.leafLine, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, elevation: 14,
  },
  ava: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.cream, borderWidth: 1.5, borderColor: C.cardLine },
  foot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.cardLine },
  next: { paddingHorizontal: 16, paddingVertical: 6 },
  nextText: { color: C.white, fontWeight: '800', fontSize: 14 },
  hint: { padding: 14, borderRadius: 18, backgroundColor: C.leafPale, borderWidth: 1.5, borderColor: C.leafLine },
  flow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  flowStep: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, backgroundColor: C.white },
  flowText: { fontWeight: '700', color: C.ink, fontSize: 12 },
});
