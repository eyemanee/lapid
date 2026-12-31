@file:OptIn(ExperimentalLayoutApi::class)

package tc.gt.lapid

import android.net.Uri
import android.util.Log
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Dashboard
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.NotificationsOff
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import kotlinx.coroutines.CancellationException
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.UUID

/** Statut administrateur, épingles et droits de la conversation ouverte. */
object Extra {
    var admin by mutableStateOf(false)
        private set
    var perms by mutableStateOf(0L)
        private set
    val pins = mutableStateListOf<String>()

    suspend fun start() {
        admin = Api.select("lapid_admins", "select=user_id&user_id=eq.${Api.uid}").isNotEmpty()
    }

    fun reset() {
        admin = false
        perms = 0
        pins.clear()
        Roles.clear()
        Nav.page = null
    }

    fun quiet(server: String) = Vault.prefs.getBoolean("quiet:$server", false)

    private fun col(t: Target) = if (t.server != null) "channel_id" else "conversation_id"

    suspend fun open(t: Target) {
        pins.clear()
        perms = 0
        try {
            loadPins(t)
            if (t.server != null) {
                perms = (Api.rpc("lapid_channel_perms", "p_channel" to t.id) as? Number)?.toLong() ?: 0L
                Roles.load(t.server)
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "épingles", e)
        }
    }

    suspend fun loadPins(t: Target) {
        val l = pinIds(t)
        if (Lapid.chat?.t?.id != t.id) return
        pins.clear()
        pins.addAll(l)
    }

    private suspend fun pinIds(t: Target) =
        Api.select("lapid_pins", "select=message_id&${col(t)}=eq.${t.id}&order=created_at.desc").map { it.getString("message_id") }

    suspend fun pinned(t: Target): List<Msg> {
        val ids = pinIds(t)
        if (ids.isEmpty()) return emptyList()
        val rows = Api.select("messages", "select=*&id=in.(${ids.joinToString(",")})")
        Lapid.loadProfiles(rows.map { it.optString("user_id") })
        val by = rows.associateBy { it.getString("id") }
        return ids.mapNotNull { by[it] }.map { Lapid.read(it, t) }
    }

    fun canPin(t: Target) = t.server == null || perms and 1048576L != 0L

    suspend fun pin(t: Target, id: String, on: Boolean) {
        Api.rpc("lapid_pin_message", "p_message" to id, "p_on" to on)
        loadPins(t)
        Lapid.say(if (on) "Message épinglé" else "Message désépinglé")
    }
}

// ---------- éléments communs ----------

/** Page plein écran : l'en-tête passe sous la barre d'état. */
@Composable
fun Page(title: String, back: () -> Unit, action: (@Composable () -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxSize().background(C.base)) {
        Row(Modifier.fillMaxWidth().background(C.panel).statusBarsPadding().height(60.dp).padding(end = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconBtn(Icons.AutoMirrored.Rounded.ArrowBack, "Retour", tint = C.text, onClick = back)
            H(tr(title), 20, Modifier.weight(1f).padding(start = 4.dp), max = 1)
            action?.invoke()
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(C.line))
        Column(
            Modifier.weight(1f).fillMaxWidth().imePadding().verticalScroll(rememberScrollState()).navigationBarsPadding().padding(16.dp),
            Arrangement.spacedBy(10.dp), content = content,
        )
    }
}

@Composable
fun Toggle(title: String, sub: String?, on: Boolean, enabled: Boolean = true, change: (Boolean) -> Unit) {
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable(enabled) { change(!on) }.padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f).padding(end = 12.dp)) {
            Text(title, fontWeight = FontWeight.SemiBold, color = if (enabled) C.text else C.mut)
            if (sub != null) Sub(sub)
        }
        Switch(
            checked = on, onCheckedChange = change, enabled = enabled,
            colors = SwitchDefaults.colors(checkedTrackColor = C.flame, checkedThumbColor = Color.White, uncheckedTrackColor = C.high, uncheckedThumbColor = C.mut, uncheckedBorderColor = C.high),
        )
    }
}

@Composable
fun Chips(options: List<Pair<String, String>>, value: String, pick: (String) -> Unit) {
    FlowRow(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp), Arrangement.spacedBy(8.dp)) {
        options.forEach { (k, l) ->
            Text(
                l, Modifier.clip(CircleShape).then(if (k == value) Modifier.background(C.brand) else Modifier.background(C.high)).clickable { pick(k) }.padding(14.dp, 9.dp),
                color = if (k == value) C.onBrand else C.text, fontSize = 14.sp, fontWeight = FontWeight.SemiBold,
            )
        }
    }
}

val SWATCHES = listOf(
    "#ff3131", "#ff7900", "#f1c40f", "#2ecc71", "#1abc9c", "#3498db", "#9b59b6", "#e91e63", "#ed4245", "#e67e22", "#c27c0e", "#1f8b4c", "#206694", "#71368a", "#95a5a6", "#ffffff",
)

@Composable
fun ColorField(label: String, value: String, change: (String) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(label, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = C.mut)
        FlowRow(Modifier.fillMaxWidth(), Arrangement.spacedBy(8.dp), Arrangement.spacedBy(8.dp)) {
            SWATCHES.forEach { s ->
                Box(Modifier.size(34.dp).clip(CircleShape).background(hex(s)!!).border(3.dp, if (s.equals(value, true)) C.text else Color.Transparent, CircleShape).clickable { change(s) })
            }
        }
        Field(value, { change(it.trim().take(7)) }, "#ff7900")
    }
}

/** Lien d'image, avec un bouton pour en envoyer une depuis la galerie. */
@Composable
fun ImageField(label: String, value: String, change: (String) -> Unit) {
    var busy by remember { mutableStateOf(false) }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { u ->
        if (u != null) {
            busy = true
            Lapid.act { try { change(Lapid.uploadImage(Lapid.readUri(u, 32 * 1024 * 1024))) } finally { busy = false } }
        }
    }
    Row(verticalAlignment = Alignment.Bottom) {
        Field(value, { change(it.trim()) }, if (busy) "Envoi de l'image…" else "https://…", Modifier.weight(1f), label)
        IconBtn(Icons.Rounded.Image, "Choisir une image", tint = C.flame) {
            if (!busy) pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
        }
    }
}

@Composable
fun Confirm(title: String, text: String, label: String, close: () -> Unit, run: suspend () -> Unit) {
    var busy by remember { mutableStateOf(false) }
    Sheet(close) {
        H(title)
        Spacer(Modifier.height(8.dp))
        Sub(text)
        Spacer(Modifier.height(18.dp))
        Btn(if (busy) "Un instant…" else label, Modifier.fillMaxWidth(), "bad", enabled = !busy) {
            busy = true
            Lapid.act { try { run(); close() } finally { busy = false } }
        }
        Spacer(Modifier.height(8.dp))
        Btn("Annuler", Modifier.fillMaxWidth(), "soft", onClick = close)
    }
}

@Composable
fun PageHost() {
    val p = Nav.page
    var last by remember { mutableStateOf(p) }
    if (p != null) last = p
    AnimatedVisibility(p != null, enter = slideInHorizontally(tween(260)) { it }, exit = slideOutHorizontally(tween(220)) { it }) {
        BackHandler { Nav.page = null }
        Box(Modifier.fillMaxSize().pointerInput(Unit) { detectTapGestures { } }) {
            val v = last ?: ""
            if (v == "admin") AdminPage() else if (v.startsWith("roles:")) RolesPage(v.removePrefix("roles:"))
        }
    }
}

// ---------- raccourcis placés dans les autres écrans ----------

@Composable
fun AdminEntry() {
    if (Extra.admin) MenuRow(Icons.Rounded.Shield, "Administration") { Nav.page = "admin" }
}

@Composable
fun ServerExtras(s: Server, close: () -> Unit) {
    var quiet by remember(s.id) { mutableStateOf(Extra.quiet(s.id)) }
    LaunchedEffect(s.id) { Lapid.act { Roles.load(s.id) } }
    if ((Roles.perms[s.id] ?: 0L) and 4L != 0L) MenuRow(Icons.Rounded.Security, "Rôles et permissions") { close(); Nav.page = "roles:" + s.id }
    MenuRow(if (quiet) Icons.Rounded.NotificationsOff else Icons.Rounded.Notifications, if (quiet) "Réactiver les notifications" else "Couper les notifications") {
        quiet = !quiet
        Vault.prefs.edit().putBoolean("quiet:" + s.id, quiet).apply()
    }
}

@Composable
fun PinRow(c: Chat, m: Msg, close: () -> Unit) {
    if (!Extra.canPin(c.t)) return
    val on = m.id in Extra.pins
    MenuRow(Icons.Rounded.PushPin, if (on) "Désépingler" else "Épingler") { close(); Lapid.act { Extra.pin(c.t, m.id, !on) } }
}

@Composable
fun PinsButton(c: Chat) {
    var open by remember { mutableStateOf(false) }
    IconBtn(Icons.Rounded.PushPin, "Messages épinglés", size = 22.dp) { open = true }
    if (!open) return
    var list by remember { mutableStateOf<List<Msg>?>(null) }
    LaunchedEffect(Extra.pins.toList()) { Lapid.act { list = Extra.pinned(c.t) } }
    Sheet({ open = false }) {
        H("Messages épinglés")
        Spacer(Modifier.height(14.dp))
        val l = list
        if (l == null) Spinner()
        else if (l.isEmpty()) Empty(Icons.Rounded.PushPin, "Aucun message épinglé", "Appuie longuement sur un message, puis choisis Épingler.")
        else l.forEach { m ->
            Row(Modifier.fillMaxWidth().padding(bottom = 10.dp).clip(RoundedCornerShape(16.dp)).background(C.raised).padding(12.dp)) {
                Avatar(m.user, 36.dp)
                Column(Modifier.weight(1f).padding(horizontal = 12.dp), Arrangement.spacedBy(6.dp)) {
                    Text(Lapid.prof(m.user).shown, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Md(Lapid.preview(m), 15)
                    if (m.image != null) AsyncImage(m.image, "Image", Modifier.fillMaxWidth().height(150.dp).clip(RoundedCornerShape(12.dp)), contentScale = ContentScale.Crop)
                    Sub(day(m.time) + (if (Lang.en) " at " else " à ") + hour(m.time))
                }
                if (Extra.canPin(c.t)) IconBtn(Icons.Rounded.PushPin, "Désépingler", tint = C.flame, size = 20.dp) { Lapid.act { Extra.pin(c.t, m.id, false) } }
            }
        }
    }
}

// ---------- embeds ----------

@Composable
fun EmbedRow(open: () -> Unit) = MenuRow(Icons.Rounded.Dashboard, "Embed", onClick = open)

@Composable
fun EmbedSheet(close: () -> Unit) {
    val v = remember { mutableStateMapOf("color" to "#ff7900") }
    fun get(k: String) = v[k]?.trim()?.ifEmpty { null }
    @Composable
    fun F(k: String, label: String, hint: String, max: Int, lines: Int = 1) = Field(v[k] ?: "", { v[k] = it.take(max) }, hint, label = label, lines = lines)
    Sheet(close) {
        H("Créer un embed")
        Sub("Il est chiffré comme un message normal.")
        Spacer(Modifier.height(16.dp))
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            F("title", "Titre", "Soirée jeux samedi", 200)
            F("desc", "Description (markdown accepté)", "On se retrouve à 21 h dans le vocal", 2000, 6)
            ColorField("Couleur de la barre", v["color"] ?: "") { v["color"] = it }
            ImageField("Grande image", v["image"] ?: "") { v["image"] = it }
            ImageField("Miniature", v["thumb"] ?: "") { v["thumb"] = it }
            F("author", "Auteur", "La bande", 64)
            F("footer", "Pied de page", "À samedi", 100)
            F("url", "Lien du titre (visible sur le site)", "https://…", 300)
            F("text", "Texte au-dessus", "Facultatif", 1000)
            if (Extra.admin) F("bot", "Nom de bot (administrateurs)", "Lapid", 32)
            val ok = listOf("title", "desc", "image", "thumb").any { get(it) != null }
            if (ok) {
                Text("Aperçu", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = C.mut)
                EmbedCard(Embed(get("color"), get("author"), get("title"), get("desc"), get("image"), get("thumb"), get("footer"), get("bot"))) {}
            }
            Btn("Envoyer", Modifier.fillMaxWidth(), enabled = ok) {
                if (listOf("image", "thumb", "url").any { k -> get(k)?.startsWith("https://") == false }) return@Btn Lapid.say("Les liens doivent commencer par https://")
                if (hex(get("color")) == null) return@Btn Lapid.say("Couleur invalide, par exemple #ff7900")
                val e = JSONObject()
                listOf("color", "author", "title", "url", "desc", "image", "thumb", "footer").forEach { k -> get(k)?.let { e.put(k, it) } }
                if (Extra.admin) get("bot")?.let { e.put("bot", it) }
                val body = "::embed::" + obj("t" to get("text"), "e" to e)
                if (body.length > 3950) return@Btn Lapid.say("Embed trop long, raccourcis la description")
                Lapid.send(body)
                close()
            }
        }
    }
}

// ---------- soundboard ----------

@Composable
fun SoundButton() {
    var open by remember { mutableStateOf(false) }
    Box(Modifier.size(58.dp).clip(CircleShape).background(Color(0x29FFFFFF)).clickable { open = true }, Alignment.Center) {
        Icon(Icons.Rounded.MusicNote, "Soundboard", Modifier.size(26.dp), tint = Color.White)
    }
    if (open) SoundSheet { open = false }
}

@Composable
private fun SoundSheet(close: () -> Unit) {
    var add by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) { Lapid.act { Sounds.load() } }
    val server = Rtc.voice?.server
    val owner = server != null && Lapid.servers.firstOrNull { it.id == server }?.owner == Api.uid
    Sheet(close) {
        H("Soundboard")
        Sub(
            if (!Rtc.live) "Aperçu : toi seul entends les sons hors appel."
            else if (Rtc.muted || Rtc.deaf) "Ton micro est coupé : réactive-le pour que les autres entendent."
            else "Tout le monde dans l'appel entend les sons.",
        )
        Spacer(Modifier.height(14.dp))
        (Sounds.BUILTIN + Sounds.custom.filter { it.server == null || it.server == server }).chunked(3).forEach { row ->
            Row(Modifier.fillMaxWidth().padding(bottom = 10.dp), Arrangement.spacedBy(10.dp)) {
                row.forEach { s ->
                    Column(
                        Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).background(C.raised).clickable { Lapid.act { Sounds.play(s) } }.padding(8.dp, 14.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(s.emoji, fontSize = 28.sp, lineHeight = 34.sp, maxLines = 1)
                        Text(if (s.url == null) tr(s.name) else s.name, Modifier.padding(top = 6.dp), fontSize = 13.sp, lineHeight = 17.sp, fontWeight = FontWeight.SemiBold, maxLines = 2, textAlign = TextAlign.Center, overflow = TextOverflow.Ellipsis)
                    }
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
        if (owner || Extra.admin) Btn("Ajouter un son", Modifier.fillMaxWidth(), "soft", Icons.Rounded.Add) { add = true }
    }
    if (add) SoundForm(if (owner) server else null, { add = false }) { Lapid.act { Sounds.load() } }
}

/** Ajoute un son au serveur donné, ou à toute l'app si server est nul (administrateurs). */
@Composable
fun SoundForm(server: String?, close: () -> Unit, done: () -> Unit) {
    var name by remember { mutableStateOf("") }
    var emoji by remember { mutableStateOf("🔊") }
    var volume by remember { mutableIntStateOf(100) }
    var file by remember { mutableStateOf<Uri?>(null) }
    var busy by remember { mutableStateOf(false) }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { u -> if (u != null) file = u }
    Sheet(close) {
        H("Nouveau son")
        Spacer(Modifier.height(14.dp))
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Field(name, { name = it.take(32) }, "Victoire", label = "Nom")
            Field(emoji, { emoji = it.take(8) }, "🔊", label = "Émoji")
            Text("Volume", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = C.mut)
            Chips(listOf("25" to "25 %", "50" to "50 %", "75" to "75 %", "100" to "100 %"), "$volume") { volume = it.toInt() }
            Btn(if (file == null) "Choisir un fichier audio (1 Mo maximum)" else "Fichier choisi, touche pour changer", Modifier.fillMaxWidth(), "soft") { pick.launch("audio/*") }
            Btn(if (busy) "Envoi…" else "Ajouter", Modifier.fillMaxWidth(), enabled = !busy && name.isNotBlank() && file != null) {
                busy = true
                Lapid.act {
                    try {
                        val u = file!!
                        val data = Lapid.readUri(u, 1024 * 1024)
                        val (mime, ext) = when (Vault.app.contentResolver.getType(u)) {
                            "audio/mpeg", "audio/mp3" -> "audio/mpeg" to "mp3"
                            "audio/ogg", "application/ogg", "audio/opus" -> "audio/ogg" to "ogg"
                            "audio/wav", "audio/x-wav", "audio/vnd.wave" -> "audio/wav" to "wav"
                            "audio/webm" -> "audio/webm" to "webm"
                            "audio/mp4", "audio/x-m4a", "audio/m4a", "audio/mp4a-latm" -> "audio/mp4" to "m4a"
                            "audio/aac", "audio/aac-adts" -> "audio/aac" to "aac"
                            else -> throw ApiError("Format non pris en charge : utilise MP3, OGG, WAV ou M4A")
                        }
                        val path = Api.uid + "/" + UUID.randomUUID() + "." + ext
                        val (code, _) = Api.bytes("POST", "${Cfg.URL}/storage/v1/object/lapid-sounds/$path", data.toRequestBody(mime.toMediaType()), Api.authHeaders())
                        if (code !in 200..299) throw ApiError("Envoi du son impossible ($code)")
                        Api.add(
                            "lapid_sounds",
                            obj(
                                "name" to name.trim(), "emoji" to emoji.trim().ifEmpty { "🔊" }, "url" to "${Cfg.URL}/storage/v1/object/public/lapid-sounds/$path",
                                "volume" to volume / 100.0, "server_id" to server, "created_by" to Api.uid,
                            ),
                        )
                        Lapid.say("Son ajouté")
                        done()
                        close()
                    } finally {
                        busy = false
                    }
                }
            }
        }
    }
}
