package tc.gt.lapid

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.WebAsset
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import coil.compose.AsyncImage
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate

/** Maintenance et popups. Le blocage est fait par la base de données ; ici, on l'affiche. */
object Status {
    var data by mutableStateOf<JSONObject?>(null)
        private set

    /** Vrai quand l'app est à l'écran. */
    var front by mutableStateOf(false)

    /** L'administrateur déconnecté a demandé l'écran de connexion. */
    var letIn by mutableStateOf(false)

    val on: Boolean get() = data?.optBoolean("maintenance") == true
    val blocked: Boolean get() = on && data?.optBoolean("admin") != true
    private val shown = HashSet<String>()

    suspend fun check() {
        val was = blocked
        try {
            data = if (Api.session != null) Api.rpc("lapid_status") as? JSONObject else {
                val (code, raw) = Api.bytes("POST", Cfg.URL + "/rest/v1/rpc/lapid_status", "{}".toRequestBody("application/json".toMediaType()), mapOf("apikey" to Cfg.KEY))
                if (code == 200) JSONObject(String(raw)) else data
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.w(TAG, "statut", e)
            return
        }
        if (blocked) {
            if (Rtc.active) Rtc.hang()
        } else if (was && Api.session != null) {
            if (Lapid.started) Lapid.act { Lapid.resync() } else Lapid.start()
        }
    }

    /** Une action refusée à cause de la maintenance ouvre l'écran au lieu d'un message d'erreur. */
    fun handle(s: String): Boolean {
        if (!s.contains("Lapid est en maintenance")) return false
        Lapid.act { check() }
        return true
    }

    fun word(o: JSONObject, k: String): String = (if (Lang.en) o.str(k + "_en")?.ifBlank { null } else null) ?: o.str(k) ?: ""

    fun next(): JSONObject? = data?.optJSONArray("popups")?.objs()?.firstOrNull { p ->
        val key = p.getString("id") + ":" + p.optInt("rev")
        val old = Vault.prefs.getString("pop:" + p.getString("id"), null)?.split("|")
        val seen = old != null && old[0] == "${p.optInt("rev")}" && (p.str("freq") == "once" || p.str("freq") == "daily" && old.getOrNull(1) == "${LocalDate.now()}")
        p.str("place") != "site" && key !in shown && !seen
    }

    fun mark(p: JSONObject) {
        shown.add(p.getString("id") + ":" + p.optInt("rev"))
        Vault.prefs.edit().putString("pop:" + p.getString("id"), "${p.optInt("rev")}|${LocalDate.now()}").apply()
    }
}

@Composable
fun StatusHost() {
    val view = LocalView.current
    val night = !Look.light || !Status.blocked && (Rtc.phase == Rtc.Phase.IN || Rtc.active && Nav.call)
    SideEffect {
        (view.context as? Activity)?.window?.let { w ->
            WindowCompat.getInsetsController(w, view).apply {
                isAppearanceLightStatusBars = !night
                isAppearanceLightNavigationBars = !night
            }
        }
    }
    val uid = Api.session?.uid
    LaunchedEffect(uid, Status.front) {
        if (uid != null) Status.letIn = false
        while (Status.front) {
            Status.check()
            delay(60_000)
        }
    }
    if (Status.blocked && !(Status.letIn && uid == null)) Maintenance(uid != null) else PopupHost()
}

@Composable
private fun Maintenance(inside: Boolean) {
    val s = Status.data ?: return
    val until = s.str("until")?.let { parseTime(it) }?.takeIf { it.isAfter(Instant.now()) }
    Column(
        Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(C.panel, C.base))).pointerInput(Unit) { detectTapGestures { } }
            .verticalScroll(rememberScrollState()).systemBarsPadding().padding(28.dp),
        Arrangement.Center,
    ) {
        Logo(64.dp)
        Spacer(Modifier.height(28.dp))
        H(two("On bricole, on revient vite", "We are fixing things, back soon"), 46)
        Spacer(Modifier.height(18.dp))
        val m = Status.word(s, "message").ifBlank { two("Lapid est en maintenance. Tes messages et tes serveurs t’attendent.", "Lapid is under maintenance. Your messages and servers will be waiting.") }
        Text(AnnotatedString(m), color = C.mut, fontSize = 17.sp, lineHeight = 25.sp)
        if (until != null) {
            Spacer(Modifier.height(12.dp))
            Text(AnnotatedString(two("Retour prévu : ", "Expected back: ") + day(until) + two(" à ", " at ") + hour(until)), fontWeight = FontWeight.SemiBold)
        }
        Spacer(Modifier.height(32.dp))
        if (inside) Btn("Se déconnecter", kind = "soft") { Lapid.logout() }
        else Btn(two("Connexion administrateur", "Admin login"), kind = "soft") { Status.letIn = true }
    }
}

// ---------- popups ----------

@Composable
private fun PopupHost() {
    var cur by remember { mutableStateOf<JSONObject?>(null) }
    var card by remember { mutableStateOf<JSONObject?>(null) }
    val calm = Lapid.started && Status.front && Rtc.phase == Rtc.Phase.IDLE && Lapid.chat == null && Nav.page == null && !Nav.unlock && Nav.profile == null && !Bar.search
    LaunchedEffect(calm, Status.data, cur, card) {
        if (!calm || cur != null || card != null) return@LaunchedEffect
        delay(4000)
        val p = Status.next() ?: return@LaunchedEffect
        Status.mark(p)
        if (p.str("style") == "corner") card = p else cur = p
    }
    cur?.let { p -> Sheet({ cur = null }) { PopupBody(p) { cur = null } } }
    var last by remember { mutableStateOf<JSONObject?>(null) }
    if (card != null) last = card
    Box(Modifier.fillMaxSize().navigationBarsPadding().padding(16.dp, 0.dp, 16.dp, 86.dp), Alignment.BottomCenter) {
        AnimatedVisibility(card != null && calm, enter = slideInVertically { it / 2 } + fadeIn(), exit = slideOutVertically { it / 2 } + fadeOut()) {
            Box(Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(C.panel).border(1.dp, C.edge, RoundedCornerShape(28.dp)).pointerInput(Unit) { detectTapGestures { } }) {
                Column(Modifier.heightIn(max = 420.dp).verticalScroll(rememberScrollState()).padding(20.dp)) { last?.let { p -> PopupBody(p) { card = null } } }
                IconBtn(Icons.Rounded.Close, "Fermer", Modifier.align(Alignment.TopEnd).padding(6.dp), C.text) { card = null }
            }
        }
    }
}

@Composable
private fun PopupBody(p: JSONObject, close: () -> Unit) {
    val ctx = LocalContext.current
    val img = p.str("image_url")?.takeIf { it.startsWith("https://") }
    val url = p.str("url")?.takeIf { it.startsWith("https://") }
    if (img != null) {
        AsyncImage(img, null, Modifier.fillMaxWidth().height(180.dp).clip(RoundedCornerShape(20.dp)), contentScale = ContentScale.Crop)
        Spacer(Modifier.height(18.dp))
    }
    Text(AnnotatedString(Status.word(p, "title")), Modifier.padding(end = 40.dp), fontSize = 26.sp, lineHeight = 30.sp, fontWeight = FontWeight.Bold)
    val body = Status.word(p, "body")
    if (body.isNotBlank()) Text(AnnotatedString(body), Modifier.padding(top = 10.dp), color = C.mut, fontSize = 16.sp, lineHeight = 23.sp)
    if (url != null) {
        Spacer(Modifier.height(18.dp))
        Btn(Status.word(p, "button").ifBlank { two("Voir", "Take a look") }, Modifier.fillMaxWidth()) {
            try {
                ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            } catch (e: Exception) {
                Lapid.say("Aucune app pour ouvrir ce lien")
            }
            close()
        }
    }
}

// ---------- administration ----------

@Composable
fun MaintenanceAdmin(back: () -> Unit) {
    var fr by remember { mutableStateOf(Status.data?.str("message") ?: "") }
    var en by remember { mutableStateOf(Status.data?.str("message_en") ?: "") }
    var hours by remember { mutableStateOf(if (Status.data?.str("until") != null) "keep" else "0") }
    var ask by remember { mutableStateOf(false) }
    val on = Status.on
    suspend fun save(v: Boolean) {
        val until = when (hours) {
            "keep" -> Status.data?.str("until")
            "0" -> null
            else -> Instant.now().plusSeconds(hours.toLong() * 60).toString()
        }
        Api.rpc("lapid_admin_maintenance", "p_on" to v, "p_message" to fr.trim(), "p_message_en" to en.trim(), "p_until" to if (v) until else null)
        Status.check()
        Lapid.say(if (v) two("Maintenance activée", "Maintenance is on") else two("Lapid est rouvert", "Lapid is open again"))
    }
    Page("Maintenance", back) {
        H(if (on) two("Lapid est fermé", "Lapid is closed") else two("Lapid est ouvert", "Lapid is open"), 32)
        Sub(
            if (on) two("Seuls les administrateurs peuvent entrer, sur le site comme dans l’app.", "Only admins can enter, on the website and in the app.")
            else two("Si tu actives la maintenance, les membres connectés sont coupés en une minute environ, appels compris.", "If you turn maintenance on, connected members are cut off within about a minute, calls included."),
        )
        Field(fr, { fr = it.take(400) }, two("Facultatif", "Optional"), label = two("Message en français", "Message in French"), lines = 4)
        Field(en, { en = it.take(400) }, two("Facultatif", "Optional"), label = two("Message en anglais", "Message in English"), lines = 4)
        Text(two("Retour prévu", "Expected back"), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = C.mut)
        Chips(
            listOfNotNull(
                if (Status.data?.str("until") != null) "keep" to two("Heure actuelle", "Current time") else null, "0" to two("Ne pas préciser", "Not specified"),
                "30" to "30 min", "60" to "1 h", "120" to "2 h", "360" to "6 h",
            ), hours,
        ) { hours = it }
        Sub(two("Cette heure est seulement affichée : c’est toi qui rouvres Lapid.", "This time is only displayed: you reopen Lapid yourself."))
        if (on) {
            Btn(two("Rouvrir Lapid", "Reopen Lapid"), Modifier.fillMaxWidth(), "ok") { Lapid.act { save(false) } }
            Btn(two("Enregistrer le message", "Save message"), Modifier.fillMaxWidth(), "soft") { Lapid.act { save(true) } }
        } else Btn(two("Activer la maintenance", "Turn maintenance on"), Modifier.fillMaxWidth(), "bad") { ask = true }
    }
    if (ask) Confirm(
        two("Activer la maintenance", "Turn maintenance on"), two("Tous les membres seront coupés, sauf les administrateurs.", "Every member will be cut off, except admins."),
        two("Activer", "Turn on"), { ask = false },
    ) { save(true) }
}

private fun places() = listOf("app" to two("Dans Lapid", "Inside Lapid"), "site" to two("Page d’accueil", "Home page"), "both" to two("Les deux", "Both"))
private fun freqs() = listOf("once" to two("Une seule fois", "Once"), "daily" to two("Une fois par jour", "Once a day"), "always" to two("À chaque visite", "Every visit"))
private fun styles() = listOf("center" to two("Au centre", "Center"), "corner" to two("Petite carte", "Small card"))

@Composable
fun PopupAdmin(back: () -> Unit) {
    var tick by remember { mutableIntStateOf(0) }
    var list by remember { mutableStateOf<List<JSONObject>?>(null) }
    var edit by remember { mutableStateOf<JSONObject?>(null) }
    var del by remember { mutableStateOf<JSONObject?>(null) }
    LaunchedEffect(tick) { Lapid.act { list = Api.select("lapid_popups", "select=*&order=created_at.desc"); Status.check() } }
    Page("Popups", back, { IconBtn(Icons.Rounded.Add, two("Nouveau popup", "New popup"), tint = C.flame) { edit = JSONObject() } }) {
        val l = list
        if (l == null) Spinner()
        else if (l.isEmpty()) Empty(Icons.Rounded.WebAsset, two("Aucun popup", "No popups yet"), two("Crée le premier avec le bouton + en haut.", "Create the first one with the + button above."))
        l?.forEach { p ->
            val id = p.getString("id")
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(C.raised).padding(16.dp), Arrangement.spacedBy(6.dp)) {
                Text(AnnotatedString(p.str("title") ?: ""), fontSize = 18.sp, lineHeight = 23.sp, fontWeight = FontWeight.Bold)
                Sub(listOf(places(), freqs(), styles()).zip(listOf("place", "freq", "style")).mapNotNull { (o, k) -> o.firstOrNull { it.first == p.str(k) }?.second }.joinToString(" · "))
                Toggle(two("En ligne", "Live"), null, p.optBoolean("active")) { v ->
                    Lapid.act({ tick++ }) { Api.update("lapid_popups", "id=eq.$id", obj("active" to v)) }
                }
                MenuRow(Icons.Rounded.Edit, two("Modifier", "Edit")) { edit = p }
                MenuRow(Icons.Rounded.Delete, two("Supprimer", "Delete"), true) { del = p }
            }
        }
    }
    edit?.let { p -> PopupForm(p, { edit = null }) { edit = null; tick++ } }
    del?.let { p ->
        Confirm(two("Supprimer le popup", "Delete popup"), p.str("title") ?: "", two("Supprimer", "Delete"), { del = null }) {
            Api.delete("lapid_popups", "id=eq." + p.getString("id"))
            tick++
        }
    }
}

@Composable
private fun PopupForm(p: JSONObject, close: () -> Unit, done: () -> Unit) {
    val id = p.str("id")?.ifEmpty { null }
    val v = remember(p) {
        mutableStateMapOf<String, String>().apply {
            listOf("title", "title_en", "body", "body_en", "button", "button_en", "url", "image_url").forEach { put(it, p.str(it) ?: "") }
            put("place", p.str("place")?.ifEmpty { null } ?: "app")
            put("freq", p.str("freq")?.ifEmpty { null } ?: "once")
            put("style", p.str("style")?.ifEmpty { null } ?: "center")
        }
    }
    var busy by remember { mutableStateOf(false) }
    fun get(k: String) = (v[k] ?: "").trim()
    @Composable
    fun F(k: String, label: String, hint: String, max: Int, lines: Int = 1) = Field(v[k] ?: "", { v[k] = it.take(max) }, hint, label = label, lines = lines)
    Sheet(close) {
        H(if (id == null) two("Nouveau popup", "New popup") else two("Modifier le popup", "Edit popup"))
        Spacer(Modifier.height(16.dp))
        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
            F("title", two("Titre", "Title"), two("Soirée jeux samedi", "Game night on Saturday"), 80)
            F("body", two("Texte", "Text"), two("Facultatif", "Optional"), 600, 5)
            F("button", two("Bouton", "Button"), two("Voir", "Take a look"), 40)
            F("url", two("Lien du bouton", "Button link"), "https://…", 500)
            ImageField("Image", v["image_url"] ?: "") { v["image_url"] = it }
            Chips(places(), get("place")) { v["place"] = it }
            Chips(freqs(), get("freq")) { v["freq"] = it }
            Chips(styles(), get("style")) { v["style"] = it }
            Text(two("Version anglaise (facultative)", "English version (optional)"), fontSize = 18.sp, fontWeight = FontWeight.Bold)
            F("title_en", two("Titre", "Title"), "Game night on Saturday", 80)
            F("body_en", two("Texte", "Text"), "Optional", 600, 5)
            F("button_en", two("Bouton", "Button"), "Take a look", 40)
            Sub(two("Les dates de début et de fin se règlent sur le site.", "Start and end dates are set on the website."))
            Btn(if (busy) two("Un instant…", "One moment…") else two("Enregistrer", "Save"), Modifier.fillMaxWidth(), enabled = !busy && get("title").isNotEmpty()) {
                if (listOf("url", "image_url").any { get(it).isNotEmpty() && (!get(it).startsWith("https://") || get(it).contains(" ")) }) {
                    return@Btn Lapid.say(two("Les liens doivent commencer par https://", "Links must start with https://"))
                }
                busy = true
                Lapid.act {
                    try {
                        val o = JSONObject()
                        listOf("title", "title_en", "body", "body_en", "button", "button_en", "place", "freq", "style").forEach { o.put(it, get(it)) }
                        listOf("url", "image_url").forEach { o.put(it, get(it).ifEmpty { null } ?: JSONObject.NULL) }
                        if (id == null) Api.add("lapid_popups", o.put("active", true)) else Api.update("lapid_popups", "id=eq.$id", o)
                        Lapid.say(two("Popup enregistré", "Popup saved"))
                        done()
                    } finally {
                        busy = false
                    }
                }
            }
        }
    }
}
