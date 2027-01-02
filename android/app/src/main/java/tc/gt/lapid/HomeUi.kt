@file:OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)

package tc.gt.lapid

import android.Manifest
import androidx.activity.compose.BackHandler
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Chat
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.CallEnd
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.MicOff
import androidx.compose.material.icons.rounded.PersonAdd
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.chrisbanes.haze.HazeState
import dev.chrisbanes.haze.hazeSource

// ---------- connexion ----------

@Composable
fun LoginScreen() {
    var mode by remember { mutableStateOf("login") }
    var email by remember { mutableStateOf("") }
    var pass by remember { mutableStateOf("") }
    var name by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var factor by remember { mutableStateOf<String?>(null) }
    var kind by remember { mutableStateOf("login") }
    var sent by remember { mutableStateOf(0L) }
    fun ask(k: String) {
        kind = k
        code = ""
        sent = System.currentTimeMillis()
        mode = "code"
    }
    fun resend() {
        if (System.currentTimeMillis() - sent < 60_000) return Lapid.say("Attends une minute avant de demander un autre code")
        sent = System.currentTimeMillis()
        Lapid.act {
            if (kind == "recovery") Api.recover(email.trim()) else Api.resend(email.trim())
            Lapid.say("Code renvoyé")
        }
    }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(Limits.toLogin) { if (Limits.toLogin > 0) mode = "login" }
    fun go() {
        if (busy) return
        if (mode == "signup" && !Regex("[A-Za-z0-9._-]{2,32}").matches(name)) return Lapid.say("Nom : 2 à 32 lettres, chiffres, points ou tirets")
        busy = true
        Lapid.act {
     try {
         val f = factor
  when {
      f != null && kind == "recovery" -> { Api.recoveryMfa(f, code.trim()); factor = null; code = ""; mode = "newpass" }
      f != null -> { Api.mfa(f, code.trim()); Lapid.start(pass) }
      mode == "code" && kind == "recovery" -> { factor = Api.verifyRecovery(email.trim(), code); code = ""; pass = ""; if (factor == null) mode = "newpass" }
      mode == "code" -> { Api.verifySignup(email.trim(), code); Limits.made(true); Lapid.start(pass) }
      mode == "newpass" -> { Api.newPassword(pass); E2E.newPass = pass; Lapid.start(pass) }
      mode == "forgot" -> { Api.recover(email.trim()); ask("recovery") }
      mode == "signup" -> {
          Limits.check()
          if (Api.signup(email.trim(), pass, name)) { Limits.made(true); Lapid.start(pass) } else ask("signup")
      }
      else -> {
          kind = "login"
          try {
              factor = Api.login(email.trim(), pass)
              if (factor == null) Lapid.start(pass)
          } catch (e: ApiError) {
              if (e.message != "Confirme d'abord ton adresse e-mail") throw e
              ask("signup")
              Api.resend(email.trim())
          }
      }
         }
     } finally {
         busy = false
     }
 }
    }
    Column(
        Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(C.panel, C.base))).verticalScroll(rememberScrollState()).systemBarsPadding().imePadding().padding(26.dp),
        Arrangement.Center,
    ) {
        Logo(76.dp)
        Spacer(Modifier.height(20.dp))
        H(if (factor != null) "Vérifie que c'est toi" else if (mode == "signup") "Rejoins ta bande" else if (mode == "forgot") "Mot de passe oublié" else if (mode == "code") "Vérifie tes e-mails" else if (mode == "newpass") "Nouveau mot de passe" else "Content de te revoir", 44)
        Spacer(Modifier.height(26.dp))
 if (factor != null) {
     Field(code, { code = it.filter { c -> c.isDigit() }.take(6) }, "123456", label = "Code de ton application d'authentification", type = KeyboardType.NumberPassword, onDone = ::go)
        } else {
     if (mode == "signup") Field(name, { name = it.trim() }, "aymane", Modifier.padding(bottom = 14.dp), "Nom d'utilisateur")
     if (mode == "code") {
         Sub(if (kind == "recovery") "Si un compte existe pour ${email.trim()}, un code vient de partir. Regarde aussi tes indésirables." else "Un code vient de partir vers ${email.trim()}. Regarde aussi tes indésirables.", Modifier.padding(bottom = 14.dp))
         Field(code, { code = it.filter { c -> c.isDigit() }.take(10) }, "123456", label = "Code reçu par e-mail", type = KeyboardType.Number, onDone = { if (code.length >= 6) go() })
     } else if (mode != "newpass") Field(email, { email = it }, "toi@exemple.fr", label = "E-mail", type = KeyboardType.Email, onDone = if (mode == "forgot") ::go else null)
     if (mode != "forgot" && mode != "code") Field(pass, { pass = it }, if (mode == "signup" || mode == "newpass") "8 caractères minimum" else "Ton mot de passe", Modifier.padding(top = 14.dp), "Mot de passe", true, onDone = ::go)
     if (mode == "forgot" || mode == "newpass") Sub("Tes anciens messages privés restent protégés par ton ancien mot de passe. Lapid peut te le demander pour les relire.", Modifier.padding(top = 10.dp))
 }
        Spacer(Modifier.height(22.dp))
        val ok = if (factor != null) code.length == 6 else if (mode == "code") code.length >= 6 else if (mode == "newpass") pass.length >= 8 else email.isNotBlank() && (mode == "forgot" || pass.length >= (if (mode == "signup") 8 else 6))
        Btn(if (busy) "Un instant…" else if (factor != null) "Vérifier" else if (mode == "signup") "Créer mon compte" else if (mode == "forgot") "Envoyer le code" else if (mode == "code") "Vérifier" else if (mode == "newpass") "Enregistrer le mot de passe" else "Se connecter", Modifier.fillMaxWidth(), enabled = ok && !busy) { go() }
        Spacer(Modifier.height(10.dp))
 if (factor == null) {
     if (mode == "code") Text("Renvoyer le code", Modifier.align(Alignment.CenterHorizontally).clip(CircleShape).clickable { resend() }.padding(14.dp), color = C.mut, fontWeight = FontWeight.SemiBold)
     Btn(if (mode == "login") "Créer un compte" else if (mode == "signup") "J'ai déjà un compte" else "Retour à la connexion", Modifier.fillMaxWidth(), "soft") { mode = if (mode == "login") "signup" else "login" }
     if (mode == "login") Text("Mot de passe oublié ?", Modifier.align(Alignment.CenterHorizontally).clip(CircleShape).clickable { mode = "forgot" }.padding(14.dp), color = C.mut, fontWeight = FontWeight.SemiBold)
            LoginFooter(mode == "signup")
        }
    }
}

@Composable
fun LoadingScreen() {
    if (Lapid.error == null) {
        HomeSkeleton()
        return
    }
    Column(Modifier.fillMaxSize().background(C.base).padding(30.dp), Arrangement.Center, Alignment.CenterHorizontally) {
        Logo(88.dp)
        Spacer(Modifier.height(28.dp))
 val e = Lapid.error
        if (e != null) {
     Sub(e)
     Spacer(Modifier.height(16.dp))
     Btn("Réessayer") { Lapid.start() }
     Spacer(Modifier.height(10.dp))
     Btn("Se déconnecter", kind = "soft") { Lapid.logout() }
        }
    }
}

@Composable
fun UnlockSheet(close: () -> Unit) {
    var p by remember { mutableStateOf("") }
    var lost by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    fun go() {
 busy = true
 Lapid.act {
     try {
         if (lost) {
             if (Lapid.renewKeys(p)) { close(); Lapid.say("Nouvelles clés créées") } else Lapid.say("Mot de passe incorrect")
         } else if (Lapid.unlock(p)) { close(); Lapid.say("Messages déverrouillés") } else Lapid.say("Mot de passe incorrect pour ces clés")
     } finally {
  busy = false
     }
        }
    }
    Sheet(close) {
 H("Déverrouille tes messages")
 Spacer(Modifier.height(8.dp))
        Sub(if (lost) "Tu peux repartir avec de nouvelles clés. Tes anciens messages privés chiffrés deviendront illisibles pour toi." else "Ils sont chiffrés de bout en bout. Entre ton mot de passe Lapid pour les lire sur ce téléphone. Si tu l'as changé récemment, essaie aussi l'ancien.")
        Spacer(Modifier.height(16.dp))
 Field(p, { p = it }, if (lost) "Ton mot de passe actuel" else "Ton mot de passe", password = true, onDone = if (lost) null else ::go)
 Spacer(Modifier.height(14.dp))
        Btn(if (busy) "Un instant…" else if (lost) "Créer de nouvelles clés" else "Déverrouiller", Modifier.fillMaxWidth(), if (lost) "bad" else "main", enabled = p.isNotEmpty() && !busy) { go() }
        if (E2E.hasBackup) Text(if (lost) "Retour" else "Ancien mot de passe oublié ?", Modifier.padding(top = 6.dp).clip(CircleShape).clickable { lost = !lost; p = "" }.padding(14.dp), color = C.mut, fontWeight = FontWeight.SemiBold)
    }
}

// ---------- onglets ----------

@Composable
fun Tabs() {
    BackHandler(Nav.tab != Tab.HOME || Nav.server != null) { if (Nav.tab != Tab.HOME) Nav.tab = Tab.HOME else Nav.server = null }
    val haze = remember { HazeState() }
    val step = with(LocalDensity.current) { 24.dp.toPx() }
    val watch = remember(step) { BarScroll(step) }
    LaunchedEffect(Nav.tab, Nav.server) { Bar.small = false }
    Box(Modifier.fillMaxSize()) {
        Box(Modifier.fillMaxSize().hazeSource(haze).background(C.panel).nestedScroll(watch)) {
            Crossfade(Nav.tab, animationSpec = tween(200), label = "onglet") { tab -> when (tab) {
         Tab.HOME -> Home()
  Tab.FRIENDS -> Friends()
  Tab.SHOP -> ShopScreen()
  Tab.ME -> MeScreen()
            } }
        }
        Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(barSpace() + 20.dp).background(Brush.verticalGradient(listOf(Color.Transparent, C.base.copy(alpha = 0.8f)))))
        Column(Modifier.align(Alignment.BottomCenter)) {
 if (Rtc.active) CallBar()
            BottomBar(haze)
        }
    }
}

@Composable
private fun CallBar() {
    val v = Rtc.voice
    Row(Modifier.padding(16.dp, 0.dp, 16.dp, 10.dp).fillMaxWidth().clip(CircleShape).background(Color(if (Look.light) 0xFFDDF1E4 else 0xFF14291B)).clickable { Nav.call = true }.padding(start = 16.dp, end = 6.dp, top = 4.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
 Icon(if (v != null) Icons.AutoMirrored.Rounded.VolumeUp else Icons.Rounded.Call, null, Modifier.size(20.dp), tint = C.ok)
        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
     Text(if (v != null) "Voix connectée" else if (Rtc.phase == Rtc.Phase.ON) "Appel en cours" else "Connexion…", color = Color(if (Look.light) 0xFF14633A else 0xFF6FD58D), fontWeight = FontWeight.Bold, fontSize = 14.sp)
     Sub((v?.name ?: Rtc.other?.let { Lapid.prof(it).shown } ?: "") + if (Rtc.since > 0) " · " + Elapsed(Rtc.since) else "", max = 1)
        }
 IconBtn(Icons.Rounded.CallEnd, "Raccrocher", tint = C.bad) { Rtc.hang() }
    }
}

// ---------- accueil : serveurs et messages ----------

@Composable
private fun Home() {
    var add by remember { mutableStateOf(false) }
    val sel = Lapid.servers.firstOrNull { it.id == Nav.server }
    LaunchedEffect(sel?.id, Lapid.channels[sel?.id ?: ""]) { Rtc.watch(sel?.id) }
    Row(Modifier.fillMaxSize().background(C.base)) {
        LazyColumn(
     Modifier.width(72.dp).fillMaxHeight(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp),
     contentPadding = WindowInsets.statusBars.asPaddingValues().let { PaddingValues(top = it.calculateTopPadding() + 10.dp, bottom = barSpace()) },
        ) {
            item {
  RailItem(sel == null, Lapid.dms.sumOf { Lapid.unread[it.id] ?: 0 }, { Nav.server = null }) { r ->
      Box(Modifier.size(50.dp).clip(RoundedCornerShape(r)).background(if (sel == null) C.high else C.raised), Alignment.Center) { Logo(32.dp) }
         }
     }
     item { Box(Modifier.width(30.dp).height(2.dp).clip(CircleShape).background(C.high)) }
            items(Lapid.servers, key = { it.id }) { s ->
         RailItem(sel?.id == s.id, Lapid.channels[s.id]?.sumOf { Lapid.unread[it.id] ?: 0 } ?: 0, { Nav.server = s.id }) { r -> Pic(s.icon, s.name, 50.dp, radius = r) }
     }
     item { Box(Modifier.size(50.dp).clip(CircleShape).background(C.raised).clickable { add = true }, Alignment.Center) { Icon(Icons.Rounded.Add, "Ajouter un serveur", tint = C.flame) } }
        }
        // Le panneau monte jusqu'en haut de l'écran, sous la barre d'état.
        Box(Modifier.weight(1f).fillMaxHeight().background(C.panel)) { if (sel == null) DmList() else ServerPanel(sel) }
    }
    if (add) AddServer { add = false }
}

@Composable
private fun RailItem(on: Boolean, n: Int, click: () -> Unit, content: @Composable (androidx.compose.ui.unit.Dp) -> Unit) {
    val r by animateDpAsState(if (on) 16.dp else 25.dp, label = "forme")
    val bar by animateDpAsState(if (on) 36.dp else if (n > 0) 8.dp else 0.dp, label = "barre")
    Box(Modifier.width(72.dp), Alignment.Center) {
        Box(Modifier.align(Alignment.CenterStart).size(4.dp, bar).clip(RoundedCornerShape(topEnd = 4.dp, bottomEnd = 4.dp)).background(C.brand))
        Box {
     Box(Modifier.clip(RoundedCornerShape(r)).clickable { click() }) { content(r) }
     Count(n, Modifier.align(Alignment.BottomEnd).offset(4.dp, 3.dp))
        }
    }
}

@Composable
private fun DmList() {
    val (req, list) = Lapid.dms.partition { Lapid.isRequest(it) }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = WindowInsets.statusBars.asPaddingValues().let { PaddingValues(10.dp, it.calculateTopPadding() + 14.dp, 10.dp, barSpace()) }) {
        item { H("Messages", 30, Modifier.padding(start = 6.dp, bottom = 14.dp)) }
        if (!E2E.ready) item {
     Row(Modifier.fillMaxWidth().padding(bottom = 12.dp).clip(RoundedCornerShape(16.dp)).background(C.soft).clickable { Nav.unlock = true }.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
  Icon(Icons.Rounded.Lock, null, tint = C.flame)
  Text("Touche pour déverrouiller tes messages", Modifier.padding(start = 12.dp), fontWeight = FontWeight.SemiBold)
     }
        }
        if (req.isNotEmpty()) {
     item { Section("Demandes de message", req.size) }
     items(req, key = { it.id }) { DmRow(it) }
     item { Section("Conversations") }
        }
        items(list, key = { it.id }) { DmRow(it) }
        if (Lapid.dms.isEmpty()) item { Empty(Icons.AutoMirrored.Rounded.Chat, "Aucune conversation", "Ajoute un ami pour commencer à discuter.") }
    }
}

@Composable
private fun Section(t: String, n: Int = 0) {
    Row(Modifier.padding(start = 8.dp, top = 14.dp, bottom = 6.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
        Text(t, color = C.mut, fontSize = 13.sp, fontWeight = FontWeight.Bold)
        Count(n)
    }
}

@Composable
private fun DmRow(d: Dm) {
    val n = Lapid.unread[d.id] ?: 0
    val p = Lapid.prof(d.other)
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).clickable { Lapid.openChat(Target(d.id, null, d.other)) }.padding(8.dp, 9.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Avatar(d.other, 46.dp, true)
        Column(Modifier.weight(1f).padding(start = 14.dp, end = 8.dp)) {
     Text(p.shown, fontSize = 17.sp, fontWeight = if (n > 0) FontWeight.ExtraBold else FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Sub(if (Lapid.isTyping(d.other)) tr("Écrit…") else p.status?.takeIf { it.isNotBlank() } ?: statusLabel(presenceOf(d.other)), max = 1)
 }
        Count(n)
    }
}

@Composable
private fun ServerPanel(s: Server) {
    val list = Lapid.channels[s.id] ?: emptyList()
    var can by remember(s.id) { mutableStateOf(s.owner == Api.uid) }
    var create by remember { mutableStateOf<String?>(null) }
    var menu by remember { mutableStateOf(false) }
    val shut = remember(s.id) { androidx.compose.runtime.mutableStateListOf<String>() }
    LaunchedEffect(s.id) {
        if (!can) try {
     val p = (Api.rpc("lapid_server_perms", "p_server" to s.id, "p_user" to Api.uid) as? Number)?.toLong() ?: 0L
            can = p and 2L != 0L
 } catch (e: Exception) {
     can = false
        }
    }
    LazyColumn(Modifier.fillMaxSize(), contentPadding = WindowInsets.statusBars.asPaddingValues().let { PaddingValues(8.dp, it.calculateTopPadding() + 8.dp, 8.dp, barSpace()) }) {
        item {
     Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable { menu = true }.padding(8.dp, 10.dp), verticalAlignment = Alignment.CenterVertically) {
  H(s.name, 24, Modifier.weight(1f), max = 2)
         Icon(Icons.Rounded.KeyboardArrowDown, "Options du serveur", tint = C.mut)
     }
 }
        item { PackRows(s) }
        list.groupBy { it.category?.takeIf { c -> c.isNotBlank() } ?: "" }.toSortedMap().forEach { (cat, chans) ->
     val groups = if (cat.isNotEmpty()) listOf(cat to chans) else listOf("Salons textuels" to chans.filter { it.type != "voice" }, "Salons vocaux" to chans.filter { it.type == "voice" })
     groups.filter { it.second.isNotEmpty() }.forEach { (title, l) ->
         val id = "$cat/$title"
         item(id) {
      Row(Modifier.fillMaxWidth().padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
   Text(title, Modifier.weight(1f).clip(RoundedCornerShape(8.dp)).clickable { if (id in shut) shut.remove(id) else shut.add(id) }.padding(8.dp, 6.dp), color = C.mut, fontSize = 13.sp, fontWeight = FontWeight.Bold, maxLines = 1)
   if (can) Box(Modifier.size(34.dp).clip(CircleShape).clickable { create = cat }, Alignment.Center) { Icon(Icons.Rounded.Add, "Créer un salon", Modifier.size(20.dp), tint = C.mut) }
      }
         }
         if (id !in shut) items(l, key = { it.id }) { ch -> if (ch.type == "voice") VoiceRow(ch) else TextRow(ch) }
            }
        }
 if (list.isEmpty()) item { Empty(Icons.Rounded.Tag, "Aucun salon", "Ce serveur est encore vide.") }
    }
    create?.let { cat -> CreateChannel(s, cat) { create = null } }
    if (menu) ServerMenu(s, can, { create = "" }) { menu = false }
}

@Composable
private fun TextRow(ch: Channel) {
    val n = Lapid.unread[ch.id] ?: 0
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { Lapid.openChat(Target(ch.id, ch.server, null)) }.padding(10.dp, 11.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
 Icon(Icons.Rounded.Tag, null, Modifier.size(20.dp), tint = C.mut)
        Text(ch.name, Modifier.weight(1f).padding(horizontal = 10.dp), fontSize = 16.sp, fontWeight = if (n > 0) FontWeight.Bold else FontWeight.Medium, color = if (n > 0) C.text else C.mut, maxLines = 1, overflow = TextOverflow.Ellipsis)
 Count(n)
    }
}

@Composable
private fun VoiceRow(ch: Channel) {
    val on = Rtc.voice?.id == ch.id
    val ppl = Rtc.people[ch.id] ?: emptyMap()
    Column {
        Row(
     Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).then(if (on) Modifier.background(C.soft) else Modifier)
         .clickable { if (on) Nav.call = true else MainActivity.need(Manifest.permission.RECORD_AUDIO) { if (it) { Rtc.join(ch); Nav.call = true } else Lapid.say("Autorise le micro pour rejoindre le vocal") } }
  .padding(10.dp, 11.dp),
     verticalAlignment = Alignment.CenterVertically,
        ) {
     Icon(Icons.AutoMirrored.Rounded.VolumeUp, null, Modifier.size(20.dp), tint = if (on) C.ok else C.mut)
     Text(ch.name, Modifier.weight(1f).padding(horizontal = 10.dp), fontSize = 16.sp, fontWeight = FontWeight.Medium, color = if (on) C.text else C.mut, maxLines = 1, overflow = TextOverflow.Ellipsis)
     if (on && Rtc.since > 0) Text(Elapsed(Rtc.since), color = C.ok, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
 }
        ppl.forEach { (u, st) ->
     Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp)).clickable { Nav.profile = u }.padding(start = 40.dp, end = 10.dp, top = 4.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
         Avatar(u, 26.dp)
         Text(Lapid.prof(u).shown, Modifier.weight(1f).padding(start = 10.dp), color = if (Rtc.speaking[u] == true) C.text else C.mut, fontSize = 14.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
         if (st.optBoolean("muted") || st.optBoolean("deaf")) Icon(Icons.Rounded.MicOff, "Micro coupé", Modifier.size(16.dp), tint = C.mut)
            }
        }
    }
}

@Composable
private fun ServerMenu(s: Server, can: Boolean, create: () -> Unit, close: () -> Unit) {
    val clip = LocalClipboardManager.current
    var members by remember { mutableStateOf<List<String>?>(null) }
    var sure by remember { mutableStateOf(false) }
    LaunchedEffect(s.id) { members = try { Lapid.members(s.id) } catch (e: Exception) { emptyList() } }
    Sheet(close) {
 Row(verticalAlignment = Alignment.CenterVertically) {
     Pic(s.icon, s.name, 56.dp, radius = 18.dp)
     Column(Modifier.padding(start = 14.dp)) {
  H(s.name, 24, max = 2)
         members?.let { Sub("${it.size} membre${if (it.size > 1) "s" else ""}") } ?: Bone(Modifier.padding(top = 5.dp).size(90.dp, 12.dp))
     }
        }
        Spacer(Modifier.height(12.dp))
        MenuRow(Icons.Rounded.ContentCopy, "Copier le code d'invitation : ${s.invite}") { clip.setText(AnnotatedString(s.invite)); Lapid.say("Code copié"); close() }
 if (can) MenuRow(Icons.Rounded.Add, "Créer un salon") { close(); create() }
        ServerExtras(s, close)
        if (s.owner != Api.uid) MenuRow(Icons.AutoMirrored.Rounded.Logout, if (sure) "Confirmer : quitter le serveur" else "Quitter le serveur", true) {
     if (!sure) sure = true else Lapid.act({ Nav.server = null; close() }) { Lapid.leaveServer(s.id) }
        }
        Section("Membres")
        if (members == null) Spinner()
        members?.sortedBy { presenceOf(it) == null }?.forEach { u ->
     Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { close(); Nav.profile = u }.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
  Avatar(u, 38.dp, true)
         Text(AnnotatedString(Lapid.prof(u).shown), Modifier.padding(start = 12.dp), fontWeight = FontWeight.SemiBold, color = if (presenceOf(u) == null) C.mut else C.text)
     }
        }
    }
}

@Composable
private fun CreateChannel(s: Server, category: String, close: () -> Unit) {
    var name by remember { mutableStateOf("") }
    var cat by remember { mutableStateOf(category) }
    var voice by remember { mutableStateOf(false) }
    var busy by remember { mutableStateOf(false) }
    Sheet(close) {
        H("Créer un salon")
        Spacer(Modifier.height(14.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
     Btn("Textuel", Modifier.weight(1f), if (voice) "soft" else "main", Icons.Rounded.Tag) { voice = false }
     Btn("Vocal", Modifier.weight(1f), if (voice) "main" else "soft", Icons.AutoMirrored.Rounded.VolumeUp) { voice = true }
        }
 Spacer(Modifier.height(14.dp))
        Field(name, { name = it }, if (voice) "Soirée" else "général", label = "Nom du salon")
        Spacer(Modifier.height(12.dp))
 Field(cat, { cat = it }, "Gaming", label = "Catégorie (facultatif)")
        Spacer(Modifier.height(16.dp))
        Btn("Créer le salon", Modifier.fillMaxWidth(), enabled = name.isNotBlank() && !busy) {
     busy = true
     Lapid.act { try { Lapid.createChannel(s.id, name.trim(), voice, cat.trim()); close() } finally { busy = false } }
 }
    }
}

@Composable
private fun AddServer(close: () -> Unit) {
    var name by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    fun run(f: suspend () -> String?) {
        busy = true
        Lapid.act { try { f()?.let { Nav.server = it }; close() } finally { busy = false } }
    }
    Sheet(close) {
        H("Crée ton serveur")
        Spacer(Modifier.height(14.dp))
 Field(name, { name = it.take(60) }, "Le serveur de la bande", label = "Nom")
 Spacer(Modifier.height(12.dp))
        Btn("Créer", Modifier.fillMaxWidth(), enabled = name.isNotBlank() && !busy) { run { Lapid.createServer(name.trim()) } }
        Spacer(Modifier.height(28.dp))
 H("Ou rejoins-en un")
        Spacer(Modifier.height(14.dp))
        Field(code, { code = it }, "Code d'invitation", label = "Code")
        Spacer(Modifier.height(12.dp))
        Btn("Rejoindre", Modifier.fillMaxWidth(), "soft", enabled = code.isNotBlank() && !busy) { run { Lapid.joinServer(code) } }
    }
}

// ---------- amis ----------

@Composable
private fun Friends() {
    var name by remember { mutableStateOf("") }
    val me = Api.uid
    fun add() {
        if (name.isBlank()) return
        Lapid.act({ name = ""; Lapid.say("Demande envoyée") }) { Lapid.addFriend(name) }
    }
    val all = Lapid.friends.toList()
    val ok = all.filter { it.status == "accepted" }.sortedBy { presenceOf(it.other) == null }
    val out = all.filter { it.status == "pending" && it.requester == me }
    LazyColumn(Modifier.fillMaxSize().background(C.panel), contentPadding = WindowInsets.statusBars.asPaddingValues().let { PaddingValues(16.dp, it.calculateTopPadding() + 14.dp, 16.dp, barSpace()) }) {
        item { H("Amis", 32) }
        item {
     Row(Modifier.padding(vertical = 14.dp), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
  Field(name, { name = it }, "nom#1234", Modifier.weight(1f), onDone = ::add)
         Btn("Ajouter", enabled = name.isNotBlank()) { add() }
     }
 }
        if (Lapid.incoming.isNotEmpty()) {
     item { Section("Demandes reçues", Lapid.incoming.size) }
     items(Lapid.incoming, key = { it.id }) { f ->
         FriendRow(f.other) {
      IconBtn(Icons.Rounded.Check, "Accepter", tint = C.ok) { Lapid.act { Lapid.acceptFriend(f) } }
      IconBtn(Icons.Rounded.Close, "Refuser", tint = C.bad) { Lapid.act { Lapid.removeFriend(f) } }
         }
     }
        }
        if (ok.isNotEmpty()) item { Section("Tous tes amis") }
        items(ok, key = { it.id }) { f ->
     FriendRow(f.other) {
         IconBtn(Icons.AutoMirrored.Rounded.Chat, "Message") { Nav.dm(f.other) }
         IconBtn(Icons.Rounded.Call, "Appeler", tint = C.flame) { MainActivity.need(Manifest.permission.RECORD_AUDIO) { if (it) Lapid.act { Rtc.call(Lapid.dmWith(f.other)); Nav.call = true } } }
     }
        }
        if (out.isNotEmpty()) item { Section("Demandes envoyées") }
        items(out, key = { it.id }) { f -> FriendRow(f.other) { IconBtn(Icons.Rounded.Close, "Annuler") { Lapid.act { Lapid.removeFriend(f) } } } }
 if (all.isEmpty()) item { Empty(Icons.Rounded.PersonAdd, "Pas encore d'amis", "Entre un nom d'utilisateur avec son #1234 pour envoyer une demande.") }
    }
}

@Composable
private fun FriendRow(uid: String, actions: @Composable RowScope.() -> Unit) {
    val p = Lapid.prof(uid)
    Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).clickable { Nav.profile = uid }.padding(6.dp, 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Avatar(uid, 46.dp, true)
        Column(Modifier.weight(1f).padding(start = 14.dp)) {
            Text(p.shown, fontSize = 17.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
     Sub(p.status?.takeIf { it.isNotBlank() } ?: statusLabel(presenceOf(uid)), max = 1)
 }
        actions()
    }
}
