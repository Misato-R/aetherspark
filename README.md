# Aetherspark

A gentle fitness companion for people who do not enjoy fitness apps. A small spark called Lumi lives on your phone and your watch. It learns when you usually move, asks before it changes anything, and never punishes a missed day. Moving earns Spark, brings back lost companions and their stories, and builds a small island.

This repository is the V4.1 prototype for the HCI group project: an Android phone app (Expo / React Native), a Wear OS watch app (Kotlin / Compose) and a small local server. The two apps talk over the Wear OS Data Layer. Everything runs on two Android emulators on one PC.

中文快速上手见[文末](#中文快速上手)。

![Companion, sessions and evolution on phone and watch](docs/companion-and-watch.png)

## Contents

- [What it does](#what-it-does)
- [How it is built](#how-it-is-built)
- [Run it](#run-it)
- [The local server](#the-local-server)
- [Demo shortcuts](#demo-shortcuts)
- [Where things are](#where-things-are)
- [Privacy](#privacy)
- [Known limits](#known-limits)
- [Working in this repo](#working-in-this-repo)

## What it does

**Companion and evolution.** Lumi starts as a spark that wears the trace of a guardian you pick in onboarding (a fox, a robot or a little dinosaur). Each day you move or simply answer Lumi adds one awakening point. At 7 of 7 Lumi evolves into that guardian. After that, activity builds a bond level with each companion.

**Phone and watch as one system.** The phone owns the state and the watch mirrors it. You can start, pause and finish a walk from either device, poke the companion on either, and answer a nudge on either. Lines the companion says appear on both, and the watch buzzes.

**Memory and adaptive nudges.** The app keeps a log of what you do on the device and builds a small profile from it: the time of day you usually move, how long, which days you are busy, how often you put a nudge off. Proposed changes are always asked first ("You keep putting off mornings. Shall I stop asking then?"). Every nudge can explain why it came now. Chat can add memories too ("my knee is sore"), and each one can be forgotten from the memory page. Quiet hours, a daily cap and a busy mode are built in.

**World and story quests.** Lost guardians leave traces on the routes you already take. A trace is picked up by any activity that is long enough, at most one a day, and nothing expires. Each trace is a short chapter that ends on a question. Three traces bring the companion back. The quest card always says why it was placed where it is.

![World-building and story quests](docs/world-and-quests.png)

**AR find.** After two minutes of a walk the watch buzzes: something is glowing nearby. Opening the phone's lens shows items placed around you over the camera view. Turn the phone or drag to look around. The companion stands in the view, walks towards the next thing and reacts when you pick it up. If today's trace is still out there it is sealed, and opens with a three-glyph riddle.

![AR find](docs/ar-find.png)

**Island and Spark.** Moving earns Spark. At the campfire Spark is traded for wood and stone, and every trade shows what it cost and what you got. (The 3D island is a separate Unity module and is not in this repo. The app shows a 2D version.)

**Accounts, cloud save and friends.** Sign up, sign in or stay a guest. With an account, progress is saved to the server and comes back after a reinstall. Each user has a friend code. Friends can cheer each other on, visit an island and leave one material a day. There is no leaderboard on purpose.

**Guidance.** A first-run tour on the companion page, one-time hints on each page, and one back bar in the same place on every screen. Chinese and English throughout (Me → Language).

## How it is built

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
| `phone/` | Expo SDK 58, React Native 0.88, expo-router, Zustand (persisted with AsyncStorage), Reanimated 4, react-native-svg, expo-notifications, expo-camera, expo-sensors |
| `watch/` | Kotlin, Jetpack Compose for Wear OS, Play Services Wearable (Data Layer) |
| `server/` | Node 22.13+, built-in `node:sqlite` and `node:http`, no packages |

Design choices worth knowing before you change things:

- **The phone is the single source of truth.** It pushes one JSON state to the watch on `/lumi/state` whenever the store changes. The watch only sends commands on `/lumi/cmd` (`sync`, `poke`, `start:walk`, `pause`, `resume`, `finish`, `end`, `answer:yes|later|no`, `ar`, `sense:no`). The watch never computes progress by itself.
- **Both apps share the application id `com.aetherspark.app` and are signed with `shared/debug.keystore`.** The Data Layer only connects apps with the same id and signature. That keystore is the public Expo debug key, not a secret.
- **The app holds no API key.** Chat goes through the local server. If the server or the key is missing, the companion uses scripted lines, so nothing breaks.
- **An app clock.** `now()` in `phone/src/store.ts` is real time plus a demo offset. Anything the companion judges by time uses it, so the demo can jump forward without changing the system clock.

## Run it

### What you need

- Windows, macOS or Linux with Android Studio (SDK, emulator, bundled JDK).
- Node 22.13 or newer, and Git.
- Two emulators (AVDs): a phone (Pixel, API 34 or newer) and a watch (Wear OS Large Round).

### 1. Phone app

```powershell
cd phone
npm install --legacy-peer-deps
npx expo run:android          # first time: generates android/, builds and installs the dev client
npx expo start --dev-client   # later: just start Metro
```

`phone/android/` is generated and not committed. After you pull a change that adds a native package or edits `app.json`, run `npx expo run:android` again.

### 2. Watch app

Open `watch/` in Android Studio and run it on the watch emulator, or run `.\gradlew installDebug` inside `watch/`.

### 3. Link the two emulators

Android Studio → Device Manager → the watch's menu → Pair Wearable. If that fails, `.\dev.ps1 pair` does the same link by hand. The phone's companion page shows "手表已连接 / Watch linked" when it works.

### 4. Server

```powershell
node server/index.mjs
```

See [The local server](#the-local-server) for the key and the data.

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

The AR lens uses the emulator's back camera. By default that is a synthetic scene. To see a real picture, point it at a webcam: run `emulator -webcam-list`, then set `hw.camera.back=webcam0` in the AVD's `config.ini` (or start the emulator with `-camera-back webcam0`). The first seconds after opening the lens can be black while the webcam starts. `adb screencap` shows the camera layer as black; take screenshots from the emulator window instead.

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

| Where | What | Effect |
|---|---|---|
| Companion page | Long-press the awakening dots | Counts as one more day |
| Me | 演示：重来一次进化 | Awakening back to 6/7, ready to evolve again |
| Me → 我记得的事 → Demo tools | Load sample data, move the clock | Two weeks of a believable user; preview the next nudge |
| Session screen | Demo speed chip | The timer runs 20 times faster |
| Today's Find | Long-press the three stat tiles | Pretend a day passed (a new trace can be found) |
| Today's Find, bottom | 演示：手表感应到附近有东西 | Fires the AR find without walking (long-press: watch prompt only) |
| Me | 重新看引导 | Replay the first-run tour and page hints |
| Me | 重新体验开场, then sign in | Clears the phone; signing in shows the cloud save coming back |

## Where things are

```
phone/src/
  app/                 screens (expo-router): (tabs)/ companion, plan, start, data, me;
                       onboarding/, session, chat, explore, story, world, ar, home,
                       memory, account, friends, visit, evolve, companion/[id]
  store.ts             the Zustand store: all state, the app clock
  lore.ts              companions, prologue, world entries, story chapters (both languages)
  bond.ts              awakening, bond levels, evolution, the companion's current line
  wear.ts              phone side of the watch link
  mind/log.ts          behaviour log            mind/profile.ts   what the log says about the user
  mind/rules.ts        adaptations that ask first
  mind/engine.ts       decides whether, when and how to nudge
  mind/notify.ts       real notifications       mind/extract.ts   memories from chat
  mind/quests.ts       story traces             mind/sense.ts     AR find
  ai.ts                chat through the server, scripted fallback
  net.ts, cloud.ts     server address, accounts, cloud save, friends, inbox
  tour.tsx             first-run tour and page hints
  theme.ts, ui.tsx     colours, type, shared components
phone/modules/lumi-wear/   small native module for the Data Layer
watch/app/src/main/java/com/aetherspark/app/MainActivity.kt   the whole watch app
server/index.mjs       the local server
shared/debug.keystore  public Expo debug key used by both apps
dev.ps1                Windows helper
docs/                  screenshots used in this README
```

## Privacy

- Memories, the behaviour log, nudge decisions and chat history stay on the phone. They are never uploaded.
- With an account, only progress (companions, awakening and bond, Spark, materials, sessions, story traces) and a small public card (companion, minutes today and this week, island) go to the server.
- Chat messages pass through the local server to Claude when a key is set. Emergencies are answered by a fixed care line and are not sent to the model.
- The sample user in the demo tools is invented. No test participant data is in this repository.

## Known limits

- Android only. There is no iOS build.
- Tested on emulators. The AR gyroscope was checked with the emulator's sensor only, not on a real phone.
- Step counts and heart rate are simulated. Health Connect is not wired.
- The home island is a 2D stand-in for the Unity 3D module.
- The server is for one PC and a demo: plain HTTP, no email verification, no password reset.

## Working in this repo

- Never commit keys or tokens (`.env`, API keys, `UserSettings/`). `.gitignore` blocks the usual ones.
- Never commit test participants' names or data. In comments write "a tester".
- Work on a branch and open a pull request into `main`.
- Before pushing, in `phone/`: `npx tsc --noEmit` and `npx expo lint` (0 errors).
- Use `npx expo install <package>` for new packages so versions match the SDK.

## 中文快速上手

1. 装好 Android Studio（SDK、模拟器）、Node 22.13 以上和 Git，建两个模拟器：一台手机（API 34 以上）、一台 Wear OS 圆表。
2. 手机端：进 `phone/`，运行 `npm install --legacy-peer-deps`，再运行 `npx expo run:android`。之后只需要 `npx expo start --dev-client`。
3. 手表端：用 Android Studio 打开 `watch/`，运行到手表模拟器上。
4. 配对：Android Studio 的 Device Manager 里选 Pair Wearable，不行就运行 `.\dev.ps1 pair`。
5. 服务器：运行 `node server/index.mjs`。想让伙伴用 AI 聊天，先设置环境变量 `ANTHROPIC_API_KEY`。不设置也能用，伙伴会说预设台词。
6. 演示用的捷径见上面的 [Demo shortcuts](#demo-shortcuts)。

注意：不要提交密钥，不要提交受试者的名字或数据。改动请开分支，再提 Pull Request。
