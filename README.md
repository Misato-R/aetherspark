# Aetherspark (V4.1, Android)

A gentle fitness companion. The phone app is built with Expo (React Native). The Wear OS watch app is built with Jetpack Compose. The two sync over the Wear OS Data Layer.

```
phone/    Expo app (expo-router, Zustand, Reanimated). Source in phone/src.
watch/    Wear OS app (Kotlin + Compose). Open this folder in Android Studio.
shared/   debug.keystore: the public Expo debug key. Both apps must be signed with the same key.
tools/    ai-proxy.mjs: a local proxy so the app can talk to Claude without holding a key.
dev.ps1   Helper for Windows: emulators, building, pairing, the demo.
```

## What you need

- Node 20 or newer, and Git.
- Android Studio (SDK, emulator, JDK). The JDK bundled with Android Studio is enough.
- Two emulators:
  - a phone (Pixel, API 34 or newer);
  - a watch (Wear OS Large Round).

## Run the phone app

```powershell
cd phone
npm install --legacy-peer-deps
npx expo run:android        # first time: generates android/, builds and installs the dev client
npx expo start --dev-client # after that: just start Metro
```

`phone/android/` is generated and not committed. If you change `app.json` or add a native package, run `npx expo prebuild --clean`.

## Run the watch app

Open `watch/` in Android Studio and run it on the watch emulator. You can also run `.\gradlew installDebug` from `watch/`.

The phone and the watch apps share the application id `com.aetherspark.app`. They are also both signed with `shared/debug.keystore`. Without both, the Data Layer will not connect them.

To link the two emulators, use Android Studio's Device Manager → Pair Wearable. You can also run `.\dev.ps1 pair` (edit the SDK paths at the top of `dev.ps1` first).

## AI chat (optional)

The app never holds an API key. It calls a proxy on your own PC at `http://10.0.2.2:8787` (that address is the PC, as seen from the emulator):

```powershell
$env:ANTHROPIC_API_KEY = "<your key>"   # never commit it
node tools/ai-proxy.mjs
```

Without the proxy, the companions fall back to scripted lines.

## Demo shortcuts

- Long-press the awakening dots on the companion page: counts as one more day.
- Long-press the trace counter on the Today's Find page: counts as one more day for story quests.
- Me → 我记得的事 → demo tools: load two weeks of sample data, fast-forward the clock.
- Me → 重新看引导: replay the first-run tour.

## Rules for the repo

- Never commit keys: `.env`, API keys, `UserSettings/`, tokens. `.gitignore` already blocks the usual ones.
- Work on a branch and open a pull request into `main`.
- Before pushing, run `npx tsc --noEmit` and `npx expo lint` in `phone/`.
