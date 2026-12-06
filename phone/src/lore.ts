// Aetherspark world (draft from the team's earlier discussion; to be refined by the team).
// Aether = the fifth element flowing through everything. A life spark is a point of light
// condensed from aether: that is Lumi. Guardian companions were once sparks that got lost
// on long roads; the traces they left behind can only be gathered by walking.
import type { ImageSourcePropType } from 'react-native';
import { C } from './theme';

export type CompanionId = 'lumi' | 'kiri' | 'van' | 'dina';

export type Companion = {
  id: CompanionId;
  name: [string, string];
  tag: string;
  art: ImageSourcePropType;
  tap: ImageSourcePropType;
  avatar: ImageSourcePropType;
  /** Full-body art for idle life and touch (Stage.tsx); companions without it only move. */
  poses?: Partial<Record<'angry' | 'pet' | 'yawn' | 'sleep' | 'startle' | 'greet' | 'proud' | 'sad' | 'scared', ImageSourcePropType>>;
  /** What they say when stroked, poked too much, yawning, falling asleep, and woken. */
  acts: Record<'pet' | 'angry' | 'yawn' | 'sleep' | 'wake', [string, string]> & Partial<Record<'tail' | 'drop', [string, string]>>;
  origin: [string, string];
  lost: [string, string]; // what they lost, found again on walks
  hello: [string, string];
  pokes: [string, string][];
};

export const COMPANIONS: Record<CompanionId, Companion> = {
  lumi: {
    id: 'lumi',
    name: ['Lumi', 'Lumi'],
    tag: C.tagLumi,
    art: require('../assets/companions/lumi.png'),
    tap: require('../assets/companions/lumi.png'),
    acts: { drop: ['哇，飞起来了。', 'Whoa, I am flying.'], pet: ['暖暖的……谢谢你。', 'So warm… thank you.'], angry: ['慢一点慢一点，我要被戳散了。', 'Slower, slower, I am coming apart.'], yawn: ['呼……有点困了。', 'Hff… getting sleepy.'], sleep: ['我眯一会儿，你叫我就醒。', 'I will doze a little; call me and I wake.'], wake: ['啊，你来了！', 'Oh, you are here!'] },
    avatar: require('../assets/companions/lumi-avatar.png'),
    origin: [
      '以太凝成的一点生命火花。它从你身边醒来，会记住你的节奏，也会借走散伙伴的样子陪你出门。',
      'A life spark condensed from aether. It woke up next to you, learns your rhythm, and can borrow a lost companion’s shape to walk with you.',
    ],
    lost: ['', ''],
    hello: ['我在这儿！想玩就戳戳我。', 'I am right here! Tap me if you want to play.'],
    pokes: [
      ['嘿嘿，好痒！', 'Hehe, that tickles!'],
      ['火苗变大了一点点！', 'My flame got a tiny bit bigger!'],
      ['今天想去哪儿走走？', 'Where shall we wander today?'],
    ],
  },
  kiri: {
    id: 'kiri',
    name: ['小雾', 'Kiri'],
    tag: C.tagKiri,
    art: require('../assets/companions/kiri.png'),
    tap: require('../assets/companions/kiri-tap.png'),
    poses: { scared: require('../assets/companions/kiri/scared.png'), angry: require('../assets/companions/kiri/crossed.png'), pet: require('../assets/companions/kiri/shy.png'), yawn: require('../assets/companions/kiri/yawn.png'), sleep: require('../assets/companions/kiri/curl.png'), startle: require('../assets/companions/kiri/startle.png'),
      greet: require('../assets/companions/kiri/wave.png'), proud: require('../assets/companions/kiri/hips.png'), sad: require('../assets/companions/kiri/sad.png') },
    acts: { tail: ['呀！尾、尾巴不许碰！', 'Eek! N-not the tail!'], drop: ['放、放我下来啦……', 'P-put me down…'], pet: ['呜……才、才不是喜欢被摸头。', 'Mm… it is n-not like I enjoy this.'], angry: ['够了够了！再戳我要生气了！', 'Enough! One more poke and I get cross!'], yawn: ['哈啊……才不是困了。', 'Haah… I am not sleepy.'], sleep: ['就躺一小会儿……不许偷看。', 'Just lying down a moment… no peeking.'], wake: ['哇！我、我没睡着！', 'Wah! I w-was not asleep!'] },
    avatar: require('../assets/companions/kiri-avatar.png'),
    origin: [
      '守着狐火神社的雾之狐。一次追着狐火跑出了以太的边界，苦无掉在了路上，也把回家的路一起弄丢了。',
      'A mist fox who guarded the foxfire shrine. Chasing a foxfire past the edge of the aether, she dropped her kunai and lost the way home with it.',
    ],
    lost: ['苦无', 'kunai'],
    hello: ['哼，我才不是在等你，只是刚好路过。', 'Hmph. I was not waiting for you. I just happened to pass by.'],
    pokes: [
      ['别、别乱戳！……再戳一下也行。', 'D-don’t poke me! …Fine, once more.'],
      ['狐火不是给你玩的。', 'Foxfire is not a toy.'],
    ],
  },
  van: {
    id: 'van',
    name: ['老范', 'Van'],
    tag: C.tagVan,
    art: require('../assets/companions/van.png'),
    tap: require('../assets/companions/van-tap.png'),
    acts: { drop: ['稳住，稳住，老骨头经不起晃。', 'Steady now, these old joints rattle.'], pet: ['哎，头盔擦亮点也好。', 'Ah well, the helmet could use a polish.'], angry: ['年轻人，手轻点，老零件了。', 'Easy, youngster, these are old parts.'], yawn: ['呼……该上点油了。', 'Hff… time for some oil.'], sleep: ['我待机一会儿，有事叫我。', 'Going on standby; call me if needed.'], wake: ['嗯？开机了开机了。', 'Hm? Booting, booting.'] },
    avatar: require('../assets/companions/van-avatar.png'),
    origin: [
      '守夜塔的老守卫机器人，锈了也不肯停下巡逻。他头上的光环走丢了，找回来的时候，会变成一圈小花。',
      'The old night-watch robot who keeps patrolling even with rust on him. His halo wandered off; when it comes back, it blooms into a ring of flowers.',
    ],
    lost: ['光环', 'halo'],
    hello: ['检测到：你回来了。愉悦度上升百分之十二。', 'Detected: you are home. Happiness up twelve percent.'],
    pokes: [
      ['叮。触碰已记录。', 'Ding. Touch logged.'],
      ['关节有点紧，陪我拉伸一下？', 'Joints feel stiff. Stretch with me?'],
    ],
  },
  dina: {
    id: 'dina',
    name: ['Dina', 'Dina'],
    tag: C.tagDina,
    art: require('../assets/companions/dina.png'),
    tap: require('../assets/companions/dina-tap.png'),
    poses: { yawn: require('../assets/companions/dina-sleepy.png'), sleep: require('../assets/companions/dina-sleepy.png') },
    acts: { drop: ['呜哇，好高……', 'Whoa, so high…'], pet: ['嘿嘿……再摸一下。', 'Hehe… once more.'], angry: ['呜，别戳啦，头晕。', 'Oof, stop poking, I am dizzy.'], yawn: ['哈——欠——', 'Yaaawn…'], sleep: ['Zzz……五分钟就好……', 'Zzz… five more minutes…'], wake: ['唔？天亮了吗？', 'Mm? Is it morning?'] },
    avatar: require('../assets/companions/dina-avatar.png'),
    origin: [
      '总在站着打瞌睡的小恐龙。跟着你跑得越多，就长得越快。她的彩虹头巾被风吹走了，一直想把它找回来。',
      'A little dino who dozes off standing up. The more she runs with you, the faster she grows. The wind took her rainbow headband and she wants it back.',
    ],
    lost: ['头巾', 'headband'],
    hello: ['吼！十个深蹲加一记小拳，我来数！', 'Roar! Ten squats and a cheeky jab? I will count!'],
    pokes: [
      ['呼……啊！我没睡！', 'Zzz… huh! I wasn’t sleeping!'],
      ['看我的小拳拳！', 'Behold my tiny jab!'],
    ],
  },
};

export const ORDER: CompanionId[] = ['lumi', 'kiri', 'van', 'dina'];

export const PROLOGUE: [string, string][] = [
  ['在万物之间，流淌着第五种元素：以太。', 'Between all things flows a fifth element: aether.'],
  ['以太凝成的一点光，叫作生命火花。', 'A point of light condensed from aether is called a life spark.'],
  ['守护各处的火花，在漫长的路上走散了，只留下点点踪迹。', 'The sparks that guarded the world got lost on long roads, leaving only faint traces.'],
  ['踪迹只有走路的人才捡得到。你走过的每一步，都能把它们找回来。', 'Only someone walking can pick those traces up. Every step you take can bring them back.'],
  ['找回来的伙伴，会住进以太之岛，和你一起把那里慢慢建起来。', 'Found companions move to the Aether Isle, and you build it up together, bit by bit.'],
  ['不用赶路，也不用每天打卡。照你自己的节奏走就好。', 'No rushing, no daily check-ins. Just walk at your own pace.'],
];

/** The world in a few entries (world page). Test: two testers asked for a world and characters. */
export const WORLD: { k: string; zh: [string, string]; en: [string, string] }[] = [
  { k: '以太', zh: ['以太', '流淌在万物之间的第五种元素。你动起来的时候，身边的以太也会跟着流动起来。'], en: ['Aether', 'The fifth element flowing between all things. When you move, the aether around you moves too.'] },
  { k: '火花', zh: ['生命火花', '以太凝成的一点光。Lumi 就是在你身边醒来的那一颗，它会学你的节奏，也会借走散伙伴的样子陪你。'], en: ['Life spark', 'A point of light condensed from aether. Lumi is the one that woke up beside you; it learns your rhythm and borrows lost companions’ shapes.'] },
  { k: '守护者', zh: ['走散的守护者', '曾经守着神社、夜塔、草原的火花。它们追着什么跑远了，丢了一样重要的东西，也把回家的路弄丢了。'], en: ['Lost guardians', 'Sparks that once watched over a shrine, a night tower, a meadow. Each ran too far, dropped something precious and lost the way home.'] },
  { k: '踪迹', zh: ['踪迹', '走散的伙伴留在路上的痕迹。它们会落在你平常就会经过的地方，顺路就能捡到。一天最多一缕，不会过期。'], en: ['Traces', 'What lost companions left on the road. They fall where you already go, so you find them on the way. At most one a day; they never expire.'] },
  { k: 'Spark', zh: ['Spark', '你运动时收集到的以太。攒起来，可以在营火边换成木材和石头。'], en: ['Spark', 'The aether you gather by moving. Save it up and trade it for wood and stone at the campfire.'] },
  { k: '小岛', zh: ['以太之岛（家园）', '找回的伙伴住的地方。一开始只有一堆营火和 Lumi，伙伴要有一座房子才会搬来。'], en: ['The Aether Isle (home)', 'Where found companions live. At first there is only a campfire and Lumi; a companion needs a house to move in.'] },
  { k: '你', zh: ['你：引路人', '你不用打怪，也不用每天完成任务。照自己的节奏走，伙伴们会顺着你的路回来。'], en: ['You: the wayfinder', 'No monsters, no daily chores. Walk at your own pace and the companions find their way back along your path.'] },
];

/** Character sheet shown in the book (人设). */
export const PERSONA_CARD: Record<CompanionId, { trait: [string, string]; likes: [string, string]; home: [string, string] }> = {
  lumi: { trait: ['好奇、黏人，什么都想试试', 'Curious and clingy, wants to try everything'], likes: ['被戳、看你动起来', 'Being poked, watching you move'], home: ['你身边', 'Right next to you'] },
  kiri: { trait: ['嘴硬心软，其实很怕一个人', 'Sharp-tongued but soft; secretly hates being alone'], likes: ['起雾的傍晚、安静的小路', 'Misty evenings, quiet lanes'], home: ['狐火神社', 'The foxfire shrine'] },
  van: { trait: ['一板一眼，温柔得有点笨拙', 'By the book, clumsily kind'], likes: ['整点、拉伸、给花浇水', 'On-the-hour chimes, stretching, watering flowers'], home: ['守夜塔', 'The night-watch tower'] },
  dina: { trait: ['跑起来很快，停下来就打瞌睡', 'Fast on her feet, dozes off the moment she stops'], likes: ['晒太阳、短跑、小拳拳', 'Sunshine, short sprints, tiny jabs'], home: ['风之草原', 'The windy meadow'] },
};

type Guardian = Exclude<CompanionId, 'lumi'>;
export type Chapter = { title: [string, string]; text: [string, string]; next: [string, string] };

/** Each lost guardian comes back over three traces; each trace is a short chapter that ends on a question. */
export const STORY: Record<Guardian, Chapter[]> = {
  kiri: [
    { title: ['路灯下的狐火', 'Foxfire under a streetlight'],
      text: ['你常走的那段路上，一团很小的蓝色狐火停在路灯下。它认得小雾的气味：这就是她追出神社那晚的那一团。', 'On the stretch you always walk, a tiny blue foxfire hovers under a streetlight. It knows Kiri’s scent: it is the very one she chased out of the shrine.'],
      next: ['狐火往前飘了一段，又回头等你，像在带路。', 'It drifts ahead, then waits for you, as if leading the way.'] },
    { title: ['纸符的一角', 'A corner of the charm'],
      text: ['树根边有一角纸符，是系在苦无上的那张。上面写着：「守门的人，不能离开太久。」', 'By a tree root lies a corner of the paper charm tied to her kunai. It reads: "The one who keeps the gate must not stay away too long."'],
      next: ['原来她离开神社，不只是追狐火那么简单……', 'So she did not leave the shrine just to chase a foxfire…'] },
    { title: ['雾里的苦无', 'The kunai in the mist'],
      text: ['苦无插在一块旧石头上，后面是被雾挡住的神社门。小雾其实早就找得到路，她只是在等一个愿意陪她走回去的人。', 'The kunai is stuck in an old stone, before a shrine gate hidden in mist. Kiri could have found the way long ago. She was waiting for someone to walk her back.'],
      next: ['小雾回来了。', 'Kiri is back.'] },
  ],
  van: [
    { title: ['熄灯后的光点', 'A light after lights-out'],
      text: ['回家的路上，有个光点一闪一闪：亮三下，灭一下。这是老范巡逻时打的信号。', 'On your way home a point of light blinks: three on, one off. It is the signal Van used on patrol.'],
      next: ['信号是从更远的地方传来的。', 'The signal comes from somewhere further off.'] },
    { title: ['生锈的齿轮', 'A rusty cog'],
      text: ['一枚小齿轮，背面刻着「第 4012 晚」。老范每一晚都在数，他守的塔已经很久没人回来了。', 'A small cog, engraved on the back: "Night 4012". Van counted every night. Nobody has come back to his tower in a long time.'],
      next: ['那他的光环，又是为谁亮着的？', 'Then who was his halo shining for?'] },
    { title: ['开花的光环', 'The halo in bloom'],
      text: ['光环落在一片花丛里，已经长出一圈小花。老范说：它终于不用再照着一座空塔了，现在可以照着你。', 'The halo lies in a flowerbed and has grown a ring of tiny flowers. Van says it no longer has to light an empty tower. Now it can light you.'],
      next: ['老范回来了。', 'Van is back.'] },
  ],
  dina: [
    { title: ['彩色的线头', 'A rainbow thread'],
      text: ['风把一根彩虹色的线头挂在栏杆上，是 Dina 头巾上的。线头还是暖的，好像刚刚才被吹到这里。', 'The wind has caught a rainbow thread on a railing: it is from Dina’s headband. It is still warm, as if it just blew here.'],
      next: ['地上好像还有一串很小的脚印。', 'There seem to be tiny footprints on the ground.'] },
    { title: ['跑跑停停的脚印', 'Stop-and-go footprints'],
      text: ['一串小恐龙脚印，跑一段，停一段。停下的地方总有一小块压扁的草：她边追头巾边打瞌睡。', 'Little dino footprints: a run, a stop, a run. Where they stop the grass is flattened. She dozed off while chasing her headband.'],
      next: ['脚印在一棵很高的树下停住了。', 'The footprints end under a very tall tree.'] },
    { title: ['最高处的头巾', 'The headband up high'],
      text: ['头巾挂在最高的树枝上。风说它不是偷，是想带 Dina 看看最远的地方。Dina 决定先跟着你，长到能自己够到它。', 'The headband hangs from the highest branch. The wind says it did not steal it; it wanted to show Dina the furthest view. Dina decides to stay with you until she grows tall enough to reach it.'],
      next: ['Dina 回来了。', 'Dina is back.'] },
  ],
};
