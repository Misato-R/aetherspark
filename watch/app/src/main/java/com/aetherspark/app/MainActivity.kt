package com.aetherspark.app

import android.content.Context
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.LinearEasing
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import kotlinx.coroutines.delay
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.Text
import com.google.android.gms.wearable.MessageClient
import com.google.android.gms.wearable.Wearable
import kotlinx.coroutines.launch
import org.json.JSONObject

/*
 * Aetherspark on the watch (V4.1). The phone owns the state and pushes it on /lumi/state; the watch shows it and sends
 * commands on /lumi/cmd (sync, poke, start:walk, pause, resume, finish, end). So a poke on the wrist shows up on the
 * phone, a walk started on the wrist opens the session on the phone, and the phone's companion lines buzz the wrist.
 * The last state is cached so the watch still shows the companion when the phone is away.
 */

private val Leaf = Color(0xFF437568)
private val Btn = Color(0xFF5E9A88)
private val Mint = Color(0xFFE7EFEB)
private val Cream = Color(0xFFFAF8F3)
private val Ink = Color(0xFF29252C)
private val Soft = Color(0xFF68616B)
private val Tag = Color(0xFFF2C66D)
private val Line = Color(0xFFC3D6CC)

data class Live(val kind: String, val goal: Int, val sec: Int, val running: Boolean, val stage: Int, val from: String,
                val doneMin: Int?, val doneSparks: Int, val doneAwake: Int, val awakeUp: Boolean, val doneLvl: Int)

data class Nudge(val text: String, val why: String, val at: Long)

data class Sense(val at: Long, val seal: Boolean)
/** An adventure in progress on the phone: where to, what comes next, and the discovery the user is standing at (if any). */
data class Adv(val dest: String, val left: Int, val nextKind: String?, val nextDist: Int, val stopId: String?, val stopKind: String?, val stopText: String)

data class St(
    val id: String = "lumi", val name: String = "Lumi", val art: String = "lumi", val zh: Boolean = true,
    val awake: Int = 0, val awakeMax: Int = 7, val evolved: Boolean = false, val ready: Boolean = false,
    val lvl: Int = 1, val lvlP: Float = 0f, val line: String = "", val lineFrom: String = "phone", val lineAt: Long = 0,
    val today: Int = 0, val goal: Int = 10, val sparks: Int = 0, val live: Live? = null, val nudge: Nudge? = null, val sense: Sense? = null, val adv: Adv? = null, val known: Boolean = false,
) {
    fun t(zh: String, en: String) = if (this.zh) zh else en

    companion object {
        fun parse(s: String): St = try {
            val j = JSONObject(s)
            val l = j.optJSONObject("live")
            val d = l?.optJSONObject("done")
            val n = j.optJSONObject("nudge")
            val se = j.optJSONObject("sense")
            val ad = j.optJSONObject("adv")
            val an = ad?.optJSONObject("next")
            val ast = ad?.optJSONObject("stop")
            St(
                id = j.optString("id", "lumi"), name = j.optString("name", "Lumi"), art = j.optString("art", "lumi"),
                zh = j.optBoolean("zh", true), awake = j.optInt("awake"), awakeMax = j.optInt("awakeMax", 7),
                evolved = j.optBoolean("evolved"), ready = j.optBoolean("ready"), lvl = j.optInt("lvl", 1),
                lvlP = j.optDouble("lvlP", 0.0).toFloat(), line = j.optString("line"), lineFrom = j.optString("lineFrom", "phone"),
                lineAt = j.optLong("lineAt"), today = j.optInt("today"), goal = j.optInt("goal", 10), sparks = j.optInt("sparks"),
                live = l?.let {
                    Live(it.optString("kind", "walk"), it.optInt("goal"), it.optInt("sec"), it.optBoolean("running"), it.optInt("stage"),
                        it.optString("from", "phone"), d?.optInt("minutes"), d?.optInt("sparks") ?: 0, d?.optInt("awake") ?: 0,
                        d?.optBoolean("awakeUp") ?: false, d?.optInt("lvl") ?: 1)
                },
                nudge = n?.let { Nudge(it.optString("text"), it.optString("why"), it.optLong("at")) },
                sense = se?.let { Sense(it.optLong("at"), it.optBoolean("seal")) },
                adv = ad?.let { Adv(it.optString("dest"), it.optInt("left"), an?.optString("kind"), an?.optInt("dist") ?: 0, ast?.optString("id"), ast?.optString("kind"), ast?.optString("text") ?: "") },
                known = true,
            )
        } catch (e: Exception) { St() }
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) // demo: keep the watch face visible beside the phone
        setContent { MaterialTheme { WatchApp() } }
    }
}

fun send(ctx: Context, cmd: String, onNoPhone: () -> Unit = {}) {
    Wearable.getNodeClient(ctx).connectedNodes.addOnSuccessListener { nodes ->
        if (nodes.isEmpty()) onNoPhone()
        nodes.forEach { Wearable.getMessageClient(ctx).sendMessage(it.id, "/lumi/cmd", cmd.toByteArray(Charsets.UTF_8)) }
    }.addOnFailureListener { onNoPhone() }
}

fun buzz(ctx: Context, strong: Boolean = false) {
    val v = ctx.getSystemService(Vibrator::class.java) ?: return
    v.vibrate(if (strong) VibrationEffect.createWaveform(longArrayOf(0, 120, 80, 160), -1) else VibrationEffect.createOneShot(90, 200))
}

@Composable
fun WatchApp() {
    val ctx = LocalContext.current
    val prefs = remember { ctx.getSharedPreferences("lumi", Context.MODE_PRIVATE) }
    var st by remember { mutableStateOf(St.parse(prefs.getString("state", "") ?: "")) }
    var linked by remember { mutableStateOf(true) }

    DisposableEffect(Unit) {
        val client = Wearable.getMessageClient(ctx)
        val listener = MessageClient.OnMessageReceivedListener { e ->
            if (e.path == "/lumi/state") {
                val text = String(e.data, Charsets.UTF_8)
                val next = St.parse(text)
                val prev = st
                // Buzz for a new line from the phone (session stages, level up), and harder when a session ends or evolution happens.
                if (next.lineAt != prev.lineAt && next.lineFrom == "phone" && prev.known) buzz(ctx, next.live?.doneMin != null || next.evolved != prev.evolved)
                if (next.nudge != null && next.nudge.at != prev.nudge?.at) buzz(ctx, true) // a nudge: the tap on the wrist
                if (next.sense != null && next.sense.at != prev.sense?.at) buzz(ctx, true) // something nearby: lift the phone
                if (next.adv?.stopId != null && next.adv.stopId != prev.adv?.stopId) buzz(ctx, true) // walked up to a discovery
                st = next; linked = true
                prefs.edit().putString("state", text).apply()
            }
        }
        client.addListener(listener)
        send(ctx, "sync") { linked = false }
        onDispose { client.removeListener(listener) }
    }

    LaunchedEffect(st.known) {
        while (!st.known) { kotlinx.coroutines.delay(3000); send(ctx, "sync") { linked = false } }
    }

    val live = st.live
    Box(
        Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFFD3E1E6), Color(0xFFEEF1EC), Color(0xFFF8ECDC)))),
        contentAlignment = Alignment.Center,
    ) {
        when {
            st.sense != null && live?.doneMin == null -> SenseScreen(st, st.sense!!) { a -> send(ctx, a) }
            st.adv != null && live == null -> AdvScreen(st, st.adv!!) { a -> send(ctx, a) }
            live == null && st.nudge != null -> NudgeScreen(st, st.nudge!!) { a -> send(ctx, "answer:$a") }
            live == null -> Face(st, linked) { cmd -> send(ctx, cmd) { linked = false } }
            live.doneMin != null -> Done(st, live) { send(ctx, "end") }
            else -> Move(st, live) { cmd -> send(ctx, cmd) }
        }
    }
}

/**
 * What the companion is doing. Each pose names the pictures to use (tried as "<art>_<name>"; a companion without
 * that picture keeps its standing art) and how fast to flip through them. The motion comes on top of the pictures.
 */
val POSES: Map<String, Pair<List<String>, Int>> = mapOf(
    "greet" to (listOf("greet1", "greet2") to 280), "run" to (listOf("run1", "run2", "run3", "run4") to 110),
    "gather" to (listOf("throw1", "throw2") to 240), "found" to (listOf("startle") to 0), "cheer" to (listOf("wave", "tap") to 0),
    "rest" to (listOf("hips") to 0), "breathe" to (listOf("meditate", "sleepy") to 0), "sleepy" to (listOf("yawn", "sleepy", "night") to 0),
    "sleep" to (listOf("curl", "sleepy", "night") to 0),
    "r0" to (listOf("tap") to 0), "r1" to (listOf("shy") to 0), "r2" to (listOf("hips") to 0), "r3" to (listOf("crossed") to 0), "r4" to (listOf("wave") to 0),
)

@Composable
fun Companion(st: St, size: Int, pose: String = "idle", onTap: (() -> Unit)? = null) {
    val ctx = LocalContext.current
    fun res(n: String) = ctx.resources.getIdentifier(n, "drawable", ctx.packageName)
    val base = remember(st.art) { res(st.art).takeIf { it != 0 } ?: R.drawable.lumi }
    var react by remember { mutableStateOf<String?>(null) }
    var taps by remember { mutableStateOf(0) }
    val p = react ?: pose
    val (ids, ms) = remember(st.art, p) {
        val (names, ms) = POSES[p] ?: (emptyList<String>() to 0)
        val found = names.map { res("${st.art}_$it") }.filter { it != 0 }
        // a pose with frames flips through all it finds; a still pose uses the first picture that exists
        (if (found.isEmpty()) listOf(base) else if (ms > 0) found else found.take(1)) to ms
    }
    var f by remember(p, st.art) { mutableStateOf(0) }
    LaunchedEffect(p, st.art) { if (ids.size > 1 && ms > 0) while (true) { delay(ms.toLong()); f = (f + 1) % ids.size } }
    LaunchedEffect(taps) { if (react != null) { delay(1500); react = null } }
    val squash = remember { Animatable(1f) }
    val scope = rememberCoroutineScope()
    val period = when (p) { "run" -> 440; "greet", "cheer", "gather" -> 560; "found" -> 380; "rest", "breathe", "sleepy", "sleep" -> 3200; "idle" -> 1900; else -> 700 }
    val loop = rememberInfiniteTransition(label = "pal")
    val ph by key(period) { loop.animateFloat(0f, 1f, infiniteRepeatable(tween(period, easing = LinearEasing)), label = "ph") }
    val wave = kotlin.math.sin(ph * 2f * Math.PI.toFloat())
    val hop = kotlin.math.abs(wave)
    val dy = when (p) { "run" -> -hop * 3f; "greet", "cheer" -> -hop * 6f; "found" -> -hop * 5f; "idle" -> wave * 1.5f; "rest", "breathe", "sleepy", "sleep", "gather" -> 0f; else -> -hop * 4f }
    val sc = when (p) { "rest", "breathe", "sleepy", "sleep" -> 1f + wave * 0.025f; "idle" -> 1f + wave * 0.012f; else -> 1f }
    val rot = when (p) { "gather" -> wave * 4f; "cheer" -> wave * 3f; else -> 0f }
    Image(
        painter = painterResource(ids[f % ids.size]), contentDescription = st.name, contentScale = ContentScale.FillHeight,
        modifier = Modifier.height(size.dp)
            .graphicsLayer { translationY = dy.dp.toPx(); scaleX = sc * squash.value; scaleY = (2f - sc) * squash.value; rotationZ = rot }
            .then(if (onTap != null) Modifier.clickable(remember { MutableInteractionSource() }, null) {
                scope.launch { squash.snapTo(0.82f); squash.animateTo(1f, spring(dampingRatio = Spring.DampingRatioHighBouncy)) }
                react = "r${taps % 5}"; taps++
                onTap()
            } else Modifier),
    )
}

/** A pose that lasts a moment and then gives way to the usual one. `key` restarts it. */
@Composable
fun brief(key: Any?, pose: String, ms: Long, skipFirst: Boolean = false): String? {
    var on by remember { mutableStateOf(!skipFirst) }
    var first by remember { mutableStateOf(true) }
    LaunchedEffect(key) { if (first && skipFirst) { first = false; return@LaunchedEffect }; first = false; on = true; delay(ms); on = false }
    return if (on) pose else null
}
fun sleepyHour(): Boolean { val h = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY); return h >= 23 || h < 6 }

@Composable
fun Dots(n: Int, of: Int, color: Color) {
    Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
        repeat(of) { i -> Box(Modifier.size(6.dp).clip(CircleShape).background(if (i < n) color else Line)) }
    }
}

@Composable
fun Face(st: St, linked: Boolean, cmd: (String) -> Unit) {
    val ctx = LocalContext.current
    Column(
        Modifier.fillMaxSize().padding(horizontal = 26.dp, vertical = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Text(
            if (!st.known) st.t("等手机同步…", "Waiting for phone…") else if (st.evolved || st.id != "lumi") "${st.name} · ${st.t("羁绊", "Bond")} Lv${st.lvl}" else "${st.name} · ${st.t("觉醒", "Awake")} ${st.awake}/${st.awakeMax}",
            color = Leaf, fontSize = 11.sp, fontWeight = FontWeight.Bold,
        )
        Spacer(Modifier.height(3.dp))
        if (st.evolved || st.id != "lumi") Dots(st.lvl, 5, Btn) else Dots(st.awake, st.awakeMax, Tag)
        val hello = brief(Unit, "greet", 2200)
        val news = brief(st.lineAt, "cheer", 1600, skipFirst = true)
        Companion(st, 70, hello ?: news ?: if (sleepyHour()) "sleepy" else "idle") { buzz(ctx); cmd("poke") }
        Text(
            if (st.ready) st.t("攒够光了！去手机看我进化", "Enough light! Evolve on the phone") else st.line.ifEmpty { st.t("戳戳我。", "Tap me.") },
            color = Ink, fontSize = 11.sp, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis, lineHeight = 14.sp,
            modifier = Modifier.background(Color.White.copy(alpha = 0.85f), RoundedCornerShape(10.dp)).padding(horizontal = 8.dp, vertical = 4.dp),
        )
        Spacer(Modifier.height(4.dp))
        Text(st.t("今天 ${st.today}/${st.goal} 分钟", "Today ${st.today}/${st.goal} min") + if (!linked) st.t(" · 未连手机", " · no phone") else "",
            color = Soft, fontSize = 10.sp)
        Spacer(Modifier.height(4.dp))
        Button(
            onClick = { buzz(ctx); cmd("start:walk") },
            colors = ButtonDefaults.buttonColors(containerColor = Btn, contentColor = Color.White),
            modifier = Modifier.height(32.dp),
        ) { Text(st.t("一起走 10 分钟", "Walk 10 min"), fontSize = 12.sp, fontWeight = FontWeight.Bold) }
    }
}

@Composable
fun Move(st: St, live: Live, cmd: (String) -> Unit) {
    val ctx = LocalContext.current
    val frac = if (live.goal > 0) (live.sec.toFloat() / live.goal).coerceIn(0f, 1f) else 0f
    val ring = remember { Animatable(frac) }
    LaunchedEffect(frac) { ring.animateTo(frac, tween(600)) }
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize().padding(5.dp)) {
            val sw = 8.dp.toPx()
            val inset = sw / 2
            drawArc(Line, -90f, 360f, false, Offset(inset, inset), Size(size.width - sw, size.height - sw), style = Stroke(sw))
            drawArc(Btn, -90f, 360f * ring.value, false, Offset(inset, inset), Size(size.width - sw, size.height - sw), style = Stroke(sw, cap = StrokeCap.Round))
        }
        Column(Modifier.padding(horizontal = 26.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            val stage = brief(live.stage, "cheer", 1500, skipFirst = true)
            Companion(st, 62, stage ?: if (!live.running) "rest" else if (live.kind == "stretch") "breathe" else "run") { buzz(ctx) }
            Text("%d:%02d".format(live.sec / 60, live.sec % 60), color = Leaf, fontSize = 30.sp, fontWeight = FontWeight.ExtraBold)
            Text(st.line, color = Ink, fontSize = 11.sp, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis, lineHeight = 14.sp)
            Spacer(Modifier.height(6.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Button(
                    onClick = { buzz(ctx); cmd(if (live.running) "pause" else "resume") },
                    colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Leaf),
                    modifier = Modifier.height(34.dp),
                ) { Text(if (live.running) st.t("暂停", "Pause") else st.t("继续", "Resume"), fontSize = 12.sp) }
                Button(
                    onClick = { buzz(ctx); cmd("finish") },
                    colors = ButtonDefaults.buttonColors(containerColor = Btn, contentColor = Color.White),
                    modifier = Modifier.height(34.dp),
                ) { Text(st.t("完成", "Done"), fontSize = 12.sp, fontWeight = FontWeight.Bold) }
            }
        }
    }
}

@Composable
fun Done(st: St, live: Live, ok: () -> Unit) {
    Column(
        Modifier.fillMaxSize().padding(horizontal = 24.dp, vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Companion(st, 64, "greet")
        Text(st.t("${live.doneMin} 分钟，辛苦啦", "${live.doneMin} min, nicely done"), color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(4.dp))
        Text("✦ +${live.doneSparks} Spark", color = Leaf, fontSize = 12.sp, fontWeight = FontWeight.Bold,
            modifier = Modifier.background(Tag, RoundedCornerShape(8.dp)).padding(horizontal = 8.dp, vertical = 2.dp))
        Spacer(Modifier.height(4.dp))
        Text(
            if (!st.evolved && st.id == "lumi") (if (live.awakeUp) st.t("觉醒 +1 · ${live.doneAwake}/7", "Awake +1 · ${live.doneAwake}/7") else st.t("觉醒 ${live.doneAwake}/7 · 今天已算", "Awake ${live.doneAwake}/7 · counted"))
            else st.t("羁绊 Lv${live.doneLvl}", "Bond Lv${live.doneLvl}"),
            color = Soft, fontSize = 11.sp,
        )
        Spacer(Modifier.height(6.dp))
        Button(onClick = ok, colors = ButtonDefaults.buttonColors(containerColor = Btn, contentColor = Color.White), modifier = Modifier.height(34.dp)) {
            Text(st.t("好", "OK"), fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun NudgeScreen(st: St, n: Nudge, answer: (String) -> Unit) {
    val ctx = LocalContext.current
    Column(
        Modifier.fillMaxSize().background(Mint).padding(horizontal = 28.dp, vertical = 20.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Companion(st, 54, "cheer")
        Text(n.text, color = Ink, fontSize = 12.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, maxLines = 3,
            overflow = TextOverflow.Ellipsis, lineHeight = 15.sp)
        if (n.why.isNotEmpty()) Text(st.t("因为", "Because ") + n.why, color = Leaf, fontSize = 10.sp, textAlign = TextAlign.Center, maxLines = 1,
            overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp))
        Spacer(Modifier.height(6.dp))
        Button(
            onClick = { buzz(ctx); answer("yes") },
            colors = ButtonDefaults.buttonColors(containerColor = Btn, contentColor = Color.White),
            modifier = Modifier.height(32.dp).fillMaxWidth(0.8f),
        ) { Text(st.t("好，一起走", "Okay, let's go"), fontSize = 12.sp, fontWeight = FontWeight.Bold) }
        Spacer(Modifier.height(4.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Button(onClick = { answer("later") }, colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Leaf),
                modifier = Modifier.height(30.dp)) { Text(st.t("等一下", "Later"), fontSize = 11.sp) }
            Button(onClick = { answer("no") }, colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Soft),
                modifier = Modifier.height(30.dp)) { Text(st.t("今天不了", "Not today"), fontSize = 11.sp) }
        }
    }
}

@Composable
fun SenseScreen(st: St, se: Sense, act: (String) -> Unit) {
    val pulse = rememberInfiniteTransition(label = "sense")
    val r by pulse.animateFloat(0.75f, 1.1f, infiniteRepeatable(tween(900), RepeatMode.Reverse), label = "r")
    Column(
        Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF1E2246), Color(0xFF3A3F78)))).padding(horizontal = 26.dp, vertical = 18.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Box(Modifier.size(64.dp).scale(r).background(Color(0x55FFE3A3), CircleShape), contentAlignment = Alignment.Center) {
            Text("✦", color = Color(0xFFFFE3A3), fontSize = 28.sp)
        }
        Spacer(Modifier.height(6.dp))
        Text(st.t("附近有东西在发光", "Something glows nearby"), color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
        Text(if (se.seal) st.t("好像还有一道封印", "There seems to be a seal too") else st.t("举起手机看看？", "Lift your phone and look?"),
            color = Color(0xFFFFE3A3), fontSize = 11.sp, textAlign = TextAlign.Center)
        Spacer(Modifier.height(8.dp))
        Button(onClick = { act("ar") }, colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFFFE3A3), contentColor = Color(0xFF2B2F5A)),
            modifier = Modifier.height(34.dp).fillMaxWidth(0.82f)) { Text(st.t("打开手机镜头", "Open the phone lens"), fontSize = 12.sp, fontWeight = FontWeight.Bold) }
        Spacer(Modifier.height(4.dp))
        Button(onClick = { act("sense:no") }, colors = ButtonDefaults.buttonColors(containerColor = Color(0x33FFFFFF), contentColor = Color.White),
            modifier = Modifier.height(28.dp)) { Text(st.t("先不了", "Not now"), fontSize = 11.sp) }
    }
}

/** The wrist during an adventure: how far to the next discovery, and at a discovery, one button to let the companion gather. */
@Composable
fun AdvScreen(st: St, a: Adv, act: (String) -> Unit) {
    val ctx = LocalContext.current
    fun icon(k: String?) = when (k) { "tree" -> "🌳"; "stone" -> "🪨"; "spark" -> "✨"; "curio" -> "❓"; "rest" -> "🪑"; else -> "🔒" }
    fun word(k: String?) = when (k) { "tree" -> st.t("木材", "Wood"); "stone" -> st.t("石头", "Stone"); "spark" -> st.t("以太", "Aether"); "curio" -> st.t("特殊物品", "Something odd"); "rest" -> st.t("歇脚", "A rest"); else -> st.t("终点", "The end") }
    Column(
        Modifier.fillMaxSize().padding(horizontal = 24.dp, vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Text("${st.t("去", "To")} ${if (st.zh) a.dest else a.dest.replaceFirst(Regex("^The "), "the ")} · ${a.left} ${st.t("米", "m")}", color = Leaf, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        // just came away from a discovery: the companion is still busy with it for a moment
        var lastStop by remember { mutableStateOf(a.stopId) }
        var busy by remember { mutableStateOf(false) }
        LaunchedEffect(a.stopId) { if (a.stopId == null && lastStop != null) { busy = true; delay(2600); busy = false }; lastStop = a.stopId }
        if (a.stopId == null && busy) {
            Companion(st, 66, "gather")
            Text(st.line, color = Ink, fontSize = 11.sp, textAlign = TextAlign.Center, maxLines = 2, overflow = TextOverflow.Ellipsis, lineHeight = 14.sp)
        } else if (a.stopId == null) {
            Companion(st, 66, "run") { buzz(ctx); act("poke") }
            Text(if (a.nextKind != null) "${icon(a.nextKind)} ${word(a.nextKind)} · ${a.nextDist} ${st.t("米", "m")}" else st.t("快到了", "Almost there"),
                color = Ink, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            Text(st.t("走路看路，到了我震你一下", "Eyes on the path. I buzz when we get there"), color = Soft, fontSize = 10.sp, textAlign = TextAlign.Center, lineHeight = 13.sp)
        } else if (a.stopKind == "goal") {
            Companion(st, 60, "greet")
            Text(st.t("到了！", "We are here!"), color = Ink, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            Text(st.t("站稳，谜题在手机上", "Stand still. The puzzle is on the phone"), color = Soft, fontSize = 11.sp, textAlign = TextAlign.Center, lineHeight = 14.sp)
        } else {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                Companion(st, 40, if (a.stopKind == "rest") "breathe" else "found")
                Text("${icon(a.stopKind)} ${word(a.stopKind)}", color = Ink, fontSize = 15.sp, fontWeight = FontWeight.Bold)
            }
            Text(a.stopText, color = Soft, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.height(5.dp))
            Button(onClick = { buzz(ctx); act("adv:gather") }, colors = ButtonDefaults.buttonColors(containerColor = Btn, contentColor = Color.White),
                modifier = Modifier.height(34.dp).fillMaxWidth(0.86f)) { Text(if (a.stopKind == "rest") st.t("坐一会儿", "Sit a while") else st.t("让${st.name}去", "Send ${st.name}"), fontSize = 12.sp, fontWeight = FontWeight.Bold) }
            Spacer(Modifier.height(4.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                if (a.stopKind != "rest") Button(onClick = { act("adv:lens") }, colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Ink),
                    modifier = Modifier.height(28.dp)) { Text(st.t("站稳用镜头", "Lens (stand still)"), fontSize = 10.sp) }
                Button(onClick = { act("adv:skip") }, colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Soft),
                    modifier = Modifier.height(28.dp)) { Text(st.t("不了", "Skip"), fontSize = 10.sp) }
            }
        }
    }
}
