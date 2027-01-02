@file:OptIn(ExperimentalFoundationApi::class, ExperimentalLayoutApi::class)

package tc.gt.lapid

import android.Manifest
import android.content.ContentValues
import android.content.Intent
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.InsertDriveFile
import androidx.compose.material.icons.automirrored.rounded.Reply
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AddReaction
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Poll
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Tag
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalTextStyle
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import java.io.File
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

val EMOJIS = listOf("❤️", "😂", "🔥", "👍", "😭", "💀", "🎉", "👀", "😍", "🤔", "😡", "🙏", "👏", "💯", "✅", "❌", "🤣", "😊", "😎", "🥺", "😴", "🤯", "🥳", "👎")

private val zone: ZoneId get() = ZoneId.systemDefault()
fun hour(i: Instant): String = DateTimeFormatter.ofPattern("HH:mm").withZone(zone).format(i)
fun day(i: Instant): String {
    val d = i.atZone(zone).toLocalDate()
    return when (d) {
        LocalDate.now() -> tr("Aujourd'hui")
        LocalDate.now().minusDays(1) -> tr("Hier")
        else -> DateTimeFormatter.ofPattern(if (Lang.en) "EEEE, MMMM d, yyyy" else "EEEE d MMMM yyyy", Lang.locale).format(d)
    }
}

// ---------- Markdown ----------

private val MD = Regex(
    "```(?:[a-z0-9+#-]*\\n)?([\\s\\S]*?)```|`([^`\\n]+)`|\\[([^\\]\\n]+)]\\((https?://[^\\s)]+)\\)|(https?://[^\\s<]+[^\\s<.,;:!?)\\]'\"])|" +
        "\\*\\*(.+?)\\*\\*|__(.+?)__|~~(.+?)~~|\\|\\|(.+?)\\|\\||\\*(?!\\s)(.+?)\\*|(?<![\\w@])(@[\\w.-]{2,32})",
    RegexOption.IGNORE_CASE,
)
private val LINK get() = TextLinkStyles(SpanStyle(color = Color(if (Look.light) 0xFF1D5FAE else 0xFF6BB2FF)))

private fun AnnotatedString.Builder.inline(s: String, spoil: Boolean, depth: Int = 0) {
    if (depth > 6) {
        append(s)
        return
    }
    var at = 0
    MD.findAll(s).forEach { m ->
        append(s.substring(at, m.range.first))
        at = m.range.last + 1
        val g = m.groupValues
        fun span(st: SpanStyle, t: String) = withStyle(st) { inline(t, spoil, depth + 1) }
        val code = SpanStyle(fontFamily = FontFamily.Monospace, background = C.base, fontSize = 13.sp)
        when {
            m.value.startsWith("```") -> withStyle(code) { append(g[1].trimEnd()) }
            g[2].isNotEmpty() -> withStyle(code) { append(g[2]) }
            g[3].isNotEmpty() -> withLink(LinkAnnotation.Url(g[4], LINK)) { append(g[3]) }
            g[5].isNotEmpty() -> withLink(LinkAnnotation.Url(g[5], LINK)) { append(g[5]) }
            g[6].isNotEmpty() -> span(SpanStyle(fontWeight = FontWeight.Bold), g[6])
            g[7].isNotEmpty() -> span(SpanStyle(textDecoration = TextDecoration.Underline), g[7])
            g[8].isNotEmpty() -> span(SpanStyle(textDecoration = TextDecoration.LineThrough), g[8])
            g[9].isNotEmpty() -> if (spoil) span(SpanStyle(background = C.high), g[9]) else withStyle(SpanStyle(background = C.high, color = Color.Transparent)) { append(g[9]) }
            g[10].isNotEmpty() -> span(SpanStyle(fontStyle = FontStyle.Italic), g[10])
            else -> withStyle(SpanStyle(color = C.flameText, background = C.flame.copy(alpha = 0.15f), fontWeight = FontWeight.SemiBold)) { append(m.value) }
        }
    }
    append(s.substring(at))
}

fun markdown(s: String, spoil: Boolean): AnnotatedString = buildAnnotatedString {
    if (s.contains("```")) {
        inline(s, spoil)
        return@buildAnnotatedString
    }
    s.split("\n").forEachIndexed { i, l ->
        if (i > 0) append("\n")
        fun big(size: Int, t: String) = withStyle(SpanStyle(fontSize = size.sp, fontWeight = FontWeight.ExtraBold)) { inline(t, spoil) }
        when {
            l.startsWith("### ") -> big(17, l.drop(4))
            l.startsWith("## ") -> big(20, l.drop(3))
            l.startsWith("# ") -> big(24, l.drop(2))
            l.startsWith("-# ") -> withStyle(SpanStyle(fontSize = 12.sp, color = C.mut)) { inline(l.drop(3), spoil) }
            l.startsWith("> ") -> withStyle(SpanStyle(color = C.mut)) { append("▎ "); inline(l.drop(2), spoil) }
            l.startsWith("- ") || l.startsWith("* ") -> { append("  • "); inline(l.drop(2), spoil) }
            else -> inline(l, spoil)
        }
    }
}

@Composable
fun Md(text: String, size: Int = 16) {
    var spoil by remember(text) { mutableStateOf(false) }
    val a = remember(text, spoil) { markdown(text, spoil) }
    val hidden = !spoil && text.contains("||")
    Text(a, if (hidden) Modifier.clickable { spoil = true } else Modifier, fontSize = size.sp, lineHeight = (size * 1.4f).sp)
}

// ---------- Conversation ----------

@Composable
fun ChatScreen(c: Chat) {
    val list = rememberLazyListState()
    var menu by remember { mutableStateOf<Msg?>(null) }
    var image by remember { mutableStateOf<String?>(null) }
    val msgs = c.msgs.asReversed()
    LaunchedEffect(c) { Extra.open(c.t) }
    val nearEnd by remember(c) { derivedStateOf { list.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0 >= list.layoutInfo.totalItemsCount - 6 } }
    LaunchedEffect(nearEnd, c.loading) { if (nearEnd && !c.loading && c.msgs.isNotEmpty()) Lapid.older() }
    val newest = c.msgs.lastOrNull()?.id
    LaunchedEffect(newest) { if (list.firstVisibleItemIndex < 4 || c.msgs.lastOrNull()?.user == Api.uid) list.animateScrollToItem(0) }

    Column(Modifier.fillMaxSize().background(C.base)) {
        ChatHeader(c)
        EphBar(c)
        Box(Modifier.weight(1f).fillMaxWidth().wall(c.t.id)) {
            LazyColumn(Modifier.fillMaxSize(), list, reverseLayout = true, contentPadding = PaddingValues(vertical = 10.dp)) {
                itemsIndexed(msgs, key = { _, m -> m.id }) { i, m ->
                    val prev = msgs.getOrNull(i + 1)
                    val newDay = prev == null || prev.time.atZone(zone).toLocalDate() != m.time.atZone(zone).toLocalDate()
                    val head = newDay || prev!!.user != m.user || m.time.epochSecond - prev.time.epochSecond > 420 || m.reply != null
                    Column {
                        if (newDay) DaySeparator(day(m.time))
                        MessageRow(c, m, head, { menu = m }, { image = it })
                    }
                }
                if (!c.loading && !c.more) item("intro") { Intro(c) }
                if (c.loading) item("load") { ChatSkeleton(c.msgs.isNotEmpty()) }
            }
        }
        TypingLine(c)
        val d = Lapid.dms.firstOrNull { it.id == c.t.id }
        if (d != null && Lapid.isRequest(d)) RequestBar(d) else Composer(c)
    }
    PackHost(c)
    menu?.let { m -> MessageMenu(c, m) { menu = null } }
    image?.let { u -> Viewer(u) { image = null } }
}

@Composable
private fun ChatHeader(c: Chat) {
    val ch = c.t.server?.let { Lapid.channel(c.t.id) }
    // Le fond de l'en-tête passe sous la barre d'état : une seule surface, sans démarcation.
    Row(
        Modifier.fillMaxWidth().background(C.panel).statusBarsPadding().height(60.dp).padding(end = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconBtn(Icons.AutoMirrored.Rounded.ArrowBack, "Retour", tint = C.text) { Nav.back() }
        if (c.t.other != null) {
            Row(Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).clickable { Nav.profile = c.t.other }.padding(4.dp), verticalAlignment = Alignment.CenterVertically) {
                Avatar(c.t.other, 36.dp, true)
                Spacer(Modifier.width(12.dp))
                Column {
                    H(Lapid.prof(c.t.other).shown, 18, max = 1)
                    Sub(statusLabel(presenceOf(c.t.other)), max = 1)
                }
            }
            PinsButton(c)
            IconBtn(Icons.Rounded.Call, "Appeler", tint = C.flame) { MainActivity.need(Manifest.permission.RECORD_AUDIO) { if (it) { Rtc.call(c.t); Nav.call = true } } }
            MoreButton()
        } else {
            Icon(Icons.Rounded.Tag, null, Modifier.size(22.dp), tint = C.mut)
            Spacer(Modifier.width(8.dp))
            Column(Modifier.weight(1f)) {
                H(ch?.name ?: tr("salon"), 18, max = 1)
                if (!ch?.topic.isNullOrBlank()) Sub(ch!!.topic!!, max = 1)
            }
            PinsButton(c)
            MoreButton()
        }
    }
    Box(Modifier.fillMaxWidth().height(1.dp).background(C.line))
}

@Composable
private fun Intro(c: Chat) {
    Column(Modifier.padding(20.dp)) {
        if (c.t.other != null) Avatar(c.t.other, 72.dp)
        else Box(Modifier.size(64.dp).clip(CircleShape).background(C.high), Alignment.Center) { Icon(Icons.Rounded.Tag, null, Modifier.size(34.dp)) }
        Spacer(Modifier.height(14.dp))
        H(if (c.t.other != null) Lapid.prof(c.t.other).shown else tr("Bienvenue dans #${Lapid.channel(c.t.id)?.name ?: ""}"), 28, max = 3)
        Spacer(Modifier.height(6.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Lock, null, Modifier.size(14.dp), tint = C.mut)
            Spacer(Modifier.width(6.dp))
            Sub("Les messages sont chiffrés de bout en bout.")
        }
    }
}

@Composable
private fun DaySeparator(t: String) {
    Row(Modifier.fillMaxWidth().padding(16.dp, 14.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.weight(1f).height(1.dp).background(C.line))
        Text(t, Modifier.padding(horizontal = 12.dp), color = C.mut, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        Box(Modifier.weight(1f).height(1.dp).background(C.line))
    }
}

@Composable
private fun MessageRow(c: Chat, m: Msg, head: Boolean, onMenu: () -> Unit, onImage: (String) -> Unit) {
    val mine = m.user == Api.uid
    val mention = !mine && Lapid.me != null && m.text?.contains("@" + Lapid.me!!.name, true) == true
    val blocked = m.user in Lapid.blocks
    Column(
        Modifier.fillMaxWidth().then(if (mention) Modifier.background(C.soft) else Modifier)
            .combinedClickable(onLongClick = onMenu, onClick = { if (m.failed) onMenu() })
            .padding(start = 14.dp, end = 14.dp, top = if (head) 10.dp else 2.dp, bottom = 2.dp),
    ) {
        if (m.reply != null) Quote(c, m.reply)
        Row {
            Box(Modifier.width(52.dp)) { if (head) Avatar(m.user, 40.dp, modifier = Modifier.clickable { Nav.profile = m.user }) }
            Column(Modifier.weight(1f)) {
                if (head) Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(m.embed?.bot?.takeIf { it.isNotBlank() } ?: Lapid.prof(m.user).shown, Modifier.weight(1f, false), color = Roles.color(c.t.server, m.user) ?: C.text, fontWeight = FontWeight.Bold, fontSize = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    if (!m.embed?.bot.isNullOrBlank()) Text("APP", Modifier.padding(start = 6.dp).clip(RoundedCornerShape(5.dp)).background(C.brand).padding(horizontal = 5.dp), color = C.onBrand, fontSize = 10.sp, fontWeight = FontWeight.Bold, lineHeight = 15.sp)
                    Text(hour(m.time), Modifier.padding(start = 8.dp), color = C.mut, fontSize = 12.sp)
                }
                if (blocked) {
                    Sub("Message d'un utilisateur bloqué")
                    return@Column
                }
                if (m.id in Extra.pins) Text("Épinglé", color = C.flame, fontSize = 12.sp, lineHeight = 15.sp, fontWeight = FontWeight.SemiBold)
                if (m.forwarded) Sub("Transféré")
                Box(Modifier.graphicsLayer { alpha = if (m.pending) 0.55f else 1f }) { Body(c, m, onImage) }
                if (m.failed) Text("Non envoyé · touche pour réessayer", color = C.bad, fontSize = 12.sp)
                Reactions(c, m)
            }
        }
    }
}

@Composable
private fun Quote(c: Chat, id: String) {
    val r = c.msgs.firstOrNull { it.id == id } ?: c.refs[id]
    Row(Modifier.padding(start = 20.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.AutoMirrored.Rounded.Reply, null, Modifier.size(16.dp), tint = C.mut)
        Spacer(Modifier.width(8.dp))
        if (r == null) Sub(if (c.refs.containsKey(id)) "Message supprimé ou inaccessible" else "…")
        else {
            Text(AnnotatedString(Lapid.prof(r.user).shown), fontSize = 13.sp, fontWeight = FontWeight.Bold, color = C.mut)
            Spacer(Modifier.width(6.dp))
            Sub(Lapid.preview(r).replace("\n", " "), max = 1)
        }
    }
}

private val YT = Regex("(?:youtube\\.com/(?:watch\\?(?:\\S*&)?v=|shorts/|live/)|youtu\\.be/)([\\w-]{11})")
private val IMG = Regex("https?://\\S+\\.(?:png|jpe?g|gif|webp)(?:\\?\\S*)?", RegexOption.IGNORE_CASE)

@Composable
private fun Body(c: Chat, m: Msg, onImage: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        if (m.locked) Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Lock, null, Modifier.size(15.dp), tint = C.mut)
            Spacer(Modifier.width(6.dp))
            Sub("Message chiffré, clé indisponible sur cet appareil")
        }
        if (!m.text.isNullOrEmpty()) {
            val only = IMG.matchEntire(m.text.trim()) != null
            if (!only) {
                val big = m.text.length < 14 && m.text.none { it.isLetterOrDigit() || it in "!?.,:;-_()" } && m.text.any { it.code > 0x2000 }
                Md(m.text, if (big) 40 else 16)
                if (m.edited) Text("modifié", color = C.mut, fontSize = 11.sp, lineHeight = 13.sp)
            }
            IMG.find(m.text)?.let { Photo(it.value, onImage) }
            YT.find(m.text)?.let { Video(it.groupValues[1]) }
            if (!m.pending && m.text.startsWith(Pack.GAME)) GameCard(m.id)
        }
        m.image?.let { Photo(it, onImage) }
        m.poll?.let { PollCard(c, m, it) }
        m.file?.let { if (it.voice || it.mime.startsWith("audio/")) Voice(it) else FileCard(it) }
        m.embed?.let { EmbedCard(it, onImage) }
    }
}

@Composable
private fun Photo(url: String, onImage: (String) -> Unit) {
    var done by remember(url) { mutableStateOf(false) }
    Box(Modifier.clip(RoundedCornerShape(16.dp)).background(C.raised).clickable { onImage(url) }) {
        AsyncImage(
            url, "Image", Modifier.widthIn(max = 280.dp).heightIn(min = 60.dp, max = 340.dp),
            onSuccess = { done = true }, onError = { done = true }, contentScale = ContentScale.Fit,
        )
        if (!done) Bone(Modifier.size(240.dp, 180.dp), RoundedCornerShape(16.dp))
    }
}

@Composable
private fun Video(id: String) {
    var done by remember(id) { mutableStateOf(false) }
    val ctx = LocalContext.current
    Box(
        Modifier.widthIn(max = 300.dp).fillMaxWidth().aspectRatio(16f / 9f).clip(RoundedCornerShape(16.dp)).background(C.raised)
            .clickable { try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/watch?v=$id"))) } catch (e: Exception) { Lapid.say("Aucune app pour ouvrir ce lien") } },
        Alignment.Center,
    ) {
        if (!done) Bone(Modifier.fillMaxSize(), RoundedCornerShape(16.dp))
        AsyncImage("https://i.ytimg.com/vi/$id/hqdefault.jpg", "Vidéo YouTube", Modifier.fillMaxSize(), onSuccess = { done = true }, onError = { done = true }, contentScale = ContentScale.Crop)
        Box(Modifier.size(54.dp).clip(CircleShape).background(C.brand), Alignment.Center) { Icon(Icons.Rounded.PlayArrow, null, Modifier.size(32.dp), tint = C.onBrand) }
    }
}

@Composable
private fun PollCard(c: Chat, m: Msg, p: Poll) {
    val v = c.votes[m.id] ?: emptyMap()
    Column(Modifier.widthIn(max = 340.dp).fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(C.raised).padding(14.dp), Arrangement.spacedBy(8.dp)) {
        Text(AnnotatedString(p.q), fontWeight = FontWeight.Bold, fontSize = 16.sp)
        p.options.forEachIndexed { i, o ->
            val n = v.values.count { it == i }
            val on = v[Api.uid] == i
            Box(
                Modifier.fillMaxWidth().height(IntrinsicSize.Min).clip(RoundedCornerShape(12.dp)).background(C.high)
                    .border(1.5.dp, if (on) C.flame else Color.Transparent, RoundedCornerShape(12.dp)).clickable(!m.pending) { Lapid.vote(m, i) },
            ) {
                if (v.isNotEmpty()) Box(Modifier.fillMaxHeight().fillMaxWidth(n / v.size.toFloat()).background(C.soft))
                Row(Modifier.padding(12.dp, 11.dp)) {
                    Text(AnnotatedString(o), Modifier.weight(1f), fontWeight = FontWeight.Medium)
                    Text(if (v.isEmpty()) "0" else "$n · ${n * 100 / v.size} %", color = C.mut, fontSize = 13.sp)
                }
            }
        }
        Sub("${v.size} vote${if (v.size > 1) "s" else ""}")
    }
}

private fun size(n: Long) = if (n < 1024 * 1024) "${maxOf(1, n / 1024)} " + (if (Lang.en) "KB" else "Ko") else String.format(Lang.locale, if (Lang.en) "%.1f MB" else "%.1f Mo", n / 1048576.0)
fun clock(s: Int): String = if (s >= 3600) String.format(Locale.ROOT, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60) else String.format(Locale.ROOT, "%d:%02d", s / 60, s % 60)

private suspend fun saveFile(f: FileRef) {
    val data = Lapid.download(f)
    val ctx = Vault.app
    withContext(Dispatchers.IO) {
        val name = f.name.replace(Regex("[/\\\\:]"), "_").ifBlank { "fichier" }
        if (Build.VERSION.SDK_INT >= 29) {
            val u = ctx.contentResolver.insert(
                MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, name)
                    if (f.mime.isNotEmpty()) put(MediaStore.Downloads.MIME_TYPE, f.mime)
                },
            ) ?: throw ApiError("Enregistrement impossible")
            ctx.contentResolver.openOutputStream(u)!!.use { it.write(data) }
        } else File(ctx.getExternalFilesDir(null), name).writeBytes(data)
    }
    Lapid.say("Enregistré dans Téléchargements")
}

@Composable
fun FileCard(f: FileRef) {
    var busy by remember { mutableStateOf(false) }
    Row(Modifier.widthIn(max = 320.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(C.raised).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(Icons.AutoMirrored.Rounded.InsertDriveFile, null, Modifier.size(30.dp), tint = C.flame)
        Column(Modifier.weight(1f).padding(horizontal = 10.dp)) {
            Text(f.name, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Sub(size(f.size))
        }
        if (busy) Bone(Modifier.padding(8.dp).size(28.dp))
        else IconBtn(Icons.Rounded.Download, "Télécharger", tint = C.text) { busy = true; Lapid.act { try { saveFile(f) } finally { busy = false } } }
    }
}

@Composable
private fun Voice(f: FileRef) {
    var player by remember { mutableStateOf<MediaPlayer?>(null) }
    var playing by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    var at by remember { mutableIntStateOf(0) }
    var total by remember { mutableIntStateOf(f.dur * 1000) }
    DisposableEffect(f.path) { onDispose { player?.release(); player = null } }
    LaunchedEffect(playing) { while (playing) { at = player?.currentPosition ?: 0; delay(100) } }
    Row(Modifier.width(260.dp).clip(CircleShape).background(C.raised).padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(42.dp).clip(CircleShape).background(C.brand).clickable(!busy) {
            val p = player
            if (p != null) {
                if (playing) p.pause() else p.start()
                playing = !playing
            } else {
                busy = true
                Lapid.act {
                    try {
                        val file = File(Vault.app.cacheDir, "v" + f.path.hashCode())
                        if (!file.exists()) { val d = Lapid.download(f); withContext(Dispatchers.IO) { file.writeBytes(d) } }
                        val n = MediaPlayer()
                        withContext(Dispatchers.IO) { n.setDataSource(file.path); n.prepare() }
                        if (n.duration > 0) total = n.duration
                        n.setOnCompletionListener { playing = false; at = 0 }
                        n.start()
                        player = n
                        playing = true
                    } finally {
                        busy = false
                    }
                }
            }
        }, Alignment.Center) {
            if (busy) Icon(Icons.Rounded.PlayArrow, "Chargement", Modifier.size(26.dp), tint = C.onBrand.copy(alpha = 0.5f))
            else Icon(if (playing) Icons.Rounded.Pause else Icons.Rounded.PlayArrow, "Lecture", Modifier.size(26.dp), tint = C.onBrand)
        }
        Box(Modifier.weight(1f).padding(horizontal = 12.dp).height(5.dp).clip(CircleShape).background(C.high)) {
            if (busy) Bone(Modifier.fillMaxSize())
            Box(Modifier.fillMaxHeight().fillMaxWidth(if (total > 0) (at / total.toFloat()).coerceIn(0f, 1f) else 0f).background(C.brand))
        }
        Text(clock((if (at > 0) at else total) / 1000), Modifier.padding(end = 10.dp), color = C.mut, fontSize = 13.sp)
    }
}

@Composable
fun EmbedCard(e: Embed, onImage: (String) -> Unit) {
    Row(Modifier.widthIn(max = 380.dp).height(IntrinsicSize.Min).clip(RoundedCornerShape(14.dp)).background(C.raised)) {
        Box(Modifier.width(4.dp).fillMaxHeight().background(hex(e.color) ?: C.flame))
        Column(Modifier.padding(14.dp), Arrangement.spacedBy(6.dp)) {
            Row {
                Column(Modifier.weight(1f), Arrangement.spacedBy(5.dp)) {
                    if (!e.author.isNullOrBlank()) Text(AnnotatedString(e.author), fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    if (!e.title.isNullOrBlank()) Text(AnnotatedString(e.title), fontSize = 17.sp, fontWeight = FontWeight.Bold)
                    if (!e.desc.isNullOrBlank()) Md(e.desc, 14)
                }
                if (e.thumb != null) AsyncImage(e.thumb, null, Modifier.padding(start = 10.dp).size(64.dp).clip(RoundedCornerShape(10.dp)), contentScale = ContentScale.Crop)
            }
            // Hauteur fixe : IntrinsicSize ne peut pas mesurer une image distante.
            if (e.image != null) AsyncImage(e.image, null, Modifier.fillMaxWidth().height(180.dp).clip(RoundedCornerShape(10.dp)).clickable { onImage(e.image) }, contentScale = ContentScale.Crop)
            if (!e.footer.isNullOrBlank()) Sub(e.footer, max = 4)
        }
    }
}

@Composable
private fun Reactions(c: Chat, m: Msg) {
    val rx = c.reactions.filter { it.msg == m.id }
    if (rx.isEmpty()) return
    FlowRow(Modifier.padding(top = 6.dp), Arrangement.spacedBy(6.dp), Arrangement.spacedBy(6.dp)) {
        rx.groupBy { it.emoji }.forEach { (e, l) ->
            val on = l.any { it.user == Api.uid }
            Row(
                Modifier.clip(CircleShape).background(if (on) C.flame.copy(alpha = 0.18f) else C.raised).border(1.dp, if (on) C.flame else C.line, CircleShape)
                    .clickable { Lapid.react(m, e) }.padding(10.dp, 4.dp), verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(e, fontSize = 15.sp)
                Text("${l.size}", Modifier.padding(start = 6.dp), fontSize = 13.sp, fontWeight = FontWeight.Bold, color = if (on) C.flameText else C.mut)
            }
        }
    }
}

@Composable
private fun MessageMenu(c: Chat, m: Msg, close: () -> Unit) {
    val clip = LocalClipboardManager.current
    val mine = m.user == Api.uid
    var all by remember { mutableStateOf(false) }
    Sheet(close) {
        if (!m.pending && !m.failed) {
            FlowRow(Modifier.fillMaxWidth().padding(bottom = 8.dp), Arrangement.SpaceBetween, Arrangement.spacedBy(8.dp), maxItemsInEachRow = 6) {
                (if (all) EMOJIS else EMOJIS.take(5)).forEach { e ->
                    Box(Modifier.size(48.dp).clip(CircleShape).background(C.raised).clickable { Lapid.react(m, e); close() }, Alignment.Center) { Text(e, fontSize = 23.sp, lineHeight = 28.sp) }
                }
                if (!all) Box(Modifier.size(48.dp).clip(CircleShape).background(C.raised).clickable { all = true }, Alignment.Center) { Icon(Icons.Rounded.AddReaction, "Plus d'émojis", tint = C.mut) }
            }
            MenuRow(Icons.AutoMirrored.Rounded.Reply, "Répondre") { c.reply = m; c.editing = null; close() }
            PinRow(c, m, close)
        }
        if (m.failed) MenuRow(Icons.Rounded.Refresh, "Réessayer") { Lapid.retry(m); close() }
        if (!m.text.isNullOrEmpty()) MenuRow(Icons.Rounded.ContentCopy, "Copier le texte") { clip.setText(AnnotatedString(m.text)); close() }
        if (mine && !m.pending && !m.failed && !m.text.isNullOrEmpty() && m.embed == null) MenuRow(Icons.Rounded.Edit, "Modifier") { c.editing = m; c.reply = null; close() }
        if (!m.pending && (mine || c.t.server != null)) MenuRow(Icons.Rounded.Delete, "Supprimer", true) { Lapid.delete(m); close() }
        if (!m.pending && !m.failed) ReportRow(m.user, m, close)
    }
}

@Composable
private fun TypingLine(c: Chat) {
    val who = c.typing.keys.toList()
    Row(Modifier.fillMaxWidth().height(if (who.isEmpty()) 4.dp else 24.dp).padding(horizontal = 18.dp), verticalAlignment = Alignment.CenterVertically) {
        if (who.isNotEmpty()) {
            Dots(C.flame)
            Spacer(Modifier.width(10.dp))
            Sub(tr(if (who.size > 3) "Plusieurs personnes écrivent" else who.joinToString(", ") { Lapid.prof(it).shown } + if (who.size > 1) " écrivent" else " est en train d'écrire"), max = 1)
        }
    }
}

@Composable
private fun RequestBar(d: Dm) {
    Column(Modifier.fillMaxWidth().background(C.panel).navigationBarsPadding().padding(16.dp)) {
        Text("${Lapid.prof(d.other).shown} veut t'envoyer des messages.", fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(12.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Btn("Accepter", Modifier.weight(1f)) { Lapid.act { Lapid.acceptDm(d.id) } }
            Btn("Bloquer", Modifier.weight(1f), "soft") { Lapid.act({ Nav.back() }) { Lapid.block(d.other) } }
        }
    }
}

@Composable
private fun Composer(c: Chat) {
    var field by remember(c) { mutableStateOf(TextFieldValue(Vault.prefs.getString("draft:" + c.t.id, "") ?: "")) }
    val text = field.text
    var plus by remember { mutableStateOf(false) }
    var poll by remember { mutableStateOf(false) }
    var embed by remember { mutableStateOf(false) }
    val photos = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { u -> if (u != null) Lapid.sendImage(u) }
    val files = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { u -> if (u != null) Lapid.sendUri(u) }
    LaunchedEffect(c.editing) { c.editing?.let { m -> (m.text ?: "").let { field = TextFieldValue(it, TextRange(it.length)) } } }
    DisposableEffect(c) { onDispose { Vault.prefs.edit().putString("draft:" + c.t.id, if (c.editing != null) "" else field.text).apply() } }

    // Enregistrement vocal
    var rec by remember { mutableStateOf<MediaRecorder?>(null) }
    var secs by remember { mutableIntStateOf(0) }
    val out = remember { File(Vault.app.cacheDir, "enregistrement.m4a") }
    fun stop(send: Boolean) {
        val r = rec ?: return
        rec = null
        val d = secs
        val ok = try { r.stop(); true } catch (e: Exception) { false }
        r.release()
        if (send && ok && d > 0) Lapid.act { Lapid.sendFile(withContext(Dispatchers.IO) { out.readBytes() }, "vocal.m4a", "audio/mp4", true, d) }
    }
    LaunchedEffect(rec) { secs = 0; while (rec != null) { delay(1000); secs++; if (secs >= 300) stop(true) } }
    DisposableEffect(Unit) { onDispose { stop(false) } }
    fun record() = MainActivity.need(Manifest.permission.RECORD_AUDIO) { ok ->
        if (!ok) return@need Lapid.say("Autorise le micro pour envoyer un vocal")
        if (Rtc.active) return@need Lapid.say("Termine d'abord ton appel")
        try {
            @Suppress("DEPRECATION")
            val r = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(Vault.app) else MediaRecorder()
            r.setAudioSource(MediaRecorder.AudioSource.MIC)
            r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            r.setAudioEncodingBitRate(64000)
            r.setAudioSamplingRate(44100)
            r.setOutputFile(out.path)
            r.prepare()
            r.start()
            rec = r
        } catch (e: Exception) {
            Lapid.say("Micro indisponible")
        }
    }
    fun submit() {
        val e = c.editing
        val v = field.text
        field = TextFieldValue("")
        if (e != null) { Lapid.edit(e, v); c.editing = null } else Pack.run(v)?.let { Lapid.send(it) }
    }

    if (!E2E.ready) {
        Row(Modifier.fillMaxWidth().background(C.panel).navigationBarsPadding().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Tes messages sont verrouillés sur ce téléphone.", Modifier.weight(1f))
            Btn("Déverrouiller") { Nav.unlock = true }
        }
        return
    }
    Column(Modifier.fillMaxWidth().background(C.panel).windowInsetsPadding(WindowInsets.ime.union(WindowInsets.navigationBars))) {
        val bar = c.editing ?: c.reply
        if (bar != null) Row(Modifier.fillMaxWidth().padding(start = 18.dp, end = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Sub(tr((if (c.editing != null) "Modifier : " else "Réponse à ${Lapid.prof(bar.user).shown} : ") + Lapid.preview(bar).replace("\n", " ")), Modifier.weight(1f), 1)
            IconBtn(Icons.Rounded.Close, "Annuler", size = 18.dp) { if (c.editing != null) field = TextFieldValue(""); c.editing = null; c.reply = null }
        }
        if (rec == null && !field.selection.collapsed) FormatBar(field) { field = it }
        Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.Bottom) {
            if (rec != null) {
                IconBtn(Icons.Rounded.Delete, "Annuler le vocal", tint = C.bad) { stop(false) }
                Row(Modifier.weight(1f).height(44.dp).clip(CircleShape).background(C.raised).padding(horizontal = 16.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
                    Dots(C.bad)
                    Text("Enregistrement  ${clock(secs)}", fontWeight = FontWeight.SemiBold)
                }
            } else {
                IconBtn(Icons.Rounded.Add, "Ajouter", tint = C.text) { plus = true }
                BasicTextField(
                    field, { val moved = it.text != field.text; field = it; if (moved && it.text.isNotEmpty()) Lapid.typed() }, Modifier.weight(1f),
                    textStyle = LocalTextStyle.current.copy(color = C.text, fontSize = 16.sp), cursorBrush = SolidColor(C.flame), maxLines = 6,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                    decorationBox = { inner ->
                        Box(Modifier.heightIn(min = 44.dp).clip(RoundedCornerShape(22.dp)).background(C.raised).padding(16.dp, 11.dp), Alignment.CenterStart) {
                            if (text.isEmpty()) Text("Écris un message", color = C.mut, fontSize = 16.sp)
                            inner()
                        }
                    },
                )
            }
            Spacer(Modifier.width(6.dp))
            val send = rec != null || text.isNotBlank()
            Box(Modifier.size(44.dp).clip(CircleShape).then(if (send) Modifier.background(C.brand) else Modifier.background(C.raised)).clickable { if (rec != null) stop(true) else if (send) submit() else record() }, Alignment.Center) {
                Icon(if (send) Icons.AutoMirrored.Rounded.Send else Icons.Rounded.Mic, if (send) "Envoyer" else "Message vocal", Modifier.size(22.dp), tint = if (send) C.onBrand else C.text)
            }
        }
    }
    if (plus) Sheet({ plus = false }) {
        MenuRow(Icons.Rounded.Image, "Image") { plus = false; photos.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
        MenuRow(Icons.AutoMirrored.Rounded.InsertDriveFile, "Fichier (10 Mo maximum, chiffré)") { plus = false; files.launch("*/*") }
        MenuRow(Icons.Rounded.Poll, "Sondage") { plus = false; poll = true }
        EmbedRow { plus = false; embed = true }
        PlusRows(field.text, { plus = false }) { field = TextFieldValue("") }
    }
    if (poll) PollSheet { poll = false }
    if (embed) EmbedSheet { embed = false }
}

@Composable
private fun PollSheet(close: () -> Unit) {
    var q by remember { mutableStateOf("") }
    val o = remember { mutableStateListOf("", "") }
    Sheet(close) {
        H("Créer un sondage")
        Spacer(Modifier.height(16.dp))
        Field(q, { q = it.take(300) }, "On joue à quoi ce soir ?", label = "Question")
        Spacer(Modifier.height(12.dp))
        o.indices.forEach { i -> Field(o[i], { o[i] = it.take(100) }, "Réponse ${i + 1}", Modifier.padding(bottom = 8.dp)) }
        if (o.size < 10) Btn("Ajouter une réponse", Modifier.fillMaxWidth(), "soft", Icons.Rounded.Add) { o.add("") }
        Spacer(Modifier.height(10.dp))
        val l = o.map { it.trim() }.filter { it.isNotEmpty() }
        Btn("Publier", Modifier.fillMaxWidth(), enabled = q.isNotBlank() && l.size >= 2) { Lapid.poll(q.trim(), l); close() }
    }
}

@Composable
fun Viewer(url: String, close: () -> Unit) {
    var z by remember { mutableFloatStateOf(1f) }
    var o by remember { mutableStateOf(Offset.Zero) }
    BackHandler { close() }
    Box(Modifier.fillMaxSize().background(Color.Black).pointerInput(Unit) {
        detectTransformGestures { _, pan, zoom, _ ->
            z = (z * zoom).coerceIn(1f, 6f)
            o = if (z == 1f) Offset.Zero else o + pan
        }
    }, Alignment.Center) {
        AsyncImage(url, "Image", Modifier.fillMaxSize().graphicsLayer { scaleX = z; scaleY = z; translationX = o.x; translationY = o.y }, contentScale = ContentScale.Fit)
        IconBtn(Icons.Rounded.Close, "Fermer", Modifier.align(Alignment.TopEnd).statusBarsPadding().padding(8.dp).background(Color(0x80000000), CircleShape), Color.White) { close() }
    }
}
