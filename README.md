<div align="center">

# Aetherspark

**A gentle movement companion for people who do not enjoy fitness apps.**

A small spark called Lumi lives on your phone and your watch. It learns when you usually move,<br>
asks before it changes anything, and never punishes a missed day.

![Platform](https://img.shields.io/badge/platform-Android%20%2B%20Wear%20OS-5E9A88)
![Expo SDK](https://img.shields.io/badge/Expo%20SDK-58-29252C)
![React Native](https://img.shields.io/badge/React%20Native-0.88-6F92AC)
![Wear OS](https://img.shields.io/badge/Wear%20OS-Kotlin%20%2B%20Compose-563653)
![Status](https://img.shields.io/badge/status-research%20prototype-F2C66D)

[Features](#features) · [Screens](#screens) · [Quick start](#quick-start) · [Architecture](#architecture) · [Privacy](#privacy) · [中文](#中文快速上手)

![The companion page, the weekly plan, the data page, today's adventure and the island](docs/app-tour.png)

</div>

## Why Aetherspark

Most fitness apps talk in streaks, targets and red numbers. That works for people who already like exercise. It does not work for people who feel judged by it. Aetherspark starts from three promises:

- **Small is enough.** The daily goal is ten minutes of walking. A stretch at your desk counts.
- **The companion asks first.** It notices your rhythm and proposes changes ("You keep putting off mornings. Shall I stop asking then?"). Nothing changes until you say yes, and every nudge can explain why it came now.
- **Nothing is taken away.** A missed day costs nothing. Rest days are shown as moons, not gaps. There is no leaderboard.

Moving earns Spark, brings back lost companions and their stories, and builds a small island.

> **Project status.** Aetherspark is a working research prototype built for a university Human-Computer Interaction group project. It is not published on an app store. It runs on Android and Wear OS emulators (or devices) together with a small local server. Some sensor data is simulated; see [Known limits](#known-limits).

## Features

| | |
|---|---|
| **A companion that grows** | Lumi starts as a spark carrying the trace of a guardian you choose: a fox, a robot or a little dinosaur. Seven days of moving, or simply answering, and Lumi evolves into that guardian. After that, activity builds a bond level with each companion. |
| **Phone and watch as one** | Start, pause and finish a session on either device. Poke the companion on either. Answer a nudge on either. The watch companion has its own poses for walking with you, finding things and resting. |
| **Adaptive nudges with reasons** | A rule engine reads an on-device behaviour log: when you usually move, for how long, which days are busy, how often you say "later". It picks at most a few moments a day, respects quiet hours and busy mode, and shows its reasoning on the memory page. |
| **Memory you control** | The companion remembers what you tell it in chat ("my knee is sore") and what it notices. Every memory can be forgotten. Proposed changes always need your yes. |
| **Weekly plan and meals** | Plan the week yourself or let the companion draft it around the weather and your usual times. Simple meal ideas follow your food direction and what you avoid. |
| **Today's adventure** | A short real route on the map with things to gather on the way: basic materials, Aether, and the occasional curio. A place riddle waits at the end. The lens only opens once you have stopped walking. |
| **Story quests and AR find** | Lost guardians leave traces on routes you already take. Each trace is a short chapter. Three traces bring a companion home. On a walk the watch may buzz: something is glowing nearby, and the phone's lens shows it over the camera view. |
| **A 3D island** | A low-poly island rendered on the device. Trade Spark at the campfire shop, repair the homes of companions who have moved in, visit a friend's island. |
| **Data without judgement** | One big number for the week, a ring around your companion, rest days as moons, badges with locked outlines, and a diary that uses your companion's own activity poses. |
| **Friends, not rivals** | Friend codes, cheers, island visits and one small gift a day. No ranking on purpose. |
| **Make it yours** | Day, night or automatic by the clock. Chinese and English. Switch exploring or the island off entirely. Set how many nudges a day, pause them for some days, or turn them off. |
| **Guidance built in** | A first-run tour, one-time hints on every page, a corner help button that answers questions in the companion's voice, and a guide centre to replay anything. |

## Screens

**Phone and watch together**

![Companion, sessions and evolution on phone and watch](docs/companion-and-watch.png)

**World, story quests and the AR find**

![World-building and story quests](docs/world-and-quests.png)

![AR find](docs/ar-find.png)

**Night mode**

![Night mode on the companion, plan, start and reminder pages](docs/night-mode.png)

## Quick start

You need Android Studio (SDK, emulator, bundled JDK), Node 22.13 or newer, Git, and two emulators: a phone (Pixel, API 34 or newer) and a watch (Wear OS Large Round).

```powershell
git clone https://github.com/Misato-R/aetherspark.git
cd aetherspark
```

**1. Phone app**

```powershell
cd phone
npm install --legacy-peer-deps
npx expo run:android          # first time: generates android/, builds and installs the dev client
npx expo start --dev-client   # later: just start Metro
```

`phone/android/` is generated and not committed. After you pull a change that adds a native package or edits `app.json`, run `npx expo run:android` again.

**2. Watch app**

Open `watch/` in Android Studio and run it on the watch emulator, or run `.\gradlew installDebug` inside `watch/`.

**3. Link the two emulators**

Android Studio → Device Manager → the watch's menu → Pair Wearable. If that fails, `.\dev.ps1 pair` does the same link by hand. The companion page shows "手表已连接 / Watch linked" when it works.

**4. Server**

```powershell
node server/index.mjs
```

The server is optional for a first look. Without it the companion speaks scripted lines and the app works as a guest. See [The local server](#the-local-server) for chat, accounts and cloud save.

### Windows helper

`dev.ps1` wraps the steps above. Edit the SDK and JDK paths at the top first, and name your AVDs `Aether_Phone` and `Aether_Watch` (or change the names in the script).

```powershell
.\dev.ps1 emu      # boot both emulators
.\dev.ps1 phone    # build, install and start the phone app
.\dev.ps1 watch    # build and install the watch app
.\dev.ps1 pair     # link phone and watch
.\dev.ps1 server   # start the local server
.\dev.ps1 metro    # start Metro
.\dev.ps1 demo     # emulators + server + Metro + open the app
```

### Camera in the emulator

The lens screens use the emulator's back camera, which is a synthetic scene by default. To see a real picture, point it at a webcam: run `emulator -webcam-list`, then set `hw.camera.back=webcam0` in the AVD's `config.ini` and cold boot the emulator. `tools/start_phone.ps1` starts the phone emulator with a named webcam. `adb screencap` shows the camera layer as black; take screenshots from the emulator window instead.

## Architecture

```
                 Wear OS Data Layer
  ┌───────────┐   /lumi/state  →    ┌───────────┐
  │   Phone   │   ←  /lumi/cmd      │   Watch   │
  │   (Expo)  │                     │ (Compose) │
  └─────┬─────┘                     └───────────┘
        │ HTTP, http://10.0.2.2:8787
  ┌─────┴──────────────────────────────────────┐
  │ Local server (Node, no dependencies)       │
  │  /v1/messages  → Claude (key stays on PC)  │
  │  /api/*        → accounts, cloud save,     │
  │                  friends (SQLite)          │
  └────────────────────────────────────────────┘
```

| Part | Stack |
|---|---|
| `phone/` | Expo SDK 58, React Native 0.88, expo-router, Zustand (persisted with AsyncStorage), Reanimated 4, react-native-svg, expo-gl (the 3D island, plain WebGL), expo-notifications, expo-camera, expo-sensors |
| `watch/` | Kotlin, Jetpack Compose for Wear OS, Play Services Wearable (Data Layer) |
| `server/` | Node 22.13+, built-in `node:sqlite` and `node:http`, no packages |

Design choices worth knowing before you change things:

- **The phone is the single source of truth.** It pushes one JSON state to the watch on `/lumi/state` whenever the store changes. The watch only sends commands on `/lumi/cmd` (`sync`, `poke`, `start:walk`, `pause`, `resume`, `finish`, `end`, `answer:yes|later|no`, `ar`, `sense:no`). The watch never computes progress by itself.
- **Both apps share the application id `com.aetherspark.app` and are signed with `shared/debug.keystore`.** The Data Layer only connects apps with the same id and signature. That keystore is the public Expo debug key, not a secret.
- **The app holds no API key.** Chat goes through the local server. If the server or the key is missing, the companion uses scripted lines, so nothing breaks.
- **One palette, two modes.** `C`, `TONE` and `F` in `phone/src/theme.ts` read the current mode (day or night). Style sheets are written as `themed(() => StyleSheet.create({...}))` so every screen follows the setting. Use `C.card` for surfaces; `C.white` is the text colour on filled buttons in both modes.
- **An app clock.** `now()` in `phone/src/store.ts` is real time plus a demo offset. Anything the companion judges by time uses it, so the demo can jump forward without changing the system clock.

## The local server

One file, `server/index.mjs`. The emulator reaches your PC at `http://10.0.2.2:8787`. For a real phone on the same Wi-Fi, change `SERVER` in `phone/src/net.ts` to your PC's LAN address.

| Variable | Meaning | Default |
|---|---|---|
| `ANTHROPIC_API_KEY` | Key for companion chat. Optional. Never commit it. | none (scripted lines) |
| `CLAUDE_MODEL` | Model used for chat and memory extraction | `claude-haiku-5-5` |
| `PORT` | Port to listen on | `8787` |

```powershell
$env:ANTHROPIC_API_KEY = "<your key>"
node server/index.mjs
```

| Endpoint | What it does |
|---|---|
| `POST /v1/messages` | Forwards to Claude with the server's key |
| `GET /health` | `{ok, ai, model}` |
| `POST /api/register`, `POST /api/login` | Email + password (scrypt hash) → bearer token |
| `PUT /api/state`, `GET /api/state` | Cloud save: progress and the public card |
| `GET /api/friends`, `POST /api/friends` | List friends; add one by friend code (both ways) |
| `POST /api/friends/:id/cheer`, `/visit`, `/gift` | Cheer, visit an island, give one material (once a day per friend) |
| `GET /api/inbox` | What friends did since the last look |

Data is in `server/data/aetherspark.db`, which is git-ignored. Delete the file to start clean. Every new account gets two friends that are clearly labelled as demo. They cheer back and return gifts, so one phone is enough to show the whole loop.

This is a course prototype over plain HTTP. Do not use a password you use anywhere else.

## Demo shortcuts

The prototype includes shortcuts so a full journey can be shown in a few minutes.

| Where | What | Effect |
|---|---|---|
| Companion page | Long-press the awakening dots | Counts as one more day |
| Me | 演示：重来一次进化 | Awakening back to 6/7, ready to evolve again |
| Me → 我记得的事 → Demo tools | Load sample data, move the clock | Two weeks of a believable user; preview the next nudge |
| Session screen | Demo speed chip | The timer runs 20 times faster |
| Today's adventure | Walking is simulated | The emulator has no GPS, so the walk along the route plays by itself and is labelled as a demo |
| Today's Find | Long-press the three stat tiles | Pretend a day passed (a new trace can be found) |
| Today's Find, bottom | 演示：手表感应到附近有东西 | Fires the AR find without walking (long-press: watch prompt only) |
| Me → 引导与帮助 | Replay any guide | The first-run tour and each page's hints |
| Me | 重新体验开场, then sign in | Clears the phone; signing in shows the cloud save coming back |

## Project layout

```
phone/src/
  app/                 screens (expo-router): (tabs)/ companion, plan, start, data, me;
                       onboarding/, session, chat, explore, adventure, gather, story, world,
                       ar, home, memory, growth, guide, settings/[k], account, friends, visit,
                       evolve, companion/[id], metric/[key]
  store.ts             the Zustand store: all state, the app clock
  theme.ts, ui.tsx     day and night palettes, type, shared components
  lore.ts              companions, prologue, world entries, story chapters (both languages)
  bond.ts              awakening, bond levels, evolution, the companion's current line
  wear.ts              phone side of the watch link
  Home3D.tsx, home3d/  the 3D island and its game-style UI
  mind/log.ts          behaviour log            mind/profile.ts   what the log says about the user
  mind/rules.ts        adaptations that ask first
  mind/engine.ts       decides whether, when and how to nudge
  mind/notify.ts       real notifications       mind/extract.ts   memories from chat
  mind/plan.ts         weekly plan and weather  mind/meals.ts     meal ideas
  mind/adventure.ts    today's adventure        mind/quests.ts    story traces
  mind/sense.ts        AR find                  mind/growth.ts    what the companion knows
  ai.ts                chat through the server, scripted fallback
  net.ts, cloud.ts     server address, accounts, cloud save, friends, inbox
  tour.tsx, guide.tsx  first-run tour, page hints, help button
phone/modules/lumi-wear/   small native module for the Data Layer
watch/app/src/main/java/com/aetherspark/app/MainActivity.kt   the whole watch app
server/index.mjs       the local server
shared/debug.keystore  public Expo debug key used by both apps
tools/                 emulator start script, map tooling
dev.ps1                Windows helper
docs/                  screenshots used in this README
```

## Privacy

- Memories, the behaviour log, nudge decisions and chat history are stored on the phone. They are not part of the cloud save.
- With an account, only progress (companions, awakening and bond, Spark, materials, sessions, story traces) and a small public card (companion, minutes today and this week, island) go to the server.
- When a key is set, what you type in chat passes through the local server to Claude to write the reply. Emergencies are answered by a fixed care line and are not sent to the model.
- Your real location is not read. Weather uses the city you pick (Open-Meteo, city level). Routes use a campus map.
- Me → 隐私和数据 explains this in the app and lets you clear memories or session history.
- The sample user in the demo tools is invented. No test participant data is in this repository.

## Known limits

- Android only. There is no iOS build, and the app is not on an app store.
- Tested on emulators. The AR gyroscope was checked with the emulator's sensor only, not on a real phone.
- Step counts and heart rate are simulated. Health Connect is not wired. Walking along an adventure route is simulated because no location is read.
- Activity poses exist for one companion so far; the others use their portrait.
- The server is for one PC and a demo: plain HTTP, no email verification, no password reset.

## Roadmap

- Health Connect and real step and heart-rate data
- Real location for adventures, with the same city-level privacy defaults
- Pose art for every companion
- A release build and an iOS version

## Contributing

- Work on a branch and open a pull request into `main`.
- Before pushing, in `phone/`: `npx tsc --noEmit` and `npx expo lint` (0 errors).
- Use `npx expo install <package>` for new packages so versions match the SDK.
- New screens use `themed(...)` style sheets and are checked in both day and night.
- Never commit keys or tokens (`.env`, API keys, `UserSettings/`). `.gitignore` blocks the usual ones.
- Never commit test participants' names or data. In comments write "a tester".

## Acknowledgements

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- Weather from [Open-Meteo](https://open-meteo.com/).
- Companion chat uses Claude by Anthropic through the local server.
- Built with [Expo](https://expo.dev/), React Native and Jetpack Compose for Wear OS.
- Thanks to everyone who took part in the user tests that shaped the design.

## Licence

No open-source licence has been chosen for this repository yet. Until one is added, the code and artwork are shared for coursework review only. `phone/LICENSE` covers the Expo template files it came with.

## 中文快速上手

Aetherspark 是给「不喜欢健身软件的人」做的温和运动伙伴：每天十分钟就够，伙伴改变做法前会先问你，漏掉一天不会有任何惩罚。这是一个课程研究原型，没有上架应用商店。

1. 装好 Android Studio（SDK、模拟器）、Node 22.13 以上和 Git，建两个模拟器：一台手机（API 34 以上）、一台 Wear OS 圆表。
2. 手机端：进 `phone/`，运行 `npm install --legacy-peer-deps`，再运行 `npx expo run:android`。之后只需要 `npx expo start --dev-client`。
3. 手表端：用 Android Studio 打开 `watch/`，运行到手表模拟器上。
4. 配对：Android Studio 的 Device Manager 里选 Pair Wearable，不行就运行 `.\dev.ps1 pair`。
5. 服务器：运行 `node server/index.mjs`。想让伙伴用 AI 聊天，先设置环境变量 `ANTHROPIC_API_KEY`。不设置也能用，伙伴会说预设台词。
6. 演示用的捷径见上面的 [Demo shortcuts](#demo-shortcuts)。夜间模式在「我的 › 界面设置」。

注意：不要提交密钥，不要提交受试者的名字或数据。改动请开分支，再提 Pull Request。
