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
  if (!hydrated) return null;
  return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <TourProvider>
        <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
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
