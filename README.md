# Aetherspark (V4.1, Android)

A gentle fitness companion. The phone app is built with Expo (React Native). The Wear OS watch app is built with Jetpack Compose. The two sync over the Wear OS Data Layer.

```
phone/    Expo app (expo-router, Zustand, Reanimated). Source in phone/src.
watch/    Wear OS app (Kotlin + Compose). Open this folder in Android Studio.
shared/   debug.keystore: the public Expo debug key. Both apps must be signed with the same key.
server/   index.mjs: the local server. Claude proxy (the app holds no key) plus accounts, cloud save and friends (SQLite).
tools/    ai-proxy.mjs: old entry point, now just starts server/index.mjs.
dev.ps1   Helper for Windows: emulators, building, pairing, the demo.
```

## What you need

- Node 22.13 or newer (the server uses the built-in `node:sqlite`), and Git.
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

## The local server (AI chat, accounts, friends)

One small Node server with no dependencies. The emulator reaches it at `http://10.0.2.2:8787` (that address is your PC, as seen from the emulator). To use a real phone on the same Wi-Fi, change `SERVER` in `phone/src/net.ts` to your PC's LAN address.

```powershell
$env:ANTHROPIC_API_KEY = "<your key>"   # optional, never commit it
node server/index.mjs                   # or: .\dev.ps1 server
```

What it does:

- **AI chat.** `POST /v1/messages` forwards to Claude with the key from the environment. The app never holds a key. Without a key (or without the server) the companions fall back to scripted lines.
- **Accounts.** Sign up and sign in with email and password (scrypt hash, bearer token). A guest keeps everything on the phone.
- **Cloud save.** Progress is saved a few seconds after it changes and restored on sign-in: companions, awakening and bond, Spark, materials, sessions, story traces. Memories, the behaviour log, nudge decisions and chat **never leave the phone**.
- **Friends.** Each user has a 6-character friend code. Friends see a small public card (companion, minutes today and this week, island). They can cheer, visit an island and give one material a day. Two demo friends (clearly labelled) are added to every new account and answer back, so one phone is enough to show the loop.

Data is in `server/data/aetherspark.db` (git-ignored). Delete that file to start clean. This is a course prototype over plain HTTP: do not reuse a real password.

## AR find

After two minutes of a walk the watch buzzes: something is glowing nearby. Opening the phone's lens shows items placed around you on the camera view. Turn the phone (gyroscope) or drag to look around. The companion stands in the view, walks towards the next thing and reacts when you pick it up. If today's story trace is still out there it is sealed: tap the seal, then light three glyphs in the order of the riddle.

It needs the camera permission (`expo-camera`) and `expo-sensors`, so rebuild the dev client after pulling: `npx expo run:android`. Without the camera permission it still works on a plain background.

## Demo shortcuts

- Long-press the awakening dots on the companion page: counts as one more day.
- Long-press the trace counter on the Today's Find page: counts as one more day for story quests.
- Me → 我记得的事 → demo tools: load two weeks of sample data, fast-forward the clock.
- Me → 重新看引导: replay the first-run tour.
- Today's Find page → 演示：手表感应到附近有东西: fires the AR find without walking two minutes (long-press: only the watch prompt).
- Me → 重新体验开场, then sign in: shows the cloud save coming back.

## Rules for the repo

- Never commit keys: `.env`, API keys, `UserSettings/`, tokens. `.gitignore` already blocks the usual ones.
- Work on a branch and open a pull request into `main`.
- Before pushing, run `npx tsc --noEmit` and `npx expo lint` in `phone/`.
