import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useApp } from '../store';
import { useWearSync } from '../wear';
import { useNudges } from '../mind/notify';
import { TourProvider } from '../tour';
import { HelpDot } from '../guide';
import { useCloud } from '../cloud';
import { resolveMode, setThemeMode } from '../theme';
import * as Linking from 'expo-linking';
import { loadPersona, restore } from '../mind/demo';

function useHydrated() {
  const [ok, setOk] = useState(useApp.persist.hasHydrated());
  useEffect(() => {
    const off = useApp.persist.onFinishHydration(() => setOk(true));
    if (useApp.persist.hasHydrated()) queueMicrotask(() => setOk(true));
    return off;
  }, []);
  return ok;
}

export default function Root() {
  const hydrated = useHydrated();
  useWearSync();
  useNudges();
  useCloud();
  const awakened = useApp((s) => s.awakened);
  // aetherspark://?demo=a (or b): load an invented user, so a second phone can be set up for the side-by-side demo
  const url = Linking.useURL();
  useEffect(() => { const m = hydrated && url ? /[?&]demo=(a|b|restore)\b/.exec(url) : null; if (m) { if (m[1] === 'restore') restore(); else loadPersona(m[1] as 'a' | 'b'); } }, [url, hydrated]);
  const display = useApp((s) => s.display);
  // auto follows the clock: look again every minute so the app turns over at 6:00 and 18:00
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 60_000); return () => clearInterval(t); }, []);
  const mode = resolveMode(display ?? 'day');
  setThemeMode(mode); // before any screen renders; the key below redraws every screen in the new palette
  if (!hydrated) return null;
  return (
      <SafeAreaProvider>
        <StatusBar style={mode === 'night' ? 'light' : 'dark'} />
        <TourProvider>
        <Stack key={mode} screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: mode === 'night' ? '#262A39' : '#EEF1EC' } }}>
          <Stack.Protected guard={awakened}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="home" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="explore" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="chat" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="session" options={{ animation: 'slide_from_bottom', gestureEnabled: false }} />
            <Stack.Screen name="memory" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="growth" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="guide" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="story" options={{ animation: 'fade' }} />
            <Stack.Screen name="ar" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="adventure" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="gather" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="settings/[k]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="world" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="account" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="friends" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="visit" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="evolve" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="metric/[key]" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="companion/[id]" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="dev/wear" options={{ animation: 'slide_from_right' }} />
          </Stack.Protected>
          <Stack.Protected guard={!awakened}>
            <Stack.Screen name="onboarding" />
          </Stack.Protected>
        </Stack>
        <HelpDot />
        </TourProvider>
      </SafeAreaProvider>
  );
}
