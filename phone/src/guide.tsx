import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import * as Haptics from 'expo-haptics';
import { Image, KeyboardAvoidingView, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { askGuide, careLine } from './ai';
import { COMPANIONS } from './lore';
import { plain, Rich, type PicKind } from './pics';
import { useApp, useTr } from './store';
import { C, F, TONE, themed } from './theme';
import { useTarget, useTour, type Step } from './tour';
import { Btn, Raised } from './ui';

/**
 * Guidance, part two (tour.tsx is the engine). For every main page: what it is in one line, a short tour in the
 * companion's voice (pointing at real elements, with small pictures), and the questions people actually ask.
 * The help button in the bottom-right corner opens all of it for the page you are on: watch the guide again, read a
 * common question, or ask the companion in your own words (AI when the server is reachable, the written answers
 * otherwise). Nothing here is forced: every tour can be skipped, and the button can be switched off.
 */
type W = [string, string];
export type PageKey = 'home' | 'start' | 'plan' | 'data' | 'me' | 'island' | 'explore' | 'chat' | 'growth' | 'memory' | 'friends';
export type Guide = { path: string; title: W; about: W; pic?: PicKind; steps: () => Step[]; faq: { q: W; a: W }[] };

const st = (target: string | undefined, zh: string, en: string, pic?: PicKind): Step => ({ target, zh, en, pic });

export const GUIDES: Record<PageKey, Guide> = {
  home: {
    path: '/', title: ['伙伴', 'Companion'], pic: 'awake',
    about: ['我们见面的地方：我想对你说的话、今天的小目标，还有去其他地方的入口。', 'Where we meet: what I want to tell you, today’s small goal, and the ways to everything else.'],
    steps: () => {
      const s = useApp.getState();
      const n = COMPANIONS[s.active].name;
      return [
        st('stage', `我是${n[0]}。**戳戳我、长按摸摸头**都会有反应；你动起来，我也会跟着成长。`, `I am ${n[1]}. **Tap me or press and hold to stroke my head**; as you move, I grow.`),
        st('roster', '这一排是已经回到你身边的伙伴，**点一下就换一个来陪你**。还有谁走散了，以后在路上慢慢遇见。', 'These are the companions already back with you; **tap one to switch**. Who else is out there, you will find along the way.'),
        st('card', '这里是我想对你说的话和**今天的小目标**。目标很小，**做到一点就算**。', 'This is what I want to tell you, and **today’s small goal**. Small on purpose: **a little counts**.'),
        st('tab-start', '想动的时候**按中间这个**。我只给你**两三个**现在合适的选择，也可以直接自由计时。', 'When you feel like moving, **press the middle button**. I offer just **two or three options** that fit right now.'),
        ...(s.features.explore ? [st('explore', '今日发现：**顺路**就能遇到走散伙伴的踪迹。不用专门跑，**路过就算**。', 'Today’s find: traces of lost companions **along your usual way**. **No detours needed**.', 'trace')] : []),
        ...(s.features.home ? [st('home', '**运动会变成 Spark**。到家园的**营火**用 Spark 换材料，把小岛一点点建起来。家园在「我的」里也能找到。', '**Moving turns into Spark**. Trade it at the island **campfire** for materials and build the island. Home is also under Me.', 'spark')] : []),
        st('grow', '这里能看到我对你了解了多少。我会**先猜，再问你对不对**，**你点头了才算数**。', 'Here you see how well I know you. **I guess first, then ask you**; **only your yes counts**.', 'growth'),
        st('memory', '我记住的事都在这里，哪条不对就**让我忘掉**。改提醒方式之前，我都会**先问你**。', 'Everything I keep is here; **make me forget** anything that is wrong. I **always ask** before changing how I nudge.'),
        st('watch', '戴着手表的话，提醒、计时和我的回应都会**同步到手表上**。', 'With the watch on, nudges, the timer and my replies show up **on your wrist too**.', 'watch'),
        st('help', '以后哪里不明白，点**右下角这个小图标**：可以重看这一页的引导、看常见问题，或者**直接问我**。', 'Whenever something is unclear, tap **this little icon**: replay this page’s guide, read common questions, or **just ask me**.', 'help'),
      ];
    },
    faq: [
      { q: ['能和伙伴怎么互动？', 'How can I play with my companion?'], a: ['**点一下**会回应，点太多次会生气；**长按**是摸头；**按住左右拖**能把它拎起来；**连点两下**它会表演一个小动作；放着不管它会打哈欠，再久一点就趴下睡了。小雾还会**跟着你的手指转头**，碰尾巴会吓一跳。', '**Tap** for a reaction (too many and it gets cross); **press and hold** to stroke its head; **hold and drag sideways** to pick it up; **double tap** for a trick; leave it alone and it yawns, then naps. Kiri also **turns her head toward your finger**, and jumps if you touch her tail.'] },
      { q: ['觉醒是什么？', 'What is awakening?'], a: ['一开始陪你的是借着走散伙伴样子的 Lumi。每天动一动，或者回答一次提醒，觉醒就亮一格，**一天最多一格**。**亮满 7 格**，借来的样子就变成真正的守护者回来。', 'At first Lumi walks with you in a lost companion’s shape. Move a little or answer one nudge and awakening gains a dot, **at most one a day**. **At 7** the borrowed shape becomes the real guardian.'] },
      { q: ['羁绊怎么涨？', 'How does bond grow?'], a: ['一起运动的分钟数、聊天、戳戳我都会涨，聊天和戳**每天各算前 5 次**。羁绊代表我们在一起的时间。', 'Minutes moved together, chats and taps all count; chats and taps count for **the first 5 a day each**. Bond is our time together.'] },
      { q: ['小目标没做到会怎样？', 'What if I miss the small goal?'], a: ['**什么都不会发生**。没有连续打卡，也不会扣任何东西。目标故意定得很小，做一点就算。', '**Nothing happens**. There are no streaks and nothing is taken away. The goal is small on purpose; a little counts.'] },
      { q: ['「记一笔」是做什么的？', 'What is Log for?'], a: ['没开计时也动了的话，**点「记一笔」补上**。它和计时完成的一次运动一样：得到 Spark，算进今天，觉醒也会亮。', 'If you moved without the timer, **add it with Log**. It counts like a timed session: Spark, today’s minutes and awakening.'] },
      { q: ['怎么换一个伙伴陪我？', 'How do I switch companion?'], a: ['点**最上面那排头像**。已经回来的伙伴点一下就换；还没回来的，点开能看到找回它的线索。', 'Tap **the row of faces at the top**. Companions who are back switch at once; for the others you see the hint for finding them.'] },
    ],
  },
  start: {
    path: '/start', title: ['开始运动', 'Start moving'], pic: 'spark',
    about: ['想动的时候来这里。我只挑两三个现在合适的，点了就开始。', 'Come here when you feel like moving. I pick two or three that fit right now; tap one and we go.'],
    steps: () => [
      st('start.opts', '我按现在的时间、你的习惯和身体情况，**只挑两三个**。**第一个是我最推荐的**，每个下面都写着为什么。', 'I pick **only two or three** by the time of day, your habits and your body. **The first is my top pick**, and each says why.'),
      st('start.free', '都不想做？那就**自由计时**，想停就停，**一样算数**。', 'None of them? Use the **free timer** and stop whenever you like. It **counts just the same**.'),
      st(undefined, '开始以后我全程陪着。戴着手表的话，**手表上也能暂停和结束**，两边是同步的。', 'I stay with you the whole time. With the watch on you can **pause and finish there too**; both stay in sync.', 'watch'),
      st(undefined, '结束后，这份力气会**变成 Spark**，我们的羁绊也会涨一点。**提前结束也照样算**。', 'Afterwards the effort **becomes Spark** and our bond grows a little. **Stopping early still counts**.', 'spark'),
    ],
    faq: [
      { q: ['为什么只有两三个选项？', 'Why only two or three options?'], a: ['从一长串里挑本身就很累。我按现在的时间、你平常的习惯和你说过的身体情况先筛一遍，你只要挑一个顺手的。', 'Choosing from a long list is tiring in itself. I filter by the time, your habits and what you told me about your body, so you just pick what feels easy.'] },
      { q: ['中途想停可以吗？', 'Can I stop halfway?'], a: ['可以，**随时结束**。已经动的时间照样算，Spark 也照样给。', 'Yes, **finish any time**. The minutes you did still count and you still get Spark.'] },
      { q: ['手表上也能控制吗？', 'Can I control it from the watch?'], a: ['能。在手表上暂停、继续、结束，手机会同步；反过来也一样。', 'Yes. Pause, resume and finish on the watch and the phone follows, and the other way round.'] },
      { q: ['运动时手表说「附近有东西」是什么？', 'What is “something nearby” during a session?'], a: ['动了几分钟后，手表偶尔会感应到附近有东西在发光。举起手机，就能在镜头里找到材料，有时还有被封印的踪迹。**一天最多一次**，不找也没关系。', 'A few minutes in, the watch may sense something glowing nearby. Lift the phone to find materials through the camera, sometimes a sealed trace. **At most once a day**, and you can ignore it.'] },
    ],
  },
  plan: {
    path: '/plan', title: ['计划', 'Plan'],
    about: ['这一周的轻量安排。哪天不合适就改，不用解释。', 'A light plan for the week. Change any day that does not suit you; no explanation needed.'],
    steps: () => [
      st('plan.week', '这是这一周的安排，一格是一天。**休息日也是计划的一部分**。', 'This is the week, one cell a day. **Rest days are part of the plan**.'),
      st('plan.next', '下一次活动在这里。下面三个按钮是**缩短、推迟和今天休息**，不合适就改。', 'The next activity is here. The three buttons below **shorten it, postpone it, or rest today**.'),
      st(undefined, '想整周重排，就在聊天里跟我说「**帮我排下周计划**」。', 'To rearrange the whole week, tell me in chat: **plan next week for me**.', 'ask'),
    ],
    faq: [
      { q: ['计划是谁排的？', 'Who makes the plan?'], a: ['两种都行。「**我自己排**」是点某一天自己定；「**伙伴帮我排**」是我看你最近的运动、你方便的时间和天气排一份，**你点采用才算数**，之后也能改。', 'Either. **I plan it**: tap a day and decide. **Companion plans it**: I propose a week from your recent activity, the time that suits you and the forecast; **nothing counts until you accept**, and you can still change it.'] },
      { q: ['食谱在哪？', 'Where are the recipes?'], a: ['计划页最上面切到「**食谱**」。我可以推荐今天三餐，也会照你写的忌口来，**不吃的东西不会出现**。这只是家常搭配建议，不能代替医生。', 'Switch to **Recipes** at the top of the plan page. I can suggest three meals for today and follow what you avoid; **those things never appear**. Home-meal ideas only, not a replacement for a doctor.'] },
      { q: ['计划是怎么排出来的？', 'How is the plan made?'], a: ['我看你平常在什么时段动、一次动多久，再避开你说过不方便的时候。忙的那天只留很短的一项。', 'I look at when you usually move and for how long, and avoid the times you said are bad. A busy day keeps only something short.'] },
      { q: ['没按计划做会怎样？', 'What if I do not follow it?'], a: ['不会怎样。计划**只是建议**，没有打卡，也没有惩罚。', 'Nothing. The plan is **a suggestion**: no check-ins, no penalties.'] },
    ],
  },
  data: {
    path: '/data', title: ['数据', 'Data'],
    about: ['你动了多少。只和你自己比，不排名。', 'How much you moved. Only compared with yourself, never ranked.'],
    steps: () => [
      st('data.week', '这 7 天动了多久、动了几次，都来自你自己的记录。**休息也算在好的那一栏里**。点卡片能看每天的变化。', 'Minutes and sessions over the last 7 days, from your own records. **Rest counts as a good thing**. Tap a tile for the day-by-day view.'),
      st('data.chart', '每天活动了多少分钟，点柱子看当天。数字只是参考，**你的感受更重要**。', 'Minutes moved each day; tap a bar for that day. Numbers are only a hint; **how you feel matters more**.'),
      st(undefined, '想听我解读，就到聊天里问「**分析一下我这周**」。', 'Want me to explain it? Ask in chat: **how was my week**.', 'ask'),
    ],
    faq: [
      { q: ['这些数据会上传吗？', 'Is this data uploaded?'], a: ['你的行为记录和我记住的事**只存在这台手机上**。注册账号后，云端只保存进度（伙伴、Spark、材料、羁绊、运动记录、故事进度），方便换手机时取回。', 'Your behaviour log and my memories **stay on this phone**. With an account, only progress (companions, Spark, materials, bond, sessions, story) is saved to the cloud so you can restore it.'] },
      { q: ['为什么没有排行榜？', 'Why is there no leaderboard?'], a: ['和别人比容易让人不想动。这里**只和你自己比**，而且少了也没关系。', 'Comparing with others often makes people stop. Here you are **only compared with yourself**, and less is fine too.'] },
    ],
  },
  me: {
    path: '/me', title: ['我的', 'Me'],
    about: ['账号、家园入口、伙伴图鉴，还有各种开关。', 'Your account, the way to the island, the companion book and the switches.'],
    steps: () => [
      st('me.hero', '这是你和现在陪着你的伙伴。点进去可以**注册账号**，把进度**存到云端**。', 'This is you and your current companion. Tap to **sign up** and **save your progress to the cloud**.'),
      st('me.island', '**家园从这里进**。运动攒的 Spark 在**营火**边换材料。', '**The island is through here**. Trade the Spark you earned at the **campfire**.', 'spark'),
      st('me.book', '**伙伴图鉴**：每个伙伴的来历、性格和故事。没找回的只有一个影子。', '**The companion book**: where each one comes from, their nature and story. The lost ones are only a shadow.'),
      st('me.switch', '不想要探索或家园？在这里**一键关掉**，**随时能再打开**。', 'Do not want exploring or the island? **Switch them off here**; you can **turn them back on any time**.'),
      st('me.guide', '所有引导都收在这里，**想重看哪一页都可以**，也能把右下角的我关掉。', 'Every guide lives here: **replay any page**, or switch the corner button off.'),
    ],
    faq: [
      { q: ['游客和注册有什么区别？', 'Guest or account: what is the difference?'], a: ['游客的数据**只在这台手机上**。注册后进度会存到云端，重装或换手机时**登录就能取回**，还能加好友。', 'A guest’s data **stays on this phone**. With an account your progress is saved, **can be restored** after reinstalling, and you can add friends.'] },
      { q: ['关掉探索或家园会丢东西吗？', 'Do I lose anything by switching them off?'], a: ['不会。关掉**只是不再显示**，Spark 和进度都帮你留着。', 'No. They are **only hidden**; your Spark and progress are kept.'] },
      { q: ['怎么换语言？', 'How do I change language?'], a: ['在这一页下面**点「语言」**，在中文和英文之间切换。', '**Tap Language** further down this page to switch between Chinese and English.'] },
    ],
  },
  island: {
    path: '/home', title: ['家园', 'Home island'], pic: 'spark',
    about: ['找回的伙伴住的小岛。用运动攒的 Spark 换材料，一点点建起来。', 'The island where found companions live. Trade Spark from moving for materials and build it bit by bit.'],
    steps: () => [
      st(undefined, '家园是这样运转的：你运动，**得到 Spark**；在营火用 Spark **换木材和石头**；材料用来**盖房子、装扮小岛**。', 'How the island works: **moving earns Spark**; at the campfire Spark becomes **wood and stone**; materials **build houses and decorations**.', 'spark'),
      st('island.trade', '**营火兑换**在这里。每次都写清楚**花多少、得到什么**。', 'The **campfire trade** is here. Every trade shows **what it costs and what you get**.'),
      st(undefined, '找回的伙伴**有了房子就会搬来**。还可以带着伙伴去**朋友的小岛串门**，给对方打气，或者留一份材料。', 'A found companion **moves in once they have a house**. You can also **visit a friend’s island** with your companion, cheer them on or leave a material.'),
    ],
    faq: [
      { q: ['Spark 是什么？怎么得到？', 'What is Spark and how do I get it?'], a: ['Spark 是你运动时收集到的以太。计时运动、记一笔、路上的感应都会给。**大约一分钟一点，一次最多 20 点**。', 'Spark is the aether you gather by moving: timed sessions, logged activity and finds on the way. **About one a minute, up to 20 a session**.'] },
      { q: ['伙伴怎么搬到岛上？', 'How does a companion move in?'], a: ['先找回它（**集齐 3 缕踪迹**），再给它**盖一座房子**，它就会搬来。', 'Find them first (**three traces**), then **build them a house** and they move in.'] },
      { q: ['我不想玩家园可以吗？', 'Can I skip the island?'], a: ['可以。在「我的」里**把家园关掉**，Spark 会先帮你存着。', 'Yes. **Switch the island off** under Me; your Spark is kept for later.'] },
    ],
  },
  explore: {
    path: '/explore', title: ['今日发现', 'Today’s find'], pic: 'trace',
    about: ['走散的伙伴在你常走的路上留下踪迹。顺路捡，一天最多一缕，不过期。', 'Lost companions leave traces on your usual way. Pick them up in passing: at most one a day, never expiring.'],
    steps: () => [
      st(undefined, '走散的伙伴会在你平常经过的地方留下踪迹。每一缕是一小段故事，**集齐 3 缕，它就回来了**。', 'Lost companions leave traces where you already go. Each is a short chapter; **three bring the companion back**.', 'trace'),
      st('explore.trace', '这是**今天这一缕**。下面写着**为什么是这样安排的**：按你平常走的时长和时段来的。', 'This is **today’s trace**. Below it says **why it is set this way**: your usual duration and time of day.'),
      st(undefined, '可以现在就去，也可以说**今天不了**。不专门去也行，今天哪次走够时间，就会**顺路捡到**。', 'Go now, or say **not today**. No need to go on purpose: any walk long enough today **picks it up**.', 'nudge'),
    ],
    faq: [
      { q: ['今天没去会过期吗？', 'Does it expire if I skip today?'], a: ['不会。**踪迹不过期**，说「今天不了」也没有任何代价。', 'No. **Traces never expire**, and saying not today costs nothing.'] },
      { q: ['一定要去指定的地方吗？', 'Must I go to an exact place?'], a: ['不用。地图只是一张藏宝图，实际上**只看你走了多久**。平常走够时间，就算顺路捡到。', 'No. The map is only a treasure map; **what counts is how long you walk**. A usual walk of that length finds it.'] },
      { q: ['一天能找几缕？', 'How many a day?'], a: ['**最多一缕**。故事是慢慢读的，不用赶。', '**One at most**. The story is meant to be read slowly.'] },
    ],
  },
  chat: {
    path: '/chat', title: ['聊天', 'Chat'], pic: 'ask',
    about: ['随便聊，或者直接问我你的运动情况。你说过的喜好和身体情况我会记下来。', 'Chat about anything, or ask about your activity. I remember the likes and body limits you mention.'],
    steps: () => [
      st(undefined, '可以和我随便聊，也可以**直接问**：这周动得怎么样、**帮我排下周计划**、我有点累。', 'Chat about anything, or **ask straight out**: **how was my week**, plan next week, I am a bit tired.', 'ask'),
      st('chat.quick', '不知道说什么，就点这几个**快捷问题**。', 'Not sure what to say? Tap one of these **quick questions**.'),
      st(undefined, '你提到的喜好、固定安排和身体情况，**我会记下来**，以后的建议会照顾到。记下的每一条都能在「我记得的事」里**删掉**。', '**I note** the likes, routines and body limits you mention and respect them later. Every note **can be deleted** under What I remember.'),
      st(undefined, '右上角的 AI 亮着，说明我在用**智能回复**；连不上的时候我也会用准备好的话回答你。身体不舒服的紧急情况，我会直接请你**休息并联系身边的人**。', 'AI at the top right means **smart replies are on**; offline I still answer with prepared lines. For urgent body trouble I will simply ask you to **rest and contact someone**.'),
    ],
    faq: [
      { q: ['伙伴被聊天框挡住了？', 'The chat covers my companion?'], a: ['**按住聊天框最上面那条边上下拖**，就能调它的高度。往下拖伙伴更大，往上拖聊天记录更多，下次进来还是你调好的样子。', '**Drag the top edge of the chat panel** up or down to resize it. Lower gives the companion more room, higher shows more of the chat; it stays the way you left it.'] },
      { q: ['聊天内容会被保存吗？', 'Are chats stored?'], a: ['聊天记录**只在这台手机上**。只有你明确说过的长期信息（喜好、固定安排、身体情况）会变成一条记忆，而且**可以删**。', 'The conversation **stays on this phone**. Only lasting things you clearly said (likes, routine, body limits) become a memory, and **you can delete them**.'] },
      { q: ['伙伴会给医疗建议吗？', 'Does it give medical advice?'], a: ['不会。我**不做诊断**，不推荐药物，也不定体重和热量目标。持续的疼痛**请找专业的人看**。', 'No. I **do not diagnose**, suggest medicine or set weight or calorie targets. For lasting pain **please see a professional**.'] },
      { q: ['为什么它说话的方式会变？', 'Why does its tone change?'], a: ['我们**越熟，我说话越放得开**。成长阶段从初识到知己，每个阶段我的语气都不太一样。', 'The better we know each other, **the more open I am**. From new to kindred, my tone differs at each stage.'] },
    ],
  },
  growth: {
    path: '/growth', title: ['伙伴成长', 'Companion growth'], pic: 'growth',
    about: ['我靠“懂你”长大：先猜，你确认，之后每天再猜一次你的今天。', 'I grow by understanding you: I guess, you confirm, and then I guess your day once a day.'],
    steps: () => [
      st(undefined, '我不是靠被戳长大的。我看你的习惯，**先猜，再问你对不对**；**你点头了才算数**。', 'I do not grow by being tapped. I watch your habits, guess, and ask; **only your yes counts**.', 'growth'),
      st('growth.stage', '我们现在处在**哪个阶段**。从初识到知己**一共四个**。', '**The stage we are at**. **There are four**, from new to kindred.'),
      st('growth.lines', '三条线一起决定阶段：**羁绊**是在一起的时间，**了解**是你确认过的事，**默契**是我每天猜你猜得准不准。你休息的日子不算我猜错。', 'Three lines decide the stage: **bond** is time together, **understanding** is what you confirmed, **in tune** is how well I guess your day. Your rest days never count against me.'),
      st('growth.facets', '这些是我对你的了解。**黄色的是我的猜想**，下面写着依据，点「对」或「不对」；确认过的随时可以**让我忘掉**。', 'This is what I know about you. **Yellow ones are my guesses**, each with its evidence: tap yes or no. Anything confirmed can be **forgotten any time**.'),
    ],
    faq: [
      { q: ['它是怎么猜的？', 'How does it guess?'], a: ['**只看这台手机上的记录**：你什么时候动、动多久、哪些提醒被推掉。每条猜想下面都写着依据的数字。', '**Only from the log on this phone**: when you move, for how long, which nudges you put off. Each guess shows the numbers behind it.'] },
      { q: ['猜错了会怎样？', 'What if a guess is wrong?'], a: ['**点「不对」**，我会认错，这条就不再猜了。猜错**不扣任何东西**。', '**Tap No**. I admit it and stop guessing that. **Nothing is taken away**.'] },
      { q: ['怎样升到下一个阶段？', 'How do I reach the next stage?'], a: ['页面上「**离下一阶段还差**」会列出来：羁绊等级、了解的格数、默契的比例。光靠戳和聊升不上去，得真的一起生活过。', 'The card “**still needed**” lists it: bond level, things known and in-tune rate. Taps and chats alone are not enough.'] },
      { q: ['身体情况它会猜吗？', 'Does it guess about my body?'], a: ['不会。身体和生活上的事，我**只从你自己说的话里知道**，不从行为里推断。', 'No. Body and life facts **only come from what you tell me**, never inferred from behaviour.'] },
    ],
  },
  memory: {
    path: '/memory', title: ['我记得的事', 'What I remember'], pic: 'nudge',
    about: ['我的“脑子”：注意到什么、记住了什么、为什么这个时候来找你。任何一条都能忘掉。', 'My mind: what I noticed, what I keep, and why I reach out when I do. Anything can be forgotten.'],
    steps: () => [
      st('memory.next', '下一次我打算**什么时候来找你，以及原因**。可以**预演**一下这条提醒。', '**When I plan to come next, and why**. You can **preview** that nudge.'),
      st(undefined, '提醒来的时候有**三个回答，都算数**。我会从你的回答里学：比如你常在上午推掉，我会**先问你**，再决定上午不来。', 'A nudge has **three answers and all count**. I learn from them: if you keep putting off mornings, **I ask first**, then stop coming in the morning.', 'nudge'),
      st('memory.kept', '我记住的每一条都写着**是从哪里来的**。不对或者不想让我记，**点「忘掉」**。', 'Everything I keep says **where it came from**. If it is wrong or you would rather I did not, **tap Forget**.'),
      st('memory.busy', '忙的时候开**忙碌模式**，我就先不来。深夜 **23 点到早上 7 点**我本来也不会打扰。', 'Turn on **busy mode** and I stay away. I never disturb you **between 23:00 and 7:00** anyway.'),
    ],
    faq: [
      { q: ['提醒太多了怎么办？', 'Too many nudges?'], a: ['到「伙伴成长」里把“提醒多少合适”**选成少一点**；或者连续两次说「今天不了」，我会问你要不要**每天最多来一次**。', 'Under Companion growth set “how often to nudge” **to Less**; or say not today twice and I will offer to come **at most once a day**.'] },
      { q: ['它什么时候不会打扰我？', 'When does it stay quiet?'], a: ['深夜 **23 点到 7 点**、忙碌模式开着、你今天已经说过「不了」，或者你同意过某个时段不提醒的时候。', '**Between 23:00 and 7:00**, in busy mode, after you said not today, and in any part of the day you asked me to keep quiet.'] },
      { q: ['忘掉以后还会再问吗？', 'Will it ask again after I make it forget?'], a: ['**7 天内不会**。之后如果同样的规律又出现，我可能会再问一次。', '**Not within 7 days**. After that, if the same pattern shows again, I may ask once more.'] },
    ],
  },
  friends: {
    path: '/friends', title: ['好友', 'Friends'],
    about: ['用好友码加朋友，互相打气、去对方的小岛串门。不排名。', 'Add friends by code, cheer each other on and visit islands. No ranking.'],
    steps: () => [
      st(undefined, '注册后你会有一个 **6 位的好友码**。把它发给朋友，或者输入朋友的码，就能加上。', 'With an account you get a **6-character friend code**. Share it, or enter a friend’s code, to connect.'),
      st(undefined, '可以**给朋友打气**，带着伙伴去对方的小岛看看，或者**送一份材料**。朋友做的事会由我转告你。', '**Cheer a friend**, visit their island with your companion, or **leave a material**. I pass on what friends did.'),
    ],
    faq: [
      { q: ['朋友能看到我的什么？', 'What can friends see?'], a: ['**只有一张小卡片**：昵称、陪着你的伙伴、羁绊等级、最近动了多少分钟和小岛的样子。我记住的事和你的行为记录**不会给任何人看**。', '**Only a small card**: nickname, your companion, bond level, recent minutes and how your island looks. My memories and your behaviour log are **shown to no one**.'] },
      { q: ['加好友需要联网吗？', 'Do friends need a connection?'], a: ['**需要连上服务器**。连不上的时候，其他功能照常能用。', 'Yes, **the server must be reachable**. Everything else works without it.'] },
    ],
  },
};

export const GUIDE_ORDER: PageKey[] = ['home', 'start', 'explore', 'island', 'growth', 'memory', 'chat', 'plan', 'data', 'me', 'friends'];

/** Which guide belongs to the screen on show (undefined: no help button there). */
export function pageOf(path: string): PageKey | undefined {
  return GUIDE_ORDER.find((k) => GUIDES[k].path === path);
}

/** Open a page (unless it is the one on show) and play its tour once the page has settled. */
export function playGuide(key: PageKey, start: (s: Step[], k?: string) => void, from?: string) {
  const g = GUIDES[key];
  if (from !== g.path) router.navigate(g.path as never);
  setTimeout(() => start(g.steps(), key), from === g.path ? 300 : 900);
}

// ---- Answers without the AI: the closest written answer ---------------------------------------------------------------

const grams = (t: string) => {
  const x = plain(t).toLowerCase().replace(/[\s，。？！、,.?!「」“”"']/g, '');
  const out = new Set<string>();
  for (let i = 0; i < x.length - 1; i++) out.add(x.slice(i, i + 2));
  return out;
};

/** The written answer whose question (and answer) shares most with what was asked; the current page counts more. */
export function localAnswer(q: string, page: PageKey | undefined, L: 0 | 1): string | undefined {
  const want = grams(q);
  if (want.size === 0) return undefined;
  let best: { s: number; a: string } | undefined;
  for (const k of GUIDE_ORDER) {
    for (const f of GUIDES[k].faq) {
      const qs = grams(f.q[L]); const as = grams(f.a[L]);
      let s = 0;
      want.forEach((g) => { if (qs.has(g)) s += 2; else if (as.has(g)) s += 1; });
      if (k === page) s *= 1.5;
      if (!best || s > best.s) best = { s, a: f.a[L] };
    }
  }
  return best && best.s >= 3 ? best.a : undefined;
}

/** The whole manual in one string, for the AI to answer from (ai.ts askGuide). */
export function manual(L: 0 | 1): string {
  return GUIDE_ORDER.map((k) => {
    const g = GUIDES[k];
    return plain(`## ${g.title[L]}\n${g.about[L]}\n${g.steps().map((x) => '- ' + (L === 0 ? x.zh : x.en)).join('\n')}\n${g.faq.map((f) => `Q: ${f.q[L]}\nA: ${f.a[L]}`).join('\n')}`);
  }).join('\n\n');
}

// ---- The help button and its sheet ----------------------------------------------------------------------------------

const TABS = ['/', '/plan', '/start', '/data', '/me'];

/** Mounted once at the root: the companion's face with a "?" in the corner of every page that has a guide. */
const DOT = 56;
export function HelpDot() {
  const tr = useTr();
  const ins = useSafeAreaInsets();
  const path = usePathname();
  const tour = useTour();
  const awakened = useApp((s) => s.awakened);
  const off = useApp((s) => s.helpOff);
  const active = useApp((s) => s.active);
  const page = pageOf(path);
  const fresh = useApp((s) => (page ? !(s.tips[`g:${page}`] || (page === 'home' && s.tourDone)) : false));
  const [open, setOpen] = useState(false);
  const [quiet, setQuiet] = useState<string | undefined>(); // the page whose invitation has already faded
  const t = useTarget('help');
  const bob = useSharedValue(0);
  useEffect(() => {
    bob.set(fresh ? withRepeat(withSequence(withTiming(-5, { duration: 500 }), withTiming(0, { duration: 500 })), 3, false) : withTiming(0));
    if (!fresh || !page) return;
    const id = setTimeout(() => setQuiet(page), 9000);
    return () => clearTimeout(id);
  }, [fresh, page, bob]);
  // Hold the button, then drag it anywhere; it settles on the nearer side edge and stays there (store: helpPos).
  const { width: W, height: H } = useWindowDimensions();
  const pos = useApp((s) => s.helpPos);
  const tx = useSharedValue(pos?.x ?? 0), ty = useSharedValue(pos?.y ?? 0), grab = useSharedValue(0);
  const top = page === 'chat' || page === 'island'; // the bottom-right corner of the chat is the Send button; on the island the panels fill the bottom
  const base = (TABS.includes(path) ? 92 : 18) + Math.max(ins.bottom, 8);
  const lim = useRef({ W, H, base, top: ins.top });
  useEffect(() => { lim.current = { W, H, base, top: ins.top }; });
  const drag = useRef({ armed: false, moved: false, timer: undefined as ReturnType<typeof setTimeout> | undefined, x0: 0, y0: 0 });
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    const d = drag.current;
    const end = () => {
      clearTimeout(d.timer);
      if (d.moved) {
        const { W: w } = lim.current;
        const x = tx.get() < -(w - 28 - DOT) / 2 ? -(w - 28 - DOT) : 0;
        tx.set(withSpring(x, { damping: 18 }));
        useApp.getState().set({ helpPos: { x, y: ty.get() } });
      }
      grab.set(withTiming(0, { duration: 150 }));
      setTimeout(() => { d.armed = false; d.moved = false; }, 0);
    };
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: () => {
        d.armed = false; d.moved = false;
        clearTimeout(d.timer);
        d.timer = setTimeout(() => { d.armed = true; grab.set(withTiming(1, { duration: 120 })); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); }, 350);
        return false;
      },
      onMoveShouldSetPanResponderCapture: (_, g) => {
        if (!d.armed && Math.abs(g.dx) + Math.abs(g.dy) > 10) clearTimeout(d.timer);
        return d.armed;
      },
      onPanResponderGrant: () => { d.x0 = tx.get(); d.y0 = ty.get(); },
      onPanResponderMove: (_, g) => {
        const { W: w, H: h, base: b, top: tp } = lim.current;
        d.moved = true;
        tx.set(Math.min(0, Math.max(-(w - 28 - DOT), d.x0 + g.dx)));
        ty.set(Math.min(0, Math.max(-(h - b - DOT - tp - 70), d.y0 + g.dy)));
      },
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
      onPanResponderTerminationRequest: () => false,
    });
  });
  const lift = useAnimatedStyle(() => ({ transform: [{ translateX: top ? 0 : tx.get() }, { translateY: bob.get() + (top ? 0 : ty.get()) }, { scale: 1 + grab.get() * 0.14 }] }));

  if (!awakened || off || !page) return null;
  const place = page === 'island' ? { top: ins.top + 66, left: 14 } : top ? { top: ins.top + 6, right: 74 } : { bottom: base, right: 14 };
  const onRight = !pos || pos.x > -40;
  // The first-run tour on the companion page plays by itself; every other page only invites.
  const invite = fresh && !top && onRight && !tour.active && quiet !== page && page !== 'home';
  return (
    <>
      <Animated.View style={[s.dotWrap, place, lift]} pointerEvents={tour.active ? 'none' : 'box-none'}>
        {invite ? (
          <Animated.View key={page} entering={FadeIn.delay(700)}>
            <Pressable style={s.tipBubble} onPress={() => playGuide(page, tour.start, path)}>
              <Text style={[F.small, { color: C.ink, fontWeight: '700' }]}>{tr('第一次来这页？我带你看一圈', 'New here? Let me show you around')}</Text>
            </Pressable>
          </Animated.View>
        ) : null}
        <View {...t} {...(top ? {} : pan.panHandlers)} onTouchEnd={() => { clearTimeout(drag.current.timer); if (drag.current.armed && !drag.current.moved) { grab.set(withTiming(0, { duration: 150 })); setTimeout(() => { drag.current.armed = false; }, 0); } }}>
          <Raised bg={C.card} edge={TONE.yellow.deep} radius={top ? 18 : 26} depth={4} shine={false} onPress={() => { if (!drag.current.armed) setOpen(true); }} face={top ? s.dotTop : s.dot}>
            <Image source={COMPANIONS[active].avatar} style={top ? s.dotAvaTop : s.dotAva} />
          </Raised>
          <View pointerEvents="none" style={[s.q, fresh && { backgroundColor: C.tag }]}><Text style={[s.qText, fresh && { color: C.ink }]}>?</Text></View>
        </View>
      </Animated.View>
      {open ? <HelpSheet page={page} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function HelpSheet({ page, onClose }: { page: PageKey; onClose: () => void }) {
  const tr = useTr();
  const ins = useSafeAreaInsets();
  const tour = useTour();
  const lang = useApp((x) => x.lang);
  const active = useApp((x) => x.active);
  const L = lang === 'zh' ? 0 : 1;
  const c = COMPANIONS[active];
  const g = GUIDES[page];
  const [openQ, setOpenQ] = useState<number | undefined>();
  const [text, setText] = useState('');
  const [asked, setAsked] = useState<{ q: string; a?: string; ai?: boolean } | undefined>();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);

  const ask = async () => {
    const q = text.trim();
    if (!q || (asked && !asked.a)) return;
    setText(''); setOpenQ(undefined); setAsked({ q });
    const care = careLine(q, L === 0);
    if (care) return setAsked({ q, a: care });
    const ai = await askGuide(active, g.title[1], q, L === 0, manual(L));
    if (ai) return setAsked({ q, a: ai, ai: true });
    setAsked({ q, a: localAnswer(q, page, L) ?? tr('这个我现在答不上来（智能回复没连上）。可以看看上面的常见问题，或者到「全部引导」里找找。', 'I cannot answer that right now (smart replies are offline). Try the common questions above, or look under All guides.') });
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Pressable style={s.shade} onPress={onClose} />
        <Animated.View entering={FadeInDown.duration(260)} style={[s.sheet, { paddingBottom: Math.max(ins.bottom, 12) + 8 }]}>
          <View style={s.grab} />
          <ScrollView ref={list} onContentSizeChange={() => { if (asked) list.current?.scrollToEnd({ animated: true }); }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 4 }} showsVerticalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Image source={c.avatar} style={s.ava} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[F.small, { color: C.leaf, fontWeight: '800' }]}>{c.name[L]} · {tr(`这一页是「${g.title[0]}」`, `This page: ${g.title[1]}`)}</Text>
                <Text style={F.body}>{g.about[L]}</Text>
              </View>
            </View>
            <Btn small label={tr(`看这一页的引导（${g.steps().length} 步，随时能跳过）`, `Play this page’s guide (${g.steps().length} steps, skip any time)`)} tone="yellow"
              onPress={() => { onClose(); playGuide(page, tour.start, g.path); }} />

            <Text style={s.h}>{tr('常见问题', 'Common questions')}</Text>
            {g.faq.map((f, i) => (
              <Pressable key={i} onPress={() => { setOpenQ(openQ === i ? undefined : i); }} style={[s.faq, openQ === i && { backgroundColor: C.leafPale, borderColor: C.leafLine }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={[F.body, { flex: 1, fontWeight: '700' }]}>{f.q[L]}</Text>
                  <Text style={{ color: C.leaf, fontWeight: '800', fontSize: 16 }}>{openQ === i ? '–' : '+'}</Text>
                </View>
                {openQ === i ? <Animated.View entering={FadeIn}><Rich style={[F.body, { marginTop: 6 }]} text={f.a[L]} /></Animated.View> : null}
              </Pressable>
            ))}

            <Text style={s.h}>{tr(`直接问${c.name[0]}`, `Ask ${c.name[1]}`)}</Text>
            {asked ? (
              <View style={{ gap: 6 }}>
                <View style={s.mine}><Text style={[F.body, { color: C.white }]}>{asked.q}</Text></View>
                <View style={s.theirs}>
                  <Rich style={F.body} text={asked.a ?? tr(`${c.name[0]}在想……`, `${c.name[1]} is thinking…`)} />
                  {asked.ai ? <Text style={[F.small, { marginTop: 4 }]}>{tr('智能回复，只依据 App 自己的引导内容', 'Smart reply, based only on the app’s own guides')}</Text> : null}
                </View>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TextInput value={text} onChangeText={setText} placeholder={tr('比如：Spark 有什么用？', 'e.g. What is Spark for?')} placeholderTextColor={C.inkMute}
                style={s.input} onSubmitEditing={ask} returnKeyType="send" />
              <Raised onPress={ask} bg={C.leafBtn} edge={TONE.yellow.deep} radius={14} depth={4} face={s.send}><Text style={s.sendText}>{tr('问', 'Ask')}</Text></Raised>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
              <Pressable hitSlop={8} onPress={() => { onClose(); router.push('/guide'); }}><Text style={s.link}>{tr('全部引导 ›', 'All guides ›')}</Text></Pressable>
              <Pressable hitSlop={8} onPress={onClose}><Text style={[s.link, { color: C.inkSoft }]}>{tr('关闭', 'Close')}</Text></Pressable>
            </View>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = themed(() => StyleSheet.create({
  dotWrap: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  dotTop: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  dotAva: { width: 48, height: 48, borderRadius: 24 },
  dotAvaTop: { width: 32, height: 32, borderRadius: 16 },
  q: { position: 'absolute', right: -4, top: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: C.leafBtn, borderWidth: 2, borderColor: C.white, alignItems: 'center', justifyContent: 'center' },
  qText: { color: C.white, fontWeight: '900', fontSize: 12, lineHeight: 15 },
  tipBubble: { maxWidth: 250, backgroundColor: C.card, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1.5, borderColor: C.leafLine, elevation: 4 },
  shade: { flex: 1, backgroundColor: 'rgba(28,32,48,0.45)' },
  sheet: { maxHeight: '82%', backgroundColor: C.cream, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 8, borderTopWidth: 2, borderColor: C.leafLine },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: C.cardLine, marginBottom: 12 },
  ava: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.cardLine },
  h: { fontSize: 13, fontWeight: '800', color: C.leaf, letterSpacing: 0.5, marginTop: 4 },
  faq: { padding: 12, borderRadius: 14, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.cardLine },
  mine: { alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: C.blue, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  theirs: { alignSelf: 'flex-start', maxWidth: '92%', backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1.5, borderColor: C.cardLine },
  input: { flex: 1, height: 44, borderRadius: 14, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.cardLine, paddingHorizontal: 12, color: C.ink, fontSize: 15 },
  send: { paddingHorizontal: 16, height: 40, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: C.white, fontWeight: '900', fontSize: 15 },
  link: { fontSize: 13, fontWeight: '700', color: C.leaf, paddingVertical: 6 },
}));
