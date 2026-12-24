package tc.gt.lapid

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.LifecycleOwner
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.ZoneId

private val YOUTUBE = Regex("^https://(?:www\\.|m\\.)?(?:youtube\\.com/(?:watch\\?(?:[^#]*&)?v=|shorts/|embed/|live/)|youtu\\.be/)([A-Za-z0-9_-]{11})")
private val VIDEO_FILE = Regex("\\.(?:mp4|webm)(?:[?#]|$)", RegexOption.IGNORE_CASE)

/** Missions récompensées en orbes : le temps et les gains sont calculés par la base de données. */
object Mission {
    var list by mutableStateOf<List<JSONObject>>(emptyList())
        private set

    /** Temps passé hors de l'app par lien ouvert, en millisecondes. */
    private val away = mutableStateMapOf<String, Long>()
    private var running: String? = null
    private var leftAt = 0L
    private var owner: String? = null

    suspend fun load() {
        val uid = Api.uid
        if (owner != uid) {
     owner = uid
     list = emptyList()
     away.clear()
     running = null
        }
        list = (Api.rpc("lapid_mission_list") as? JSONArray)?.objs() ?: emptyList()
    }

    fun progress(m: JSONObject): Int {
        val goal = m.optInt("target", 1)
 val n = m.optInt("progress")
        if (m.optString("kind") != "link") return n
        val ms = away[m.optString("id")] ?: return if (n >= goal) goal else 0
        return minOf(goal.toLong(), ms / 1000).toInt()
    }

    fun done(m: JSONObject) = m.optInt("target", 1).let { m.optInt("progress") >= it && progress(m) >= it }

    suspend fun claim(id: String) {
        try {
     val n = (Api.rpc("lapid_mission_claim", "p_id" to id) as? Number)?.toInt() ?: 0
     Lapid.say(if (Lang.en) "+$n orbs" else "+$n orbes")
        } finally {
            away.remove(id)
        }
 Lapid.loadWallet()
 load()
    }

    fun open(ctx: Context, m: JSONObject) {
 val id = m.optString("id")
        val url = m.str("url") ?: return
        if (!url.startsWith("https://")) return
 if (id !in away) {
     away.clear()
     away[id] = 0L
     Lapid.act {
  try {
      Api.rpc("lapid_mission_start", "p_id" to id)
         } catch (e: Exception) {
      away.remove(id)
      running = null
      throw e
  }
     }
        }
        running = id
        leftAt = 0L
        try {
     ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        } catch (e: Exception) {
            running = null
            Lapid.say(if (Lang.en) "No app can open this link" else "Aucune application ne peut ouvrir ce lien")
 }
    }

    fun left() {
        if (running != null && leftAt == 0L) leftAt = System.currentTimeMillis()
    }

    fun returned() {
        val id = running ?: return
        if (leftAt == 0L) return
        running = null
 away[id] = (away[id] ?: 0L) + System.currentTimeMillis() - leftAt
        leftAt = 0L
        val m = list.firstOrNull { it.optString("id") == id } ?: return
        val rest = m.optInt("target", 1) - progress(m)
        if (rest > 0) Lapid.say(if (Lang.en) "${rest}s left: open the link again to continue" else "Encore $rest s : rouvre le lien pour continuer")
        Lapid.act { delay(900); load() }
    }
}

@Composable
fun MissionCards() {
    val ctx = LocalContext.current
    var watch by remember { mutableStateOf<JSONObject?>(null) }
    LaunchedEffect(Unit) { Lapid.act { Mission.load() } }
    DisposableEffect(ctx) {
        val life = (ctx as? LifecycleOwner)?.lifecycle
        val o = LifecycleEventObserver { _, e ->
     if (e == Lifecycle.Event.ON_PAUSE) Mission.left() else if (e == Lifecycle.Event.ON_RESUME) Mission.returned()
        }
        life?.addObserver(o)
 onDispose { life?.removeObserver(o) }
    }
    if (Mission.list.isEmpty()) return
    H("Missions", 20, Modifier.padding(top = 8.dp))
    Sub("Vidéos, liens et défis à faire pour gagner des orbes.")
    Mission.list.forEach { m ->
        val id = m.optString("id")
        val kind = m.optString("kind")
        val goal = maxOf(1, m.optInt("target", 1))
 val claimed = m.optBoolean("claimed")
 val n = if (claimed) goal else Mission.progress(m)
        val reward = m.optInt("reward")
        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(C.raised).padding(16.dp), Arrangement.spacedBy(8.dp)) {
     Row(verticalAlignment = Alignment.CenterVertically) {
  Column(Modifier.weight(1f).padding(end = 10.dp)) {
      Text(m.optString("name"), fontWeight = FontWeight.Bold, fontSize = 17.sp)
      Sub(m.optString("desc"))
      if (m.optBoolean("daily")) Sub("Revient chaque jour")
  }
         if (claimed) Text("Terminée", color = C.ok, fontWeight = FontWeight.Bold, fontSize = 14.sp)
         else if (Mission.done(m)) Btn("+$reward") { Lapid.act { Mission.claim(id) } }
         else Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(6.dp)) {
      Text("+$reward", color = C.flame, fontWeight = FontWeight.Bold)
      if (kind == "video") Btn("Regarder", kind = "soft") { watch = m }
      if (kind == "link") Btn("Ouvrir", kind = "soft") { Mission.open(ctx, m) }
         }
     }
     Bar(n / goal.toFloat())
     Sub((if (Lang.en) "$n of $goal" else "$n sur $goal") + if (kind == "messages") "" else " s")
 }
    }
    H("Quêtes", 20, Modifier.padding(top = 8.dp))
    watch?.let { m ->
        WatchSheet(m) {
     watch = null
     Lapid.act { Mission.load() }
        }
    }
}

@Composable
private fun Bar(part: Float) {
    Box(Modifier.fillMaxWidth().height(7.dp).clip(CircleShape).background(C.high)) {
        Box(Modifier.fillMaxHeight().fillMaxWidth(part.coerceIn(0f, 1f)).background(C.brand))
    }
}

/** Seul lien entre la page du lecteur et l'app : lecture en cours ou erreur. */
private class Bridge {
    @Volatile var playing = false
    @Volatile var failed = false

    @JavascriptInterface
    fun state(on: Boolean) { playing = on }

    @JavascriptInterface
    fun fail() { failed = true }
}

private fun player(url: String): String {
    val head = "<!doctype html><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"referrer\" content=\"strict-origin-when-cross-origin\">" +
        "<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}video,iframe,#p{width:100%;height:100%;border:0;display:block}</style>"
    val yt = YOUTUBE.find(url)?.groupValues?.get(1)
    if (yt != null) return head + "<div id=\"p\"></div><script>function onYouTubeIframeAPIReady(){new YT.Player('p',{host:'https://www.youtube-nocookie.com',videoId:'" + yt +
        "',playerVars:{autoplay:1,playsinline:1,rel:0,loop:1,playlist:'" + yt + "',origin:'https://lapid.gt.tc'},events:{onError:function(){L.fail()},onStateChange:function(e){L.state(e.data===1)}}})}</script>" +
        "<script src=\"https://www.youtube.com/iframe_api\"></script>"
    return head + "<video id=\"v\" autoplay loop playsinline controls></video><script>var v=document.getElementById('v');v.onerror=function(){L.fail()};v.src=" + JSONObject.quote(url) +
 ";setInterval(function(){L.state(!v.paused&&v.readyState>2)},400)</script>"
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun WatchSheet(m: JSONObject, close: () -> Unit) {
    val id = m.optString("id")
    val goal = maxOf(1, m.optInt("target", 1))
    val bridge = remember { Bridge() }
    val html = remember { player(m.optString("url")) }
    var web by remember { mutableStateOf<WebView?>(null) }
    var base by remember { mutableIntStateOf(m.optInt("progress")) }
    var extra by remember { mutableIntStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    val over = base >= goal
    LaunchedEffect(Unit) {
        var first = true
 var warned = false
 while (base < goal) {
     delay(1000)
     if (bridge.failed && !warned) {
         warned = true
  Lapid.say("Cette vidéo ne peut pas être lue ici")
     }
     val on = bridge.playing && web?.windowVisibility == View.VISIBLE
     if (!on) {
         if (first || extra == 0) {
      first = true
      extra = 0
      continue
         }
     } else if (!first) {
  extra++
         if (extra < 5 && base + extra < goal) continue
     }
     try {
         base = (Api.rpc("lapid_mission_beat", "p_id" to id, "p_restart" to first) as? Number)?.toInt() ?: base
         first = !on
     } catch (e: CancellationException) {
  throw e
     } catch (e: Exception) {
  Lapid.say(if (e is ApiError) e.message else "Connexion impossible, vérifie ton réseau")
  first = true
         if (e is ApiError) {
      close()
      return@LaunchedEffect
  }
     }
     extra = 0
        }
    }
    Sheet(close) {
        H(m.optString("name"))
        Sub("Le temps ne compte que pendant la lecture.")
        Spacer(Modifier.height(14.dp))
 AndroidView(
     factory = { c ->
         WebView(c).apply {
      settings.javaScriptEnabled = true
      settings.domStorageEnabled = true
      settings.mediaPlaybackRequiresUserGesture = false
      settings.allowFileAccess = false
      settings.allowContentAccess = false
      setBackgroundColor(android.graphics.Color.BLACK)
      webChromeClient = WebChromeClient()
      webViewClient = object : WebViewClient() {
          // aucune navigation hors du lecteur
          override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = request.isForMainFrame
      }
      addJavascriptInterface(bridge, "L")
      loadDataWithBaseURL("https://lapid.gt.tc/", html, "text/html", "utf-8", null)
      web = this
         }
            },
     modifier = Modifier.fillMaxWidth().aspectRatio(16f / 9f).clip(RoundedCornerShape(16.dp)),
            onRelease = { it.destroy() },
        )
 Spacer(Modifier.height(14.dp))
        val n = if (over) goal else maxOf(0, minOf(base + extra, goal - 1))
        Bar(n / goal.toFloat())
        Spacer(Modifier.height(6.dp))
 Sub((if (Lang.en) "$n of $goal" else "$n sur $goal") + " s")
        Spacer(Modifier.height(14.dp))
        val reward = m.optInt("reward")
        Btn("+$reward orbes", Modifier.fillMaxWidth(), enabled = over && !busy) {
     busy = true
     Lapid.act { try { Mission.claim(id); close() } finally { busy = false } }
        }
    }
}

// ---------- administration ----------

private val MISSION_KINDS = listOf("video" to "Regarder une vidéo", "link" to "Ouvrir un lien", "messages" to "Envoyer des messages")

@Composable
fun MissionAdmin(back: () -> Unit) {
    var tick by remember { mutableIntStateOf(0) }
    var list by remember { mutableStateOf<List<JSONObject>?>(null) }
    var edit by remember { mutableStateOf<JSONObject?>(null) }
    LaunchedEffect(tick) { Lapid.act { list = Api.select("lapid_missions", "select=*&order=sort,created_at") } }
    Page("Missions", back, { IconBtn(Icons.Rounded.Add, "Nouvelle mission", tint = C.flame) { edit = JSONObject() } }) {
 val l = list
        if (l == null) Spinner()
 else if (l.isEmpty()) Empty(Icons.Rounded.PlayArrow, "Aucune mission", "Aucune mission. Ajoute une vidéo ou un lien.")
 else l.forEach { m ->
     Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(C.raised).clickable { edit = m }.padding(14.dp), Arrangement.spacedBy(4.dp)) {
  Text(m.optString("name"), fontWeight = FontWeight.Bold, fontSize = 16.sp)
         Sub(m.optString("description"))
         val unit = if (m.optString("kind") == "messages") "" else " s"
         Sub(
      tr(MISSION_KINDS.firstOrNull { it.first == m.optString("kind") }?.second ?: "?") + " · ${m.optInt("target")}$unit · " + tr("${m.optInt("reward")} orbes") +
          (if (m.optBoolean("daily")) " · " + tr("Chaque jour") else "") + if (m.optBoolean("active")) "" else " · " + tr("désactivée"),
         )
  m.str("url")?.let { Sub(it) }
     }
        }
    }
    edit?.let { MissionForm(it, (list?.size ?: 0) * 10 + 10, { edit = null }) { edit = null; tick++ } }
}

@Composable
private fun MissionForm(m: JSONObject, sort: Int, close: () -> Unit, done: () -> Unit) {
    val id = m.str("id")
    var kind by remember { mutableStateOf(m.optString("kind", "video")) }
    var name by remember { mutableStateOf(m.optString("name")) }
    var desc by remember { mutableStateOf(m.optString("description")) }
    var url by remember { mutableStateOf(m.str("url") ?: "") }
    var target by remember { mutableStateOf("${m.optInt("target", 30)}") }
    var reward by remember { mutableStateOf("${m.optInt("reward", 15)}") }
    var daily by remember { mutableStateOf(m.optBoolean("daily", true)) }
    var active by remember { mutableStateOf(m.optBoolean("active", true)) }
    var end by remember { mutableStateOf(m.str("ends_at")?.takeIf { it.isNotEmpty() }?.let { parseTime(it).atZone(ZoneId.systemDefault()).toLocalDate().toString() } ?: "") }
    var del by remember { mutableStateOf(false) }
    Sheet(close) {
        H(if (id == null) "Nouvelle mission" else "Modifier la mission")
        Spacer(Modifier.height(14.dp))
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Chips(MISSION_KINDS, kind) { kind = it }
     Field(name, { name = it.take(60) }, "Séance courte", label = "Nom")
     Field(desc, { desc = it.take(200) }, "Facultatif", label = "Description")
     if (kind != "messages") Field(url, { url = it.trim().take(500) }, "https://…", label = "Lien (https://…)", type = KeyboardType.Uri)
     if (kind == "video") Sub("YouTube interdit de récompenser les vues : préfère un fichier .mp4 ou .webm.")
     Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
         Field(target, { target = it.filter(Char::isDigit).take(4) }, "30", Modifier.weight(1f), if (kind == "messages") "Nombre de messages" else "Durée (secondes)", type = KeyboardType.Number)
         Field(reward, { reward = it.filter(Char::isDigit).take(5) }, "15", Modifier.weight(1f), "Orbes", type = KeyboardType.Number)
     }
     Field(end, { end = it.trim().take(10) }, "2027-01-31", label = "Date de fin (facultatif)")
     Toggle("Chaque jour", "Décochée : la mission ne se fait qu'une seule fois.", daily) { daily = it }
     Toggle("Active", "Visible par tout le monde.", active) { active = it }
     Btn("Enregistrer", Modifier.fillMaxWidth(), enabled = name.isNotBlank() && (target.toIntOrNull() ?: 0) > 0 && reward.isNotEmpty()) {
         if (kind != "messages" && !url.startsWith("https://")) return@Btn Lapid.say("Le lien doit commencer par https://")
  if (kind == "video" && !YOUTUBE.containsMatchIn(url) && !VIDEO_FILE.containsMatchIn(url)) return@Btn Lapid.say("La vidéo doit être un lien YouTube ou un fichier .mp4 ou .webm")
         if (target.toInt() > 3600) return@Btn Lapid.say("La durée maximale est de 3600")
         val until = if (end.isEmpty()) null else try {
      LocalDate.parse(end).plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().minusSeconds(1).toString()
         } catch (e: Exception) {
      return@Btn Lapid.say("Date invalide, par exemple 2027-01-31")
         }
  val row = obj(
      "kind" to kind, "name" to name.trim(), "description" to desc.trim(), "url" to if (kind == "messages") null else url,
      "target" to target.toInt(), "reward" to minOf(10000, reward.toInt()), "daily" to daily, "active" to active, "ends_at" to until,
         )
         Lapid.act({ Lapid.say("Mission enregistrée"); done() }) {
      if (id == null) Api.add("lapid_missions", row.put("sort", sort)) else Api.update("lapid_missions", "id=eq.$id", row)
  }
     }
     if (id != null) Btn("Supprimer la mission", Modifier.fillMaxWidth(), "bad") { del = true }
        }
    }
    if (del) Confirm("Supprimer la mission", "Les orbes déjà gagnées restent acquises.", "Supprimer", { del = false }) { Api.delete("lapid_missions", "id=eq.$id"); done() }
}
