package tc.gt.lapid

import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Paint
import android.net.Uri
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Brush
import androidx.compose.material.icons.rounded.Event
import androidx.compose.material.icons.rounded.GridOn
import androidx.compose.material.icons.rounded.Leaderboard
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.PhotoLibrary
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Timer
import androidx.compose.material.icons.rounded.Wallpaper
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PointMode
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.time.Instant
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlin.math.floor
import kotlin.math.sqrt

private val here: ZoneId get() = ZoneId.systemDefault()
private fun LocalDateTime.instant(): Instant = atZone(here).toInstant()
private fun moment(i: Instant) = day(i) + two(" à ", " at ") + hour(i)

private fun pickDate(ctx: Context, at: LocalDateTime, done: (LocalDateTime) -> Unit) {
    val d = DatePickerDialog(
        ctx,
        { _, y, m, n -> TimePickerDialog(ctx, { _, h, min -> done(LocalDateTime.of(y, m + 1, n, h, min)) }, at.hour, at.minute, !Lang.en).show() },
        at.year, at.monthValue - 1, at.dayOfMonth,
    )
    d.datePicker.minDate = System.currentTimeMillis() - 1000
    d.show()
}

@Composable
private fun DateField(label: String, at: LocalDateTime, change: (LocalDateTime) -> Unit) {
    val ctx = LocalContext.current
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(label, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = C.mut)
        Btn(moment(at.instant()), Modifier.fillMaxWidth(), "soft", Icons.Rounded.Event) { pickDate(ctx, at, change) }
    }
}

// ---------- entrées dans la conversation ----------

@Composable
fun MoreButton() {
    var open by remember { mutableStateOf(false) }
    IconBtn(Icons.Rounded.MoreVert, two("Plus d’options", "More options")) { open = true }
    if (open) Sheet({ open = false }) {
        fun go(k: String) { open = false; Pack.open = k }
        MenuRow(Icons.Rounded.PhotoLibrary, two("Images, fichiers et liens", "Images, files and links")) { go("media") }
        MenuRow(Icons.Rounded.Timer, two("Messages éphémères", "Disappearing messages")) { go("eph") }
        MenuRow(Icons.Rounded.Schedule, two("Messages programmés", "Scheduled messages")) { go("list") }
        MenuRow(Icons.Rounded.Wallpaper, two("Changer le fond", "Change background")) { go("wall") }
    }
}

@Composable
fun PlusRows(text: String, close: () -> Unit, sent: () -> Unit) {
    MenuRow(Icons.Rounded.Brush, two("Dessin", "Drawing")) { close(); Pack.open = "draw" }
    MenuRow(Icons.Rounded.GridOn, two("Morpion", "Tic-tac-toe")) { close(); Pack.newGame("ttt") }
    MenuRow(Icons.Rounded.GridOn, two("Puissance 4", "Connect Four")) { close(); Pack.newGame("c4") }
    MenuRow(Icons.Rounded.Schedule, two("Envoyer plus tard", "Send later")) { close(); Pack.draft = text; Pack.after = sent; Pack.open = "later" }
}

@Composable
fun EphBar(c: Chat) {
    val n = Pack.eph[c.t.id] ?: return
    Row(Modifier.fillMaxWidth().background(C.raised).clickable { Pack.open = "eph" }.padding(16.dp, 9.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
        Icon(Icons.Rounded.Timer, null, Modifier.size(16.dp), tint = C.mut)
        Sub(two("Messages effacés après ", "Messages deleted after ") + duration(n), max = 1)
    }
}

@Composable
fun PackHost(c: Chat) {
    DisposableEffect(c) { onDispose { Pack.open = null } }
    val close = { Pack.open = null }
    when (Pack.open) {
        "draw" -> DrawDialog(c, close)
        "media" -> MediaSheet(c, close)
        "eph" -> EphSheet(c, close)
        "later" -> LaterSheet(c, close)
        "list" -> ScheduledSheet(close)
        "wall" -> WallSheet(c, close)
    }
}

private class Mark(val sign: String, val label: String, val fr: String, val en: String)

private val MARKS = listOf(
    Mark("**", "B", "Gras", "Bold"), Mark("*", "I", "Italique", "Italic"), Mark("__", "U", "Souligné", "Underline"),
    Mark("~~", "S", "Barré", "Strikethrough"), Mark("`", "{ }", "Code", "Code"), Mark("||", "▒", "Spoiler", "Spoiler"),
)

/** Apparaît au-dessus du champ quand du texte est sélectionné. */
@Composable
fun FormatBar(v: TextFieldValue, change: (TextFieldValue) -> Unit) {
    Row(Modifier.fillMaxWidth().padding(horizontal = 10.dp), Arrangement.spacedBy(4.dp)) {
        MARKS.forEach { m ->
            Box(
                Modifier.size(44.dp).clip(CircleShape).semantics { contentDescription = two(m.fr, m.en) }.clickable {
                    val a = v.selection.min
                    val z = v.selection.max
                    val n = m.sign.length
                    val s = v.text
                    val on = a >= n && z + n <= s.length && s.substring(a - n, a) == m.sign && s.substring(z, z + n) == m.sign
                    change(
                        if (on) TextFieldValue(s.removeRange(z, z + n).removeRange(a - n, a), TextRange(a - n, z - n))
                        else TextFieldValue(s.substring(0, a) + m.sign + s.substring(a, z) + m.sign + s.substring(z), TextRange(a + n, z + n)),
                    )
                },
                Alignment.Center,
            ) {
                Text(
                    m.label, fontSize = 16.sp, fontWeight = if (m.sign == "**") FontWeight.ExtraBold else FontWeight.Medium, fontStyle = if (m.sign == "*") FontStyle.Italic else null,
                    textDecoration = when (m.sign) { "__" -> TextDecoration.Underline; "~~" -> TextDecoration.LineThrough; else -> null },
                )
            }
        }
    }
}

// ---------- messages éphémères ----------

@Composable
private fun EphSheet(c: Chat, close: () -> Unit) = Sheet(close) {
    H(two("Messages éphémères", "Disappearing messages"))
    Spacer(Modifier.height(8.dp))
    Sub(two("Les nouveaux messages de cette conversation s’effacent pour tout le monde après ce délai. Quelqu’un peut toujours faire une capture d’écran.", "New messages in this conversation are deleted for everyone after this time. Someone can still take a screenshot."))
    Spacer(Modifier.height(16.dp))
    Chips(DURATIONS.map { "${it.first}" to two(it.second.first, it.second.second) }, "${Pack.eph[c.t.id] ?: 0}") { close(); Pack.chooseEph(c.t, it.toInt()) }
}

// ---------- messages programmés ----------

@Composable
private fun LaterSheet(c: Chat, close: () -> Unit) {
    var text by remember { mutableStateOf(Pack.draft) }
    var at by remember { mutableStateOf(LocalDateTime.now().plusHours(1)) }
    var busy by remember { mutableStateOf(false) }
    Sheet(close) {
        H(two("Envoyer plus tard", "Send later"))
        Spacer(Modifier.height(8.dp))
        Sub(two("Ton message partira même si Lapid est fermé.", "Your message will be sent even if Lapid is closed."))
        Spacer(Modifier.height(16.dp))
        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Field(text, { text = it.take(4000) }, two("Écris un message", "Write a message"), label = "Message", lines = 6)
            DateField(two("Date et heure", "Date and time"), at) { at = it }
            val now = LocalDateTime.now()
            val evening = now.toLocalDate().atTime(20, 0)
            val quick = listOfNotNull(
                "h" to two("Dans 1 h", "In 1 h"), if (evening.isAfter(now.plusMinutes(1))) "s" to two("Ce soir 20 h", "Tonight 8 pm") else null, "d" to two("Demain 9 h", "Tomorrow 9 am"),
            )
            Chips(quick, "") { k -> at = when (k) { "h" -> LocalDateTime.now().plusHours(1); "s" -> evening; else -> now.toLocalDate().plusDays(1).atTime(9, 0) } }
            Btn(if (busy) "Un instant…" else two("Programmer", "Schedule"), Modifier.fillMaxWidth(), enabled = text.isNotBlank() && !busy) {
                busy = true
                Lapid.act {
                    try {
                        Pack.schedule(c.t, text.trim(), at.instant())
                        Pack.after()
                        Pack.after = {}
                        Lapid.say(two("Message programmé : ", "Message scheduled: ") + moment(at.instant()))
                        close()
                    } finally {
                        busy = false
                    }
                }
            }
            Btn(two("Déjà programmés", "Already scheduled"), Modifier.fillMaxWidth(), "soft") { Pack.open = "list" }
        }
    }
}

private class Planned(val id: String, val place: String, val text: String, val at: Instant, val error: String?)

@Composable
private fun ScheduledSheet(close: () -> Unit) {
    var list by remember { mutableStateOf<List<Planned>?>(null) }
    suspend fun load() {
        list = Api.select("lapid_scheduled", "select=*&order=at").map { o ->
            val ch = o.str("channel_id")?.let { Lapid.channel(it) }
            val dm = o.str("conversation_id")?.let { id -> Lapid.dms.firstOrNull { it.id == id } }
            val t = ch?.let { Target(it.id, it.server, null) } ?: dm?.let { Target(it.id, null, it.other) }
            Planned(
                o.getString("id"), ch?.let { "#" + it.name } ?: dm?.let { "@" + Lapid.prof(it.other).shown } ?: "?",
                t?.let { Lapid.preview(Lapid.read(o, it)) } ?: tr("Message chiffré"), parseTime(o.optString("at")), o.str("error"),
            )
        }
    }
    LaunchedEffect(Unit) { Lapid.act { load() } }
    Sheet(close) {
        H(two("Messages programmés", "Scheduled messages"))
        Spacer(Modifier.height(14.dp))
        val l = list
        if (l == null) Spinner()
        else if (l.isEmpty()) Empty(Icons.Rounded.Schedule, two("Rien de programmé", "Nothing scheduled"), two("Touche le + à côté du message, puis « Envoyer plus tard ».", "Tap the + next to the message, then “Send later”."))
        else l.forEach { p ->
            Column(Modifier.fillMaxWidth().padding(bottom = 10.dp).clip(RoundedCornerShape(18.dp)).background(C.raised).padding(14.dp), Arrangement.spacedBy(6.dp)) {
                Text(AnnotatedString(p.place), fontWeight = FontWeight.Bold)
                Sub(moment(p.at))
                Text(AnnotatedString(p.text), maxLines = 4, overflow = TextOverflow.Ellipsis)
                if (p.error != null) Text(two("Non envoyé : ", "Not sent: ") + p.error, color = C.bad, fontSize = 13.sp)
                Btn("Supprimer", kind = "soft") { Lapid.act { Api.delete("lapid_scheduled", "id=eq.${p.id}"); load() } }
            }
        }
    }
}

// ---------- dessin ----------

/** Un trait : positions et épaisseur rapportées à la largeur de la feuille. */
private class Trait(val color: Color, val w: Float, val pts: SnapshotStateList<Offset>)

private val INKS = listOf(0xFF26201D, 0xFFD23A12, 0xFFF2A30F, 0xFF2F9E55, 0xFF1D6FD1, 0xFF8A4FD0, 0xFFE0468A).map { Color(it) }

private fun render(lines: List<Trait>, size: IntSize): ByteArray {
    val w = 1080
    val h = (w.toFloat() * size.height / maxOf(1, size.width)).toInt().coerceIn(200, 3000)
    val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val cv = android.graphics.Canvas(b)
    cv.drawColor(android.graphics.Color.WHITE)
    val p = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    lines.forEach { t ->
        val o = t.pts.toList()
        if (o.isEmpty()) return@forEach
        p.color = t.color.toArgb()
        p.strokeWidth = t.w * w
        val path = android.graphics.Path()
        path.moveTo(o[0].x * w, o[0].y * w)
        path.lineTo(o[0].x * w + 0.1f, o[0].y * w)
        o.drop(1).forEach { path.lineTo(it.x * w, it.y * w) }
        cv.drawPath(path, p)
    }
    return ByteArrayOutputStream().also { b.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
}

@Composable
private fun DrawDialog(c: Chat, close: () -> Unit) {
    val lines = remember { mutableStateListOf<Trait>() }
    var ink by remember { mutableStateOf(INKS[0]) }
    var thick by remember { mutableStateOf("8") }
    var eraser by remember { mutableStateOf(false) }
    var size by remember { mutableStateOf(IntSize.Zero) }
    var busy by remember { mutableStateOf(false) }
    Dialog(close, DialogProperties(dismissOnClickOutside = false, usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxSize().background(C.panel).padding(16.dp), Arrangement.spacedBy(12.dp)) {
            H(two("Dessin", "Drawing"))
            Canvas(
                Modifier.weight(1f).fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(Color.White).onSizeChanged { size = it }.pointerInput(Unit) {
                    awaitEachGesture {
                        val d = awaitFirstDown()
                        d.consume()
                        val w = this.size.width.toFloat()
                        val t = Trait(if (eraser) Color.White else ink, thick.toFloat() / 360f * (if (eraser) 2.5f else 1f), mutableStateListOf(d.position / w))
                        lines.add(t)
                        while (true) {
                            val e = awaitPointerEvent().changes.firstOrNull { it.id == d.id } ?: break
                            if (!e.pressed) break
                            e.historical.forEach { t.pts.add(it.position / w) }
                            t.pts.add(e.position / w)
                            e.consume()
                        }
                    }
                },
            ) {
                val w = this.size.width
                lines.forEach { t ->
                    val path = Path()
                    t.pts.forEachIndexed { i, o ->
                        if (i == 0) {
                            path.moveTo(o.x * w, o.y * w)
                            path.lineTo(o.x * w + 0.1f, o.y * w)
                        } else path.lineTo(o.x * w, o.y * w)
                    }
                    drawPath(path, t.color, style = Stroke(t.w * w, cap = StrokeCap.Round, join = StrokeJoin.Round))
                }
            }
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) {
                INKS.forEachIndexed { i, col ->
                    Box(
                        Modifier.size(38.dp).clip(CircleShape).background(col).border(3.dp, if (!eraser && ink == col) C.text else C.edge, CircleShape)
                            .semantics { contentDescription = two("Couleur ", "Color ") + (i + 1) }.clickable { ink = col; eraser = false },
                    )
                }
            }
            Chips(listOf("3" to two("Fin", "Thin"), "8" to two("Moyen", "Medium"), "20" to two("Épais", "Thick"), "e" to two("Gomme", "Eraser")), if (eraser) "e" else thick) {
                if (it == "e") eraser = true else { eraser = false; thick = it }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Btn(two("Annuler le trait", "Undo"), Modifier.weight(1f), "soft", enabled = lines.isNotEmpty() && !busy) { lines.removeAt(lines.lastIndex) }
                Btn(two("Tout effacer", "Clear"), Modifier.weight(1f), "soft", enabled = lines.isNotEmpty() && !busy) { lines.clear() }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Btn("Fermer", Modifier.weight(1f), "soft") { close() }
                Btn(if (busy) "Envoi…" else "Envoyer", Modifier.weight(1f), enabled = lines.isNotEmpty() && !busy) {
                    busy = true
                    Lapid.act {
                        try {
                            val all = lines.toList()
                            val s = size
                            val url = Lapid.uploadImage(withContext(Dispatchers.Default) { render(all, s) })
                            if (Lapid.chat === c) {
                                Lapid.send("", url)
                                close()
                            }
                        } finally {
                            busy = false
                        }
                    }
                }
            }
        }
    }
}

// ---------- galerie ----------

private val LINKS = Regex("https?://[^\\s<>|)]+")

@Composable
private fun MediaSheet(c: Chat, close: () -> Unit) {
    val ctx = LocalContext.current
    val all = remember(c) { mutableStateListOf<Msg>() }
    var done by remember(c) { mutableStateOf(false) }
    var tab by remember { mutableStateOf("i") }
    var shown by remember { mutableIntStateOf(30) }
    var image by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(c) {
        try {
            var before: String? = null
            while (all.size < 1000) {
                val q = "select=*&${if (c.t.server != null) "channel_id" else "conversation_id"}=eq.${c.t.id}&order=created_at.desc&limit=100" + (before?.let { "&created_at=lt." + enc(it) } ?: "")
                val rows = Api.select("messages", q)
                Lapid.loadProfiles(rows.map { it.optString("user_id") })
                all.addAll(rows.map { Lapid.read(it, c.t) }.filter { !it.locked && it.user !in Lapid.blocks })
                if (rows.size < 100) break
                before = rows.last().optString("created_at")
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Lapid.say(if (e is ApiError) e.message else "Connexion impossible, vérifie ton réseau")
        }
        done = true
    }
    Sheet(close) {
        H(two("Images, fichiers et liens", "Images, files and links"))
        Spacer(Modifier.height(14.dp))
        Chips(listOf("i" to "Images", "f" to two("Fichiers", "Files"), "l" to two("Liens", "Links")), tab) { tab = it; shown = 30 }
        Spacer(Modifier.height(14.dp))
        val images = if (tab == "i") all.mapNotNull { it.image } else emptyList()
        val files = if (tab == "f") all.filter { it.file != null && !it.file.voice } else emptyList()
        val links = if (tab == "l") all.flatMap { m -> LINKS.findAll(m.text ?: "").map { m to it.value }.toList() } else emptyList()
        val total = images.size + files.size + links.size
        images.take(shown).chunked(3).forEach { row ->
            Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), Arrangement.spacedBy(8.dp)) {
                row.forEach { u -> AsyncImage(u, "Image", Modifier.weight(1f).aspectRatio(1f).clip(RoundedCornerShape(14.dp)).background(C.raised).clickable { image = u }, contentScale = ContentScale.Crop) }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
        files.take(shown).forEach { m ->
            Sub(Lapid.prof(m.user).shown + " · " + day(m.time), max = 1)
            Spacer(Modifier.height(6.dp))
            FileCard(m.file!!)
            Spacer(Modifier.height(14.dp))
        }
        links.take(shown).forEach { (m, u) ->
            Column(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable {
                    try { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u))) } catch (e: Exception) { Lapid.say("Aucune app pour ouvrir ce lien") }
                }.padding(8.dp, 10.dp),
            ) {
                Text(AnnotatedString(u), color = C.flameText, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Sub(Lapid.prof(m.user).shown + " · " + day(m.time), max = 1)
            }
        }
        if (total > shown) Btn(two("Afficher plus", "Show more"), Modifier.fillMaxWidth(), "soft") { shown += 30 }
        if (!done) Spinner()
        else if (total == 0) Empty(Icons.Rounded.PhotoLibrary, two("Rien ici", "Nothing here"), two("Ce qui est partagé dans la conversation apparaîtra ici.", "Anything shared in this conversation will appear here."))
    }
    image?.let { u -> Dialog({ image = null }, DialogProperties(usePlatformDefaultWidth = false)) { Viewer(u) { image = null } } }
}

// ---------- fonds de conversation ----------

private val WALLS = listOf(
    "" to ("Aucun" to "None"), "braise" to ("Braise" to "Ember"), "ocean" to ("Océan" to "Ocean"), "foret" to ("Forêt" to "Forest"), "rose" to ("Rose" to "Rose"),
    "points" to ("Points" to "Dots"), "grille" to ("Grille" to "Grid"), "cahier" to ("Cahier" to "Notebook"),
)

private fun Modifier.paper(kind: String): Modifier {
    fun fade(a: Long, b: Long) = drawWithCache {
        val br = androidx.compose.ui.graphics.Brush.verticalGradient(listOf(Color(a), Color(b)))
        onDrawBehind { drawRect(br) }
    }
    return when (kind) {
        "braise" -> fade(0x0AFF6A2B, 0x3DFF6A2B)
        "ocean" -> fade(0x0D2B8CFF, 0x3D12B5C9)
        "foret" -> fade(0x0A3FAE5A, 0x3D1D8A4C)
        "rose" -> fade(0x0AFF5D9E, 0x38E0468A)
        "points" -> drawWithCache {
            val s = 22.dp.toPx()
            val l = ArrayList<Offset>()
            var y = s / 2
            while (y < size.height) {
                var x = s / 2
                while (x < size.width) { l.add(Offset(x, y)); x += s }
                y += s
            }
            onDrawBehind { drawPoints(l, PointMode.Points, C.text.copy(alpha = 0.14f), 2.4.dp.toPx(), StrokeCap.Round) }
        }
        "grille", "cahier" -> drawWithCache {
            val s = 30.dp.toPx()
            val l = ArrayList<Offset>()
            var y = s
            while (y < size.height) { l.add(Offset(0f, y)); l.add(Offset(size.width, y)); y += s }
            if (kind == "grille") {
                var x = s
                while (x < size.width) { l.add(Offset(x, 0f)); l.add(Offset(x, size.height)); x += s }
            }
            onDrawBehind { drawPoints(l, PointMode.Lines, if (kind == "grille") C.text.copy(alpha = 0.07f) else Color(0x333A7BD5), 1.dp.toPx()) }
        }
        else -> this
    }
}

@Composable
fun Modifier.wall(id: String): Modifier = paper(Pack.wall(id))

@Composable
private fun WallSheet(c: Chat, close: () -> Unit) = Sheet(close) {
    H(two("Fond de la conversation", "Conversation background"))
    Spacer(Modifier.height(8.dp))
    Sub(two("Visible seulement sur ce téléphone.", "Only visible on this phone."))
    Spacer(Modifier.height(16.dp))
    val now = Pack.wall(c.t.id)
    WALLS.chunked(2).forEach { row ->
        Row(Modifier.fillMaxWidth().padding(bottom = 10.dp), Arrangement.spacedBy(10.dp)) {
            row.forEach { (k, n) ->
                val shape = RoundedCornerShape(18.dp)
                Box(
                    Modifier.weight(1f).height(84.dp).clip(shape).background(C.base).paper(k).border(if (k == now) 2.dp else 1.dp, if (k == now) C.text else C.edge, shape)
                        .clickable { Pack.chooseWall(c.t.id, k) }.padding(12.dp),
                    Alignment.BottomStart,
                ) { Text(two(n.first, n.second), fontWeight = FontWeight.SemiBold) }
            }
        }
    }
}

// ---------- événements et classement d'un serveur ----------

@Composable
fun PackRows(s: Server) {
    var open by remember(s.id) { mutableStateOf<String?>(null) }
    val n = Pack.eventsOf(s.id).size
    Column {
        MenuRow(Icons.Rounded.Event, two("Événements", "Events") + if (n > 0) " · $n" else "") { open = "e" }
        MenuRow(Icons.Rounded.Leaderboard, two("Classement", "Leaderboard")) { open = "l" }
    }
    if (open == "e") EventsSheet(s) { open = null }
    if (open == "l") BoardSheet(s) { open = null }
}

@Composable
private fun EventsSheet(s: Server, close: () -> Unit) {
    var can by remember { mutableStateOf(s.owner == Api.uid || Extra.admin) }
    var form by remember { mutableStateOf(false) }
    var edit by remember { mutableStateOf<Event?>(null) }
    var sure by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(s.id) {
        Lapid.act {
            Pack.loadEvents()
            if (!can) can = ((Api.rpc("lapid_server_perms", "p_server" to s.id, "p_user" to Api.uid) as? Number)?.toLong() ?: 0L) and 66L != 0L
        }
    }
    Sheet(close) {
        if (form) {
            EventForm(s, edit) { form = false }
            return@Sheet
        }
        H(two("Événements", "Events"))
        Spacer(Modifier.height(14.dp))
        val l = Pack.eventsOf(s.id)
        if (l.isEmpty()) Empty(Icons.Rounded.Event, two("Rien de prévu", "Nothing planned"), if (can) two("Crée le premier événement du serveur.", "Create the first event of this server.") else two("Les prochains événements du serveur s’afficheront ici.", "Upcoming server events will appear here."))
        l.forEach { e ->
            val on = Api.uid in e.going
            Column(Modifier.fillMaxWidth().padding(bottom = 12.dp).clip(RoundedCornerShape(20.dp)).background(C.raised).padding(16.dp), Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.width(52.dp).clip(RoundedCornerShape(14.dp)).background(C.high).padding(vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        val d = e.at.atZone(here)
                        Text("${d.dayOfMonth}", fontSize = 20.sp, fontWeight = FontWeight.Bold)
                        Text(DateTimeFormatter.ofPattern("MMM", Lang.locale).format(d), color = C.mut, fontSize = 12.sp, lineHeight = 14.sp)
                    }
                    Column(Modifier.weight(1f).padding(start = 14.dp)) {
                        Text(AnnotatedString(e.title), fontWeight = FontWeight.Bold, fontSize = 17.sp)
                        Sub(moment(e.at))
                        if (e.place != null) Sub(e.place, max = 2)
                    }
                }
                if (e.info != null) Text(AnnotatedString(e.info), color = C.mut)
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                    Btn(if (on) two("Je n’y vais plus", "Leave") else two("J’y vais", "I’m going"), kind = if (on) "soft" else "main") { Pack.toggle(e) }
                    Sub("${e.going.size} " + two(if (e.going.size > 1) "participants" else "participant", "going"))
                }
                if (can) Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Btn("Modifier", Modifier.weight(1f), "soft") { edit = e; form = true }
                    Btn(if (sure == e.id) two("Confirmer", "Confirm") else "Supprimer", Modifier.weight(1f), if (sure == e.id) "bad" else "soft") {
                        if (sure != e.id) sure = e.id else Lapid.act { Api.rpc("lapid_event_delete", "p_id" to e.id); Pack.loadEvents() }
                    }
                }
            }
        }
        if (can) Btn(two("Créer un événement", "Create an event"), Modifier.fillMaxWidth()) { edit = null; form = true }
    }
}

@Composable
private fun EventForm(s: Server, e: Event?, back: () -> Unit) {
    var title by remember { mutableStateOf(e?.title ?: "") }
    var place by remember { mutableStateOf(e?.place ?: "") }
    var info by remember { mutableStateOf(e?.info ?: "") }
    var at by remember { mutableStateOf(e?.at?.atZone(here)?.toLocalDateTime() ?: LocalDateTime.now().plusDays(1).withMinute(0)) }
    var busy by remember { mutableStateOf(false) }
    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        H(if (e == null) two("Nouvel événement", "New event") else two("Modifier l’événement", "Edit event"))
        Field(title, { title = it.take(80) }, two("Soirée jeux", "Game night"), label = two("Nom", "Name"))
        DateField(two("Début", "Start"), at) { at = it }
        Field(place, { place = it.take(120) }, two("Salon vocal", "Voice channel"), label = two("Lieu ou salon (facultatif)", "Place or channel (optional)"))
        Field(info, { info = it.take(600) }, two("Ce qui est prévu", "What is planned"), label = two("Détails (facultatif)", "Details (optional)"), lines = 5)
        Btn(if (busy) "Un instant…" else "Enregistrer", Modifier.fillMaxWidth(), enabled = title.isNotBlank() && !busy) {
            busy = true
            Lapid.act {
                try {
                    Api.rpc("lapid_event_save", "p_id" to e?.id, "p_server" to s.id, "p_title" to title, "p_info" to info, "p_place" to place, "p_start" to at.instant().toString())
                    Pack.loadEvents()
                    back()
                } finally {
                    busy = false
                }
            }
        }
        Btn("Annuler", Modifier.fillMaxWidth(), "soft") { back() }
    }
}

private fun level(xp: Int) = floor(sqrt(xp / 100.0)).toInt()

@Composable
private fun BoardSheet(s: Server, close: () -> Unit) {
    var list by remember { mutableStateOf<List<Pair<String, Int>>?>(null) }
    LaunchedEffect(s.id) {
        Lapid.act {
            val here = Lapid.members(s.id).toSet()
            list = Api.select("lapid_xp", "select=user_id,xp&server_id=eq.${s.id}&order=xp.desc&limit=100").map { it.getString("user_id") to it.optInt("xp") }.filter { it.first in here }.take(50)
        }
    }
    Sheet(close) {
        H(two("Classement", "Leaderboard"))
        Spacer(Modifier.height(8.dp))
        Sub(two("Écris dans les salons pour gagner de l’expérience, une fois par minute au maximum.", "Chat in channels to earn experience, once a minute at most."))
        Spacer(Modifier.height(14.dp))
        val l = list
        if (l == null) Spinner()
        else if (l.isEmpty()) Empty(Icons.Rounded.Leaderboard, two("Classement vide", "Empty leaderboard"), two("Personne n’a encore écrit ici.", "Nobody has chatted here yet."))
        else l.forEachIndexed { i, (u, xp) ->
            val n = level(xp)
            val a = n * n * 100
            val b = (n + 1) * (n + 1) * 100
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).then(if (u == Api.uid) Modifier.background(C.raised) else Modifier).padding(8.dp, 9.dp),
                Arrangement.spacedBy(12.dp), Alignment.CenterVertically,
            ) {
                Text("${i + 1}", Modifier.width(24.dp), fontWeight = FontWeight.Bold)
                Avatar(u, 40.dp)
                Column(Modifier.weight(1f), Arrangement.spacedBy(6.dp)) {
                    Text(Lapid.prof(u).shown, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Box(Modifier.fillMaxWidth().height(5.dp).clip(CircleShape).background(C.high)) {
                        Box(Modifier.fillMaxHeight().fillMaxWidth(((xp - a) / (b - a).toFloat()).coerceIn(0f, 1f)).background(C.brand))
                    }
                }
                Sub(two("Niveau ", "Level ") + "$n · $xp XP", max = 1)
            }
        }
    }
}

// ---------- note privée et niveau sur un profil ----------

@Composable
fun NoteBox(uid: String) {
    var saved by remember(uid) { mutableStateOf<String?>(null) }
    var text by remember(uid) { mutableStateOf("") }
    var xp by remember(uid) { mutableStateOf<Int?>(null) }
    val server = Nav.server
    LaunchedEffect(uid) {
        Lapid.act {
            val n = Api.select("lapid_notes", "select=note&target=eq.$uid").firstOrNull()?.str("note") ?: ""
            text = n
            saved = n
            if (server != null) xp = Api.select("lapid_xp", "select=xp&server_id=eq.$server&user_id=eq.$uid").firstOrNull()?.optInt("xp")
        }
    }
    fun save() {
        val v = text.trim()
        val old = saved ?: return
        if (v == old) return
        saved = v
        Lapid.act {
            try {
                if (v.isEmpty()) Api.delete("lapid_notes", "user_id=eq.${Api.uid}&target=eq.$uid")
                else Api.upsert("lapid_notes", obj("user_id" to Api.uid, "target" to uid, "note" to v, "updated_at" to Instant.now().toString()), "user_id,target")
            } catch (e: Exception) {
                saved = old
                throw e
            }
        }
    }
    LaunchedEffect(text) { delay(800); save() }
    DisposableEffect(uid) { onDispose { save() } }
    Column(Modifier.padding(top = 14.dp), Arrangement.spacedBy(8.dp)) {
        xp?.let { Sub(two("Niveau ", "Level ") + level(it) + two(" sur ce serveur", " on this server")) }
        if (saved != null) Field(text, { text = it.take(500) }, two("Ajoute une note", "Add a note"), label = two("Note privée (toi seul la vois)", "Private note (only you can see it)"), lines = 4)
    }
}
