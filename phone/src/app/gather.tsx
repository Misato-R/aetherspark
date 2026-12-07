import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TRACE_ART } from '../bond';
import { COMPANIONS } from '../lore';
import { curioOf, gather, GATHER_LINE } from '../mind/adventure';
import { useApp, useTr } from '../store';
import { C, F, themed } from '../theme';

/**
 * Gathering through the lens (adventures). The user has stopped somewhere safe and points the camera at the real
 * thing the companion noticed: a tree, some stones, a glow by an artwork. They tap it on the screen; the companion
 * runs to that spot in the picture, works on it, and brings back what it found. The app does not recognise objects:
 * the user shows the companion where the thing is.
 */
const WHAT = { tree: { icon: '🪵', n: 2 }, stone: { icon: '🪨', n: 2 }, spark: { icon: '✨', n: 1 }, curio: { icon: '❓', n: 1 } } as const;

export default function GatherScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tr = useTr();
  const { width: W, height: H } = useWindowDimensions();
  const [perm, ask] = useCameraPermissions();
  const { lang, active, evolved, guardian, adv } = useApp();
  const L = lang === 'zh' ? 0 : 1;
  const c = COMPANIONS[active];
  const art = active === 'lumi' && !evolved ? TRACE_ART[guardian] : c.art;
  const stop = adv?.stops.find((x) => x.id === id);
  const kind = (stop?.kind === 'stone' || stop?.kind === 'spark' || stop?.kind === 'curio' ? stop.kind : 'tree') as keyof typeof WHAT;
  const lootIcon = kind === 'curio' ? curioOf(stop?.item).icon : WHAT[kind].icon;
  const [step, setStep] = useState<'aim' | 'work' | 'done'>('aim');
  const [line, setLine] = useState(() => kind === 'tree' ? tr('把镜头对准那棵树，在画面里点一下它，我过去。', 'Point the lens at the tree and tap it in the picture. I will go over.')
    : kind === 'stone' ? tr('把镜头对准那些石头，点一下，我去搬。', 'Point the lens at the stones and tap them. I will carry some.')
    : kind === 'curio' ? tr('把镜头对准路边的草丛，点一下你觉得奇怪的地方，我去翻翻。', 'Point the lens at the grass by the path and tap whatever looks odd. I will dig around.')
    : tr('把镜头对准发光的地方，点一下，我去接住它。', 'Point the lens at the glow and tap it. I will catch it.'));
  useEffect(() => { if (perm && !perm.granted && perm.canAskAgain) ask(); }, [perm, ask]);

  const x = useSharedValue(W * 0.2), y = useSharedValue(H * 0.62), hop = useSharedValue(0), ring = useSharedValue(0);
  const loot = useSharedValue(0);
  const [mark, setMark] = useState<{ x: number; y: number } | null>(null);
  const comp = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() - 70 }, { translateY: y.get() - 150 + hop.get() }] }));
  const ringSt = useAnimatedStyle(() => ({ opacity: 1 - ring.get(), transform: [{ scale: 0.6 + ring.get() * 1.6 }] }));
  const lootSt = useAnimatedStyle(() => ({ opacity: loot.get() > 0 && loot.get() < 1 ? 1 : 0, transform: [{ translateY: -loot.get() * (H * 0.45) }, { scale: 1 + loot.get() * 0.4 }] }));

  const tap = (px: number, py: number) => {
    if (step !== 'aim' || !stop || stop.done) return;
    setStep('work'); setMark({ x: px, y: py });
    ring.set(0); ring.set(withTiming(1, { duration: 700 }));
    x.set(withTiming(px - 30, { duration: 650 })); y.set(withTiming(Math.max(H * 0.3, py + 40), { duration: 650 }));
    // three strokes, each with a buzz, then the find flies up
    hop.set(withDelay(700, withSequence(...[0, 1, 2].flatMap(() => [withTiming(-26, { duration: 150 }), withSpring(0, { damping: 9 })]))));
    [900, 1350, 1800].forEach((t) => setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}), t));
    setTimeout(() => {
      const what = gather(stop.id, 'lens');
      loot.set(0.01); loot.set(withTiming(1, { duration: 900 }));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setLine(`${GATHER_LINE[active][kind][L]}${tr(`\n拿到了${what}。`, `\nGot ${what}.`)}`);
      setStep('done');
    }, 2300);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#1B1E3A' }}>
      {perm?.granted
        ? <CameraView style={StyleSheet.absoluteFill} facing="back" />
        : <LinearGradient colors={['#8FC7E8', '#BFE3C8', '#9CC98A']} style={StyleSheet.absoluteFill} />}
      <Pressable style={StyleSheet.absoluteFill} onPress={(e) => tap(e.nativeEvent.locationX, e.nativeEvent.locationY)} />
      {mark ? <>
        <Animated.View pointerEvents="none" style={[s.ring, { left: mark.x - 40, top: mark.y - 40 }, ringSt]} />
        <Animated.View pointerEvents="none" style={[s.loot, { left: mark.x - 40, top: mark.y - 30 }, lootSt]}><Text style={{ fontSize: 38 }}>{lootIcon}{WHAT[kind].n > 1 ? lootIcon : ''}</Text></Animated.View>
      </> : null}
      <Animated.View pointerEvents="none" style={[s.comp, comp]}><Image source={art} style={{ width: 140, height: 160 }} resizeMode="contain" /></Animated.View>

      <SafeAreaView style={StyleSheet.absoluteFill} pointerEvents="box-none">
        <View style={s.top} pointerEvents="box-none">
          <Pressable onPress={() => router.back()} style={s.chip}><Text style={s.chipText}>{tr('✕ 收起镜头', '✕ Close')}</Text></Pressable>
          <View style={s.chip}><Text style={s.chipText}>{tr('站稳了再看屏幕', 'Stand still while you look')}</Text></View>
        </View>
        {!perm?.granted && (
          <Pressable onPress={ask} style={s.noCam}><Text style={F.small}>{tr('没开摄像头也能玩：在画面里点一下想让伙伴去的地方。点这里打开摄像头', 'Works without the camera too: tap where the companion should go. Tap here to allow the camera')}</Text></Pressable>
        )}
        <View style={{ flex: 1 }} pointerEvents="none" />
        <Animated.View key={line} entering={FadeInDown.duration(250)} style={s.bubble} pointerEvents="none">
          <Text style={s.who}>{c.name[L]} · {stop?.place[L]}</Text>
          <Text style={F.body}>{line}</Text>
        </Animated.View>
        {step === 'done' ? <Pressable onPress={() => router.back()} style={s.read}><Text style={s.readText}>{tr('收起镜头，继续走', 'Close the lens and walk on')}</Text></Pressable> : null}
      </SafeAreaView>
    </View>
  );
}

const s = themed(() => StyleSheet.create({
  comp: { position: 'absolute', left: 0, top: 0 },
  ring: { position: 'absolute', width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: '#FFE3A3' },
  loot: { position: 'absolute', width: 110, alignItems: 'center' },
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: 'rgba(20,24,50,0.55)' },
  chipText: { color: C.white, fontWeight: '800', fontSize: 13 },
  noCam: { margin: 16, padding: 12, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.85)' },
  bubble: { marginHorizontal: 16, marginBottom: 16, padding: 14, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.94)' },
  who: { fontSize: 12, fontWeight: '800', color: C.leaf, marginBottom: 2 },
  read: { alignSelf: 'stretch', marginHorizontal: 16, marginBottom: 16, paddingVertical: 12, borderRadius: 14, backgroundColor: C.leafBtn, alignItems: 'center' },
  readText: { color: C.white, fontWeight: '800', fontSize: 15 },
}));
