import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { useFocusEffect, usePathname } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent, ScrollView, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { DESK } from './DeskStage';
import { COMPANIONS } from './lore';
import { Pic, Rich, type PicKind } from './pics';
import { useApp, useTr } from './store';
import { C, F, TONE, themed } from './theme';
import { Raised } from './ui';

/**
 * Guidance (test: H6 / H10 severity 3: 7 of 8 did not find home or explore, nobody understood Spark, "if you do not
 * tell me I really do not know"). Two parts:
 *  - a first-run TOUR on the companion page: the companion points at each thing in turn (a spotlight over the real
 *    element), says what it is for in one or two sentences; skip any time, go back a step, replay any time;
 *  - one-time HINTS at the top of other pages, in the companion's voice, the first time each page is opened;
 *  - every page has its own tour too (guide.tsx), started from the help button in the corner or the guide page.
 *    A step may point at an element, show a small picture (pics.tsx), or both.
 */
type Rect = { x: number; y: number; w: number; h: number };
type Measure = () => Promise<Rect | null>;
export type Step = { target?: string; zh: string; en: string; pic?: PicKind };

/** The ScrollView of the page on show: lets the tour bring a target into view before pointing at it. */
type Scroller = { to: (y: number) => void; y: () => number };
type Ctx = { register: (id: string, m: Measure) => void; start: (steps: Step[], key?: string) => void; active: boolean; setScroller: (s: Scroller | null, only?: Scroller) => void };
const TourCtx = createContext<Ctx>({ register: () => {}, start: () => {}, active: false, setScroller: () => {} });

/** Mark an element the tour can point at. Spread the result on a View: <View {...useTarget('stage')}>. */
export function useTarget(id: string) {
  const { register } = useContext(TourCtx);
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

/** Spread on a page's ScrollView so tours can scroll it: <ScrollView {...useTourScroll()}>. */
export function useTourScroll() {
  const { setScroller } = useContext(TourCtx);
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const y = useRef(0);
  useFocusEffect(useCallback(() => {
    const me: Scroller = { to: (v) => ref.current?.scrollTo({ y: Math.max(0, v), animated: true }), y: () => y.current };
    setScroller(me);
    return () => setScroller(null, me);
  }, [setScroller]));
  return { ref, scrollEventThrottle: 32, onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => { y.current = e.nativeEvent.contentOffset.y; } };
}

/** A plain wrapper the tour can point at: <Mark id="start.opts">…</Mark>. */
export function Mark({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View {...useTarget(id)} style={style}>{children}</View>;
}

export function TourProvider({ children }: { children: ReactNode }) {
  const targets = useRef(new Map<string, Measure>());
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const register = useCallback((id: string, m: Measure) => { targets.current.set(id, m); }, []);
  const scroller = useRef<Scroller | null>(null);
  const setScroller = useCallback((sc: Scroller | null, only?: Scroller) => { if (!only || scroller.current === only) scroller.current = sc; }, []);
  const { height: H } = useWindowDimensions();
  const key = useRef<string | undefined>(undefined);
  // A tour belongs to the page it was started on: if something else opens on top (a notification, a link), it steps aside.
  const path = usePathname();
  const pathNow = useRef(path);
  useEffect(() => { pathNow.current = path; }, [path]);
  const [where, setWhere] = useState('');
  const start = useCallback((s: Step[], k?: string) => { if (!s.length) return; key.current = k; setI(0); setRect(null); setWhere(pathNow.current); setSteps(s); }, []);

  useEffect(() => {
    if (!steps) return;
    const st = steps[i];
    const m = st?.target ? targets.current.get(st.target) : undefined;
    let live = true;
    (m ? m() : Promise.resolve(null)).then((r) => {
      if (!live) return;
      const sc = scroller.current;
      // Off screen (or under the tab bar): scroll the page so the target sits in the upper part, then measure again.
      const fixed = /^(tab-|help$)/.test(st?.target ?? ''); // the tab bar and the help button do not scroll
      if (r && m && sc && !fixed && (r.y < 90 || r.y + Math.min(r.h, 200) > H - 150)) {
        sc.to(sc.y() + r.y - H * 0.2);
        setTimeout(() => m().then((r2) => live && setRect(r2)), 420);
      } else setRect(r);
    });
    return () => { live = false; };
  }, [steps, i, H]);

  const end = () => {
    setSteps(null); setRect(null);
    const st = useApp.getState();
    // The first-run tour (no key) is done for good; a page tour marks that page's guide as seen.
    st.set({ tips: { ...st.tips, [`g:${key.current ?? 'home'}`]: true }, ...(key.current ? {} : { tourDone: true }) });
  };
  const back = () => { Haptics.selectionAsync().catch(() => {}); setI((x) => Math.max(0, x - 1)); };
  const next = () => {
    Haptics.selectionAsync().catch(() => {});
    if (!steps || i >= steps.length - 1) end(); else setI(i + 1);
  };

  return (
    <TourCtx.Provider value={{ register, start, active: !!steps && where === path, setScroller }}>
      {children}
      {steps && where === path && <Overlay step={steps[i]} n={i} of={steps.length} rect={rect} onNext={next} onBack={back} onSkip={end} />}
    </TourCtx.Provider>
  );
}

/** The companion leaning over the top edge of the bubble (desk "point" art, same scale rules as DeskStage). */
const PEEK = { u: 0.2, w: 480, h: 510, line: 400 };

function Overlay({ step, n, of, rect, onNext, onBack, onSkip }: { step: Step; n: number; of: number; rect: Rect | null; onNext: () => void; onBack: () => void; onSkip: () => void }) {
  const tr = useTr();
  const { width: W, height: H } = useWindowDimensions();
  const active = useApp((s) => s.active);
  const c = COMPANIONS[active];
  const pad = 8;
  const [bh, setBh] = useState(230); // the bubble's own height, so it never runs off the bottom
  const top = rect ? Math.max(rect.y - pad, 0) : 0;
  const r = rect && rect.y < H - 40 && rect.y + rect.h > 40 ? { x: rect.x - pad, y: top, w: rect.w + pad * 2, h: Math.min(rect.y + rect.h + pad, H) - top } : null;
  const dim = 'rgba(28,32,48,0.72)';
  const peek = DESK[active]?.point;
  const lift = peek ? PEEK.line * PEEK.u - 6 : 0; // room above the bubble for the companion
  // Where the bubble goes: under the target when there is room, else above it, else (a target taller than the screen) over its lower part.
  const room = bh + lift + 24;
  const under = r ? H - (r.y + r.h) : 0;
  const bubbleTop = !r ? Math.min(H * 0.32, H - bh - 24)
    : under >= room ? r.y + r.h + 14 + lift
    : r.y >= room + 30 ? r.y - 14 - bh
    : H - bh - 24;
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
      <Animated.View key={`b${n}`} entering={FadeInDown.duration(280)} onLayout={(e) => setBh(e.nativeEvent.layout.height)}
        style={[s.bubble, { left: 18, width: W - 36 }, { top: bubbleTop }]}>
        {peek ? <Image source={peek} pointerEvents="none" style={{ position: 'absolute', right: 14, top: -PEEK.line * PEEK.u, width: PEEK.w * PEEK.u, height: PEEK.h * PEEK.u }} /> : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {peek ? null : <Image source={c.avatar} style={s.ava} />}
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[F.small, { color: C.leaf, fontWeight: '800' }]}>{tr(c.name[0], c.name[1])}</Text>
            <Rich style={F.body} text={tr(step.zh, step.en)} />
          </View>
        </View>
        {step.pic ? <View style={s.pic}><Pic kind={step.pic} /></View> : null}
        <View style={s.foot}>
          <View style={{ flexDirection: 'row', gap: 4, flexShrink: 1, flexWrap: 'wrap' }}>
            {Array.from({ length: of }, (_, k) => <View key={k} style={[s.dot, k === n && { backgroundColor: C.leafBtn, width: 14 }]} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            {n < of - 1 && <Pressable onPress={onSkip} hitSlop={10}><Text style={[F.small, { fontWeight: '700' }]}>{tr('跳过', 'Skip')}</Text></Pressable>}
            {n > 0 && <Pressable onPress={onBack} hitSlop={10}><Text style={[F.small, { fontWeight: '700', color: C.leaf }]}>{tr('上一步', 'Back')}</Text></Pressable>}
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

const s = themed(() => StyleSheet.create({
  dim: { position: 'absolute' },
  hole: { position: 'absolute', borderRadius: 18, borderWidth: 2.5, borderColor: '#FFE3A3' },
  bubble: {
    position: 'absolute', backgroundColor: C.card, borderRadius: 20, padding: 14, gap: 12,
    borderWidth: 1.5, borderColor: C.leafLine, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, elevation: 14,
  },
  ava: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.cream, borderWidth: 1.5, borderColor: C.cardLine },
  foot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.cardLine },
  pic: { padding: 10, borderRadius: 14, backgroundColor: C.cream, borderWidth: 1.5, borderColor: C.cardLine },
  next: { paddingHorizontal: 16, paddingVertical: 6 },
  nextText: { color: C.white, fontWeight: '800', fontSize: 14 },
  hint: { padding: 14, borderRadius: 18, backgroundColor: C.leafPale, borderWidth: 1.5, borderColor: C.leafLine },
  flow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  flowStep: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, backgroundColor: C.card },
  flowText: { fontWeight: '700', color: C.ink, fontSize: 12 },
}));
