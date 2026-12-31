package tc.gt.lapid

import androidx.activity.compose.BackHandler
import androidx.compose.animation.Crossfade
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.GenericShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Chat
import androidx.compose.material.icons.automirrored.rounded.Chat
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.outlined.Group
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Storefront
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Storefront
import androidx.compose.material.icons.rounded.Tag
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.lerp
import androidx.compose.ui.unit.sp
import dev.chrisbanes.haze.HazeState
import dev.chrisbanes.haze.HazeStyle
import dev.chrisbanes.haze.HazeTint
import dev.chrisbanes.haze.hazeEffect
import kotlinx.coroutines.delay
import java.text.Normalizer
import kotlin.math.hypot

private val TALL = 60.dp

object Bar {
    /** Vraie quand la barre est réduite au rond de l'onglet actif. */
    var small by mutableStateOf(false)
    var search by mutableStateOf(false)
}

/** Réduit la barre quand on descend dans une liste, la rouvre quand on remonte. */
class BarScroll(private val step: Float) : NestedScrollConnection {
    private var run = 0f
    override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset {
        val y = consumed.y
        if (y != 0f) {
            run = if (y * run < 0) y else run + y
            if (run < -step) Bar.small = true else if (run > step) Bar.small = false
        } else if (available.y > 0f) Bar.small = false
        return Offset.Zero
    }
}

/** Place à laisser en bas des listes pour que leur fin ne reste pas cachée sous la barre. */
@Composable
fun barSpace(): Dp = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding() + TALL + 28.dp + if (Rtc.active) 66.dp else 0.dp

/** Verre dépoli : flou réel à partir d'Android 12, fond presque opaque avant. */
@Composable
private fun Modifier.glass(haze: HazeState, shape: Shape): Modifier = this.clip(shape)
    .hazeEffect(haze, HazeStyle(backgroundColor = C.base, tint = HazeTint(Color(if (Look.light) 0xB3FFFDFB else 0x8C322C36)), blurRadius = 22.dp, noiseFactor = 0.03f, fallbackTint = HazeTint(Color(if (Look.light) 0xF5FFFDFB else 0xF5262129))))
    .border(1.dp, Brush.verticalGradient(if (Look.light) listOf(C.line, C.edge) else listOf(Color(0x47FFFFFF), Color(0x12FFFFFF))), shape)

private class Item(val tab: Tab, val label: String, val off: ImageVector, val on: ImageVector)

private val ITEMS = listOf(
    Item(Tab.HOME, "Discussions", Icons.AutoMirrored.Outlined.Chat, Icons.AutoMirrored.Rounded.Chat),
    Item(Tab.FRIENDS, "Amis", Icons.Outlined.Group, Icons.Rounded.Group),
    Item(Tab.SHOP, "Boutique", Icons.Outlined.Storefront, Icons.Rounded.Storefront),
    Item(Tab.ME, "Toi", Icons.Outlined.Person, Icons.Rounded.Person),
)

@Composable
fun BottomBar(haze: HazeState) {
    val sel = ITEMS.indexOfFirst { it.tab == Nav.tab }
    val small = Bar.small
    BoxWithConstraints(Modifier.fillMaxWidth().navigationBarsPadding().padding(16.dp, 0.dp, 16.dp, 10.dp)) {
        val full = maxWidth - TALL - 10.dp
        val w by animateDpAsState(if (small) TALL else full, spring(0.76f, 360f), label = "largeur")
        val open by animateFloatAsState(if (small) 0f else 1f, spring(0.9f, 420f), label = "ouverture")
        Box(Modifier.size(w.coerceIn(TALL, full + 6.dp), TALL).glass(haze, CircleShape)) {
            val cell = (full - 8.dp) / ITEMS.size
            // Le bord qui mène part plus vite que l'autre : la pastille s'étire comme une goutte.
            val last = remember { intArrayOf(sel) }
            val right = remember(sel) { (sel > last[0]).also { last[0] = sel } }
            val a by animateFloatAsState(sel.toFloat(), spring(0.82f, if (right) 260f else 760f), label = "gauche")
            val b by animateFloatAsState(sel + 1f, spring(0.82f, if (right) 760f else 260f), label = "droite")
            Box(
                Modifier.offset(x = lerp(4.dp, 4.dp + cell * a, open), y = 4.dp).size(lerp(TALL - 8.dp, (cell * (b - a)).coerceAtLeast(0.dp), open).coerceAtLeast(0.dp), TALL - 8.dp)
                    .clip(CircleShape).background(C.text.copy(alpha = 0.09f * open.coerceIn(0f, 1f))),
            )
            ITEMS.forEachIndexed { i, t ->
                val x = lerp(TALL / 2 - cell / 2 + cell * ((i - sel) * 0.5f), 4.dp + cell * i.toFloat(), open)
                TabCell(t, i == sel, open, !small, Modifier.offset(x = x).size(cell, TALL))
            }
            if (small) Box(Modifier.matchParentSize().clickable(onClickLabel = "Afficher les onglets", role = Role.Button) { Bar.small = false })
        }
        SearchBtn(haze, Modifier.align(Alignment.CenterEnd))
    }
}

@Composable
private fun TabCell(t: Item, on: Boolean, open: Float, enabled: Boolean, modifier: Modifier) {
    val col by animateColorAsState(if (on) C.flame else C.text, tween(220), label = "couleur")
    val fade = ((open - 0.35f) / 0.65f).coerceIn(0f, 1f)
    val pop = remember { Animatable(1f) }
    val first = remember { booleanArrayOf(true) }
    LaunchedEffect(on) {
        if (on && !first[0]) {
            pop.snapTo(0.72f)
            pop.animateTo(1f, spring(0.38f, 520f))
        }
        first[0] = false
    }
    val n = when (t.tab) {
        Tab.HOME -> Lapid.unread.values.sum()
        Tab.FRIENDS -> Lapid.incoming.size
        Tab.SHOP -> if (Lapid.daily?.optBoolean("available") == true) 1 else 0
        Tab.ME -> 0
    }
    Box(
        modifier.graphicsLayer { alpha = if (on) 1f else fade }
            .selectable(on, remember { MutableInteractionSource() }, null, enabled, Role.Tab) { Nav.tab = t.tab },
        Alignment.Center,
    ) {
        Box(Modifier.offset(y = lerp(0.dp, (-9).dp, open)).scale(pop.value)) {
            Crossfade(on, animationSpec = tween(180), label = "icône") { Icon(if (it) t.on else t.off, null, Modifier.size(25.dp), tint = col) }
            Count(n, Modifier.align(Alignment.TopEnd).offset(9.dp, (-5).dp))
        }
        Text(t.label, Modifier.offset(y = 15.dp).graphicsLayer { alpha = fade }, color = col, fontSize = 11.sp, lineHeight = 14.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Medium, maxLines = 1, softWrap = false)
    }
}

@Composable
private fun SearchBtn(haze: HazeState, modifier: Modifier) {
    val src = remember { MutableInteractionSource() }
    val down by src.collectIsPressedAsState()
    val s by animateFloatAsState(if (down) 0.88f else 1f, spring(0.42f, 600f), label = "appui")
    Box(modifier.size(TALL).scale(s).glass(haze, CircleShape).clickable(src, null, role = Role.Button) { Bar.search = true }, Alignment.Center) {
        Icon(Icons.Rounded.Search, "Rechercher", Modifier.size(26.dp), tint = C.text)
    }
}

// ---------- recherche ----------

/** La recherche s'ouvre en cercle depuis son bouton. */
@Composable
fun SearchHost() {
    val p by animateFloatAsState(if (Bar.search) 1f else 0f, tween(if (Bar.search) 420 else 280, easing = FastOutSlowInEasing), label = "recherche")
    if (p <= 0f && !Bar.search) return
    val d = LocalDensity.current
    val foot = WindowInsets.navigationBars.getBottom(d)
    BackHandler(Bar.search) { Bar.search = false }
    Box(
        Modifier.fillMaxSize().graphicsLayer {
            val r0 = 30.dp.toPx()
            val cx = size.width - 16.dp.toPx() - r0
            val cy = size.height - foot - 10.dp.toPx() - r0
            val r = r0 + (hypot(cx, cy) - r0) * p
            clip = p < 1f
            shape = GenericShape { _, _ -> addOval(Rect(Offset(cx, cy), r)) }
            alpha = (p * 5f).coerceAtMost(1f)
        }.background(C.panel).pointerInput(Unit) { detectTapGestures { } },
    ) { SearchScreen() }
}

private val MARKS = Regex("\\p{Mn}+")
private fun flat(s: String) = MARKS.replace(Normalizer.normalize(s, Normalizer.Form.NFD), "").lowercase()

@Composable
private fun SearchScreen() {
    var q by remember { mutableStateOf("") }
    val focus = remember { FocusRequester() }
    val keys = LocalFocusManager.current
    LaunchedEffect(Unit) {
        delay(180)
        try { focus.requestFocus() } catch (e: IllegalStateException) { }
    }
    fun go(f: () -> Unit) {
        keys.clearFocus()
        Bar.search = false
        f()
    }
    fun server(id: String) = go { Nav.tab = Tab.HOME; Nav.server = id }
    fun channel(c: Channel) = if (c.type == "voice") server(c.server) else go { Lapid.openChat(Target(c.id, c.server, null)) }
    val k = flat(q.trim().removePrefix("@").removePrefix("#"))
    val known = (Lapid.dms.map { it.other } + Lapid.friends.filter { it.status == "accepted" }.map { it.other }).distinct()
    val people = if (k.isEmpty()) known.take(6) else known.filter { u -> Lapid.prof(u).let { flat(it.shown).contains(k) || flat(it.name).contains(k) } }
    val chans = if (k.isEmpty()) emptyList() else Lapid.servers.flatMap { Lapid.channels[it.id] ?: emptyList() }.filter { flat(it.name).contains(k) }.take(30)
    val servers = if (k.isEmpty()) emptyList() else Lapid.servers.filter { flat(it.name).contains(k) }
    Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().imePadding()) {
        LazyColumn(Modifier.weight(1f).fillMaxWidth(), contentPadding = PaddingValues(12.dp, 14.dp)) {
            item("titre") { H("Rechercher", 32, Modifier.padding(start = 6.dp, bottom = 10.dp)) }
            if (people.isNotEmpty()) item("p") { Title(if (k.isEmpty()) "Récents" else "Personnes") }
            items(people, key = { "p$it" }) { u ->
                Hit(Lapid.prof(u).shown, statusLabel(presenceOf(u)), Modifier.animateItem(), { Avatar(u, 42.dp, true) }) { go { Nav.dm(u) } }
            }
            if (chans.isNotEmpty()) item("c") { Title("Salons") }
            items(chans, key = { "c" + it.id }) { c ->
                Hit(c.name, Lapid.servers.firstOrNull { it.id == c.server }?.name ?: "", Modifier.animateItem(), {
                    Box(Modifier.size(42.dp).clip(RoundedCornerShape(14.dp)).background(C.raised), Alignment.Center) {
                        Icon(if (c.type == "voice") Icons.AutoMirrored.Rounded.VolumeUp else Icons.Rounded.Tag, null, Modifier.size(22.dp), tint = C.mut)
                    }
                }) { channel(c) }
            }
            if (servers.isNotEmpty()) item("s") { Title("Serveurs") }
            items(servers, key = { "s" + it.id }) { s -> Hit(s.name, "Serveur", Modifier.animateItem(), { Pic(s.icon, s.name, 42.dp, radius = 14.dp) }) { server(s.id) } }
            if (people.isEmpty() && chans.isEmpty() && servers.isEmpty()) item("vide") {
                if (k.isEmpty()) Empty(Icons.Rounded.Search, "Cherche dans Lapid", "Tes amis, tes conversations, tes salons et tes serveurs.")
                else Empty(Icons.Rounded.Search, "Aucun résultat", "Rien ne correspond à « ${q.trim()} ».")
            }
        }
        Row(Modifier.fillMaxWidth().padding(16.dp, 8.dp, 16.dp, 10.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
            Field(q, { q = it }, "Ami, salon ou serveur", Modifier.weight(1f).focusRequester(focus), onDone = {
                people.firstOrNull()?.let { u -> go { Nav.dm(u) } } ?: chans.firstOrNull()?.let { channel(it) } ?: servers.firstOrNull()?.let { server(it.id) }
            })
            IconBtn(Icons.Rounded.Close, "Fermer la recherche", Modifier.clip(CircleShape).background(C.high), C.text) { go { } }
        }
    }
}

@Composable
private fun Title(t: String) = Text(t, Modifier.padding(start = 8.dp, top = 14.dp, bottom = 6.dp), color = C.mut, fontSize = 13.sp, fontWeight = FontWeight.Bold)

@Composable
private fun Hit(name: String, sub: String, modifier: Modifier, pic: @Composable () -> Unit, click: () -> Unit) {
    Row(modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).clickable { click() }.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
        pic()
        Column(Modifier.weight(1f).padding(start = 14.dp)) {
            Text(name, fontSize = 17.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Sub(sub, max = 1)
        }
    }
}
