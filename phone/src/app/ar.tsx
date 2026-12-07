import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { DeviceMotion } from 'expo-sensors';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addBond, say, TRACE_ART } from '../bond';
import { COMPANIONS, STORY } from '../lore';
import { breakSeal, collect, finishSense, GLYPH_ART, GLYPHS, type Glyph } from '../mind/sense';
import { useApp, useTr, type ArItem } from '../store';
import { C, F, themed } from '../theme';

/**
 * AR find (V4 "look around" + tester ideas: the companion appears in the camera view with you and the items, and a
 * very small puzzle). The camera is the background; items sit at fixed directions around the user. Turning the phone
 * (gyroscope) or dragging the view looks around. The companion stands in the scene, walks towards what you are
 * looking for, says where it is, and reacts when you pick something up. A sealed story trace opens with a riddle:
 * tap three glyphs around you in the order the companion describes.
 */
const HALF_FOV = 32; // degrees from the centre to the screen edge
const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

const ICON: Record<ArItem['kind'], string> = { wood: '🪵', stone: '🪨', spark: '✨', seal: '🔒' };

type Thing = { id: string; yaw: number; y: number; label: string; glyph?: Glyph; seal?: boolean; size: number };

function ThingView({ t, yaw, onTap, lit }: { t: Thing; yaw: SharedValue<number>; onTap: () => void; lit?: boolean }) {
  const { width: W, height: H } = useWindowDimensions();
  const bob = useSharedValue(0);
  useEffect(() => { bob.set(withRepeat(withTiming(1, { duration: 1400 + (t.id.charCodeAt(0) % 5) * 150 }), -1, true)); }, [bob, t.id]);
  const st = useAnimatedStyle(() => {
    const d = ((((t.yaw - yaw.value + 180) % 360) + 360) % 360) - 180;
    const x = W / 2 + (d / HALF_FOV) * (W / 2) - t.size / 2;
    return {
      opacity: Math.abs(d) < HALF_FOV + 12 ? 1 : 0,
      transform: [{ translateX: x }, { translateY: H * 0.4 + t.y * H - t.size / 2 - 10 * bob.value }],
    };
  });
  return (
    <Animated.View style={[s.thing, { width: t.size, height: t.size }, st]}>
      <Pressable onPress={onTap} hitSlop={16} style={[s.orb, { width: t.size, height: t.size, borderRadius: t.size / 2 }, (t.seal || t.glyph) && s.seal, lit && s.lit]}>
        <Text style={{ fontSize: t.size * 0.48, color: t.glyph ? (lit ? '#2B2F5A' : '#FFE3A3') : undefined }}>{t.label}</Text>
      </Pressable>
    </Animated.View>
  );
}

export default function ArScreen() {
  const tr = useTr();
  const { width: W } = useWindowDimensions();
  const [perm, ask] = useCameraPermissions();
  const sense = useApp((st) => st.sense);
  const active = useApp((st) => st.active);
  const lang = useApp((st) => st.lang);
  const evolved = useApp((st) => st.evolved);
  const guardian = useApp((st) => st.guardian);
  const zh = lang === 'zh';
  const L = zh ? 0 : 1;
  const c = COMPANIONS[active];
  const art = active === 'lumi' && !evolved ? TRACE_ART[guardian] : c.art;

  const yaw = useSharedValue(0);
  const yawRef = useRef(0);
  const drag = useRef({ x: 0, yaw: 0 });
  const pokeN = useRef(0);
  // What the companion is helping with right now, and where it is relative to the view.
  const [aim, setAim] = useState<{ id: string; b: 'ahead' | 'left' | 'right' | 'behind' }>({ id: '', b: 'ahead' });
  const [line, setLine] = useState(() => tr('我在这儿陪你。慢慢转一圈，看看周围。', 'I am right here. Turn around slowly and look.'));
  const [got, setGot] = useState<string[]>([]);
  const [puzzle, setPuzzle] = useState<null | { next: number; wrong: boolean }>(null);
  const [freed, setFreed] = useState<ReturnType<typeof breakSeal>>();
  const compX = useSharedValue(W / 2);
  const hop = useSharedValue(0);

  useEffect(() => { useApp.getState().set({ sense: useApp.getState().sense ? { ...useApp.getState().sense!, opened: true } : undefined }); }, []);
  useEffect(() => { if (perm && !perm.granted && perm.canAskAgain) ask(); }, [perm, ask]);

  const things: Thing[] = useMemo(() => {
    const items = sense?.items ?? [];
    const sealItem = items.find((x) => x.kind === 'seal');
    const out: Thing[] = items.filter((x) => !x.got && (x.kind !== 'seal' || !puzzle)).map((x) => ({ id: x.id, yaw: x.yaw, y: x.y, label: ICON[x.kind], seal: x.kind === 'seal', size: x.kind === 'seal' ? 96 : 76 }));
    if (puzzle && sealItem) {
      const at: Record<Glyph, number> = { star: sealItem.yaw - 95, sun: sealItem.yaw + 100, moon: sealItem.yaw + 185 };
      GLYPHS.forEach((g, i) => out.push({ id: g, yaw: at[g], y: -0.08 + i * 0.07, label: GLYPH_ART[g], glyph: g, size: 72 }));
    }
    return out;
  }, [sense, puzzle]);

  /** Turn the view to `v` degrees. Also moves the companion towards the next glyph (in a puzzle) or the nearest item. */
  const look = (v: number) => {
    const y = wrap(v);
    yawRef.current = y;
    yaw.set(y);
    const t = puzzle
      ? things.find((x) => x.glyph === GLYPHS[puzzle.next])
      : [...things].sort((p, q) => Math.abs(wrap(p.yaw - y)) - Math.abs(wrap(q.yaw - y)))[0];
    if (!t) { if (aim.id) setAim({ id: '', b: 'ahead' }); return; }
    const d = wrap(t.yaw - y);
    const b = Math.abs(d) < HALF_FOV - 4 ? 'ahead' : Math.abs(d) > 135 ? 'behind' : d > 0 ? 'right' : 'left';
    const x = b === 'ahead' ? W / 2 + (d / HALF_FOV) * (W / 2) - 70 : b === 'left' ? 70 : W - 70;
    compX.set(withSpring(Math.max(60, Math.min(W - 60, x)), { damping: 16 }));
    if (t.id !== aim.id || b !== aim.b) setAim({ id: t.id, b });
  };

  // The gyroscope listener is created once; it always calls the latest `look`.
  const lookRef = useRef(look);
  useEffect(() => { lookRef.current = look; });
  // Re-aim when the things in the scene change (something picked up, puzzle started or advanced).
  useEffect(() => { lookRef.current(yawRef.current); }, [things]);

  // Gyroscope: rotation about the world's vertical axis (rotation rate projected on gravity), integrated.
  useEffect(() => {
    DeviceMotion.setUpdateInterval(33);
    let last = 0;
    const sub = DeviceMotion.addListener((e) => {
      const g = e.accelerationIncludingGravity, r = e.rotationRate;
      if (!g || !r) return;
      const n = Math.hypot(g.x, g.y, g.z) || 1;
      const t = Date.now();
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
      last = t;
      // Android: expo-sensors gives alpha, beta, gamma = rate about the device x, y, z axes (deg/s), and
      // accelerationIncludingGravity points DOWN at rest (iOS convention). Projecting the rate on it gives the turn
      // rate about the vertical, positive = turning right (checked with the emulator's gyroscope).
      const right = (r.alpha * g.x + r.beta * g.y + r.gamma * g.z) / n;
      if (Math.abs(right) > 1.5) lookRef.current(yawRef.current + right * dt);
    });
    return () => sub.remove();
  }, []);

  // Where to look, said by the companion under its line (derived, so it never overwrites what it just said).
  const target = things.find((t) => t.id === aim.id);
  const name = target?.glyph ? tr({ moon: '月亮', star: '星星', sun: '太阳' }[target.glyph], `The ${target.glyph}`) : target?.seal ? tr('封印', 'The seal') : '';
  const hint = !target ? ''
    : aim.b === 'ahead' ? tr(`${name || '它'}就在前面，点一下！`, `${name || 'It'} is right ahead. Tap it!`)
    : aim.b === 'behind' ? tr(`${name || '有东西'}在你身后，转过去看看`, `${name || 'Something'} is behind you. Turn around`)
    : aim.b === 'left' ? tr(`往左转一点，${name || '那边在发光'}${name ? '在那边' : ''}`, `Turn left a bit. ${name || 'Something glows'} over there`)
    : tr(`往右转一点，${name || '那边在发光'}${name ? '在那边' : ''}`, `Turn right a bit. ${name || 'Something glows'} over there`);

  const jump = () => hop.set(withSequence(withTiming(-36, { duration: 160 }), withSpring(0, { damping: 8 })));

  const tap = (t: Thing) => {
    if (t.seal) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      setPuzzle({ next: 0, wrong: false });
      setLine(tr('是封印！周围出现了三个符号。月亮先醒，星星第二，太阳最后。按这个顺序点亮它们。',
        'A seal! Three glyphs appeared around you. The moon wakes first, the star second, the sun last. Light them in that order.'));
      jump();
      return;
    }
    if (t.glyph && puzzle) {
      if (t.glyph === GLYPHS[puzzle.next]) {
        Haptics.selectionAsync().catch(() => {});
        jump();
        if (puzzle.next === 2) {
          const r = breakSeal(zh);
          setFreed(r);
          setPuzzle(null);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          setLine(tr('封印解开了！里面是一缕踪迹。', 'The seal is open! There is a trace inside.'));
          return;
        }
        setPuzzle({ next: puzzle.next + 1, wrong: false });
        setLine(puzzle.next === 0 ? tr('月亮醒了！下一个是星星。', 'The moon is awake! Now the star.') : tr('星星亮了！最后是太阳。', 'The star is lit! Last, the sun.'));
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        setPuzzle({ next: 0, wrong: true });
        setLine(tr('哎呀，顺序乱了，符号都暗下去了。再从月亮开始。', 'Oops, wrong order, they all went dark. Start again from the moon.'));
      }
      return;
    }
    const what = collect(t.id, zh);
    if (!what) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setGot((g) => [...g, t.label]);
    addBond(active, 1, zh);
    jump();
    setLine(tr(`拿到了${what}！`, `Got ${what}!`));
  };

  const pokeMe = () => {
    jump();
    const p = c.pokes[pokeN.current++ % c.pokes.length];
    setLine(p[L]);
  };

  const close = () => {
    const n = got.length;
    if (n || freed) say(tr(`镜头里找到了 ${n} 样东西${freed ? '，还有一缕踪迹' : ''}。`, `Found ${n} thing${n === 1 ? '' : 's'}${freed ? ' and a trace' : ''} through the lens.`));
    finishSense();
    router.back();
  };

  const comp = useAnimatedStyle(() => ({ transform: [{ translateX: compX.value - 70 }, { translateY: hop.value }] }));
  const left = things.filter((t) => !t.glyph).length;

  return (
    <View
      style={{ flex: 1, backgroundColor: '#1B1E3A' }}
      onTouchStart={(e) => { drag.current = { x: e.nativeEvent.pageX, yaw: yawRef.current }; }}
      onMoveShouldSetResponder={(e) => Math.abs(e.nativeEvent.pageX - drag.current.x) > 6}
      onResponderMove={(e) => look(drag.current.yaw - (e.nativeEvent.pageX - drag.current.x) * 0.28)}
    >
      {perm?.granted
        ? <CameraView style={StyleSheet.absoluteFill} facing="back" />
        : <LinearGradient colors={['#2B2F5A', '#4C5A8A', '#8FA6B8']} style={StyleSheet.absoluteFill} />}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(20,24,50,0.18)' }]} pointerEvents="none" />

      {things.map((t) => <ThingView key={t.id} t={t} yaw={yaw} onTap={() => tap(t)} lit={!!puzzle && !!t.glyph && GLYPHS.indexOf(t.glyph) < puzzle.next} />)}

      <Animated.View style={[s.comp, freed && { bottom: 330 }, comp]}>
        <Pressable onPress={pokeMe}><Image source={art} style={{ width: 140, height: 160 }} resizeMode="contain" /></Pressable>
      </Animated.View>

      <SafeAreaView style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <View style={s.top} pointerEvents="box-none">
          <Pressable onPress={close} style={s.chip}><Text style={s.chipText}>{tr('✕ 收起镜头', '✕ Close')}</Text></Pressable>
          <View style={s.chip}><Text style={s.chipText}>{got.length ? got.join(' ') : tr('还没捡到', 'Nothing yet')}</Text></View>
        </View>
        {!perm?.granted && (
          <Pressable onPress={ask} style={s.noCam}><Text style={F.small}>{tr('没开摄像头也能玩：拖动画面环顾四周。点这里打开摄像头', 'Works without the camera too: drag to look around. Tap to allow the camera')}</Text></Pressable>
        )}
        <View style={{ flex: 1 }} pointerEvents="none" />
        <Animated.View key={line} entering={FadeInDown.duration(250)} style={s.bubble} pointerEvents="none">
          <Text style={s.who}>{c.name[L]}</Text>
          <Text style={F.body}>{line}</Text>
          {!!hint && !freed && <Text style={[F.small, { marginTop: 4 }]}>➜ {hint}</Text>}
          {puzzle && <Text style={[F.small, { marginTop: 6, color: C.leaf, fontWeight: '700' }]}>{tr('谜语：月亮先醒，星星第二，太阳最后', 'Riddle: the moon wakes first, the star second, the sun last')}   {GLYPHS.map((g, i) => (i < puzzle.next ? '●' : '○') + GLYPH_ART[g]).join(' ')}</Text>}
        </Animated.View>
        {freed && (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={s.freed}>
            <Text style={[F.small, { color: '#FFE3A3', fontWeight: '800' }]}>{freed.back ? tr('有人回来了', 'Someone is back') : tr(`踪迹 ${freed.ch + 1}/3`, `Trace ${freed.ch + 1}/3`)}</Text>
            <Text style={[F.h3, { color: C.white }]}>{STORY[freed.g][freed.ch].title[L]}</Text>
            <Pressable onPress={() => { finishSense(); router.replace('/story'); }} style={[s.read, { marginHorizontal: 0, marginBottom: 0, marginTop: 4 }]}><Text style={s.readText}>{tr('读这缕踪迹', 'Read the trace')}</Text></Pressable>
          </Animated.View>
        )}
        {!freed && left === 0 && !puzzle && (
          <Pressable onPress={close} style={s.read}><Text style={s.readText}>{tr('都找到了，收起镜头', 'All found. Close the lens')}</Text></Pressable>
        )}
      </SafeAreaView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  thing: { position: 'absolute', left: 0, top: 0 },
  orb: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,243,194,0.35)', borderWidth: 2, borderColor: 'rgba(255,227,163,0.9)', shadowColor: '#FFE3A3', shadowOpacity: 1, shadowRadius: 18, elevation: 12 },
  lit: { backgroundColor: '#FFE3A3' },
  seal: { backgroundColor: 'rgba(43,47,90,0.7)', borderColor: '#FFE3A3', borderWidth: 3 },
  comp: { position: 'absolute', left: 0, bottom: 200 },
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: 'rgba(20,24,50,0.55)' },
  chipText: { color: C.white, fontWeight: '800', fontSize: 13 },
  noCam: { margin: 16, padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.85)' },
  bubble: { marginHorizontal: 16, marginBottom: 16, padding: 14, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.94)' },
  who: { fontSize: 12, fontWeight: '800', color: C.leaf, marginBottom: 2 },
  freed: { marginHorizontal: 16, marginBottom: 16, padding: 14, borderRadius: 18, backgroundColor: '#2B2F5A', borderWidth: 1.5, borderColor: '#FFE3A3', gap: 6 },
  read: { alignSelf: 'stretch', marginHorizontal: 16, marginBottom: 16, paddingVertical: 12, borderRadius: 14, backgroundColor: C.leafBtn, alignItems: 'center' },
  readText: { color: C.white, fontWeight: '800', fontSize: 15 },
}));
