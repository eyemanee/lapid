@file:OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)

package tc.gt.lapid

import android.Manifest
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.animateDpAsState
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
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.MicOff
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.Storefront
import androidx.compose.material.icons.rounded.Tag
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

// ---------- connexion ----------

@Composable
fun LoginScreen() {
    var mode by remember { mutableStateOf("login") }
    var email by remember { mutableStateOf("") }
    var pass by remember { mutableStateOf("") }
    var name by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var factor by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    fun go() {
        if (busy) return
        if (mode == "signup" && !Regex("[A-Za-z0-9._-]{2,32}").matches(name)) return Lapid.say("Nom : 2 à 32 lettres, chiffres, points ou tirets")
        busy = true
        Lapid.act {
     try {
         val f = factor
  when {
      f != null -> { Api.mfa(f, code.trim()); Lapid.start(pass) }
      mode == "forgot" -> { Api.recover(email.trim()); mode = "login"; Lapid.say("E-mail envoyé, vérifie ta boîte de réception") }
      mode == "signup" -> if (Api.signup(email.trim(), pass, name)) Lapid.start(pass) else { mode = "login"; Lapid.say("Confirme ton compte avec l'e-mail reçu, puis connecte-toi") }
      else -> { factor = Api.login(email.trim(), pass); if (factor == null) Lapid.start(pass) }
         }
     } finally {
         busy = false
     }
 }
    }
    Column(
        Modifier.fillMaxSize().background(C.base).verticalScroll(rememberScrollState()).systemBarsPadding().imePadding().padding(26.dp),
        Arrangement.Center,
    ) {
        Logo(76.dp)
        Spacer(Modifier.height(20.dp))
        H(if (factor != null) "Vérifie que c'est toi" else if (mode == "signup") "Rejoins ta bande" else if (mode == "forgot") "Mot de passe oublié" else "Content de te revoir", 38)
        Spacer(Modifier.height(26.dp))
 if (factor != null) {
     Field(code, { code = it.filter { c -> c.isDigit() }.take(6) }, "123456", label = "Code de ton application d'authentification", type = KeyboardType.NumberPassword, onDone = ::go)
        } else {
     if (mode == "signup") Field(name, { name = it.trim() }, "aymane", Modifier.padding(bottom = 14.dp), "Nom d'utilisateur")
     Field(email, { email = it }, "toi@exemple.fr", label = "E-mail", type = KeyboardType.Email, onDone = if (mode == "forgot") ::go else null)
     if (mode != "forgot") Field(pass, { pass = it }, "Ton mot de passe", Modifier.padding(top = 14.dp), "Mot de passe", true, onDone = ::go)
     if (mode == "forgot") Sub("Le nouveau mot de passe se choisit sur le site. Tes anciens messages privés pourraient devenir illisibles.", Modifier.padding(top = 10.dp))
 }
        Spacer(Modifier.height(22.dp))
        val ok = if (factor != null) code.length == 6 else email.isNotBlank() && (mode == "forgot" || pass.length >= 6)
        Btn(if (busy) "Un instant…" else if (factor != null) "Vérifier" else if (mode == "signup") "Créer mon compte" else if (mode == "forgot") "Envoyer le lien" else "Se connecter", Modifier.fillMaxWidth(), enabled = ok && !busy) { go() }
        Spacer(Modifier.height(10.dp))
 if (factor == null) {
     Btn(if (mode == "login") "Créer un compte" else "J'ai déjà un compte", Modifier.fillMaxWidth(), "soft") { mode = if (mode == "login") "signup" else "login" }
     if (mode == "login") Text("Mot de passe oublié ?", Modifier.align(Alignment.CenterHorizontally).clip(CircleShape).clickable { mode = "forgot" }.padding(14.dp), color = C.mut, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
fun LoadingScreen() {
    Column(Modifier.fillMaxSize().background(C.base).padding(30.dp), Arrangement.Center, Alignment.CenterHorizontally) {
        Logo(88.dp)
        Spacer(Modifier.height(28.dp))
 val e = Lapid.error
        if (e == null) Dots(C.flame, 9.dp)
        else {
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
    var busy by remember { mutableStateOf(false) }
    fun go() {
 busy = true
 Lapid.act {
     try {
         if (Lapid.unlock(p)) { close(); Lapid.say("Messages déverrouillés") } else Lapid.say("Mot de passe incorrect pour ces clés")
     } finally {
  busy = false
     }
        }
    }
    Sheet(close) {
 H("Déverrouille tes messages")
 Spacer(Modifier.height(8.dp))
        Sub("Ils sont chiffrés de bout en bout. Entre ton mot de passe Lapid pour les lire sur ce téléphone. Si tu l'as changé récemment, essaie aussi l'ancien.")
        Spacer(Modifier.height(16.dp))
 Field(p, { p = it }, "Ton mot de passe", password = true, onDone = ::go)
 Spacer(Modifier.height(14.dp))
        Btn(if (busy) "Un instant…" else "Déverrouiller", Modifier.fillMaxWidth(), enabled = p.isNotEmpty() && !busy) { go() }
    }
}

// ---------- onglets ----------

@Composable
fun Tabs() {
    BackHandler(Nav.tab != Tab.HOME || Nav.server != null) { if (Nav.tab != Tab.HOME) Nav.tab = Tab.HOME else Nav.server = null }
    Column(Modifier.fillMaxSize().background(C.panel)) {
        Box(Modifier.weight(1f)) {
     when (Nav.tab) {
         Tab.HOME -> Home()
  Tab.FRIENDS -> Friends()
  Tab.SHOP -> ShopScreen()
  Tab.ME -> MeScreen()
            }
        }
 if (Rtc.active) CallBar()
 Row(Modifier.fillMaxWidth().background(C.base).navigationBarsPadding().padding(vertical = 6.dp), Arrangement.SpaceEvenly) {
     TabBtn(Tab.HOME, Icons.AutoMirrored.Rounded.Chat, "Discussions", Lapid.unread.values.sum())
            TabBtn(Tab.FRIENDS, Icons.Rounded.Group, "Amis", Lapid.incoming.size)
     TabBtn(Tab.SHOP, Icons.Rounded.Storefront, "Boutique", if (Lapid.daily?.optBoolean("available") == true) 1 else 0)
            TabBtn(Tab.ME, Icons.Rounded.Person, "Toi", 0)
 }
    }
}

@Composable
private fun RowScope.TabBtn(t: Tab, icon: ImageVector, label: String, n: Int) {
    val on = Nav.tab == t
    Column(Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).clickable { Nav.tab = t }.padding(vertical = 5.dp), horizontalAlignment = Alignment.CenterHorizontally) {
 Box {
     Box(Modifier.clip(CircleShape).then(if (on) Modifier.background(C.brand) else Modifier).padding(horizontal = 18.dp, vertical = 4.dp)) {
         Icon(icon, label, Modifier.size(24.dp), tint = if (on) Color.White else C.mut)
     }
            Count(n, Modifier.align(Alignment.TopEnd))
        }
        Text(label, Modifier.padding(top = 2.dp), fontSize = 12.sp, lineHeight = 16.sp, fontWeight = if (on) FontWeight.Bold else FontWeight.Medium, color = if (on) C.text else C.mut)
    }
}

@Composable
private fun CallBar() {
    val v = Rtc.voice
    Row(Modifier.fillMaxWidth().background(Color(0xFF14291B)).clickable { Nav.call = true }.padding(start = 16.dp, end = 6.dp, top = 4.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
 Icon(if (v != null) Icons.AutoMirrored.Rounded.VolumeUp else Icons.Rounded.Call, null, Modifier.size(20.dp), tint = C.ok)
        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
     Text(if (v != null) "Voix connectée" else if (Rtc.phase == Rtc.Phase.ON) "Appel en cours" else "Connexion…", color = Color(0xFF6FD58D), fontWeight = FontWeight.Bold, fontSize = 14.sp)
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
     contentPadding = WindowInsets.statusBars.asPaddingValues().let { PaddingValues(top = it.calculateTopPadding() + 10.dp, bottom = 12.dp) },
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
    LazyColumn(Modifier.fillMaxSize(), contentPadding = WindowInsets.statusBars.asPaddingValues().let { PaddingValues(10.dp, it.calculateTopPadding() + 14.dp, 10.dp, 16.dp) }) {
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
            Sub(if (Lapid.isTyping(d.other)) "Écrit…" else p.status?.takeIf { it.isNotBlank() } ?: statusLabel(presenceOf(d.other)), max = 1)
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
    LazyColumn(Modifier.fillMaxSize(), contentPadding = WindowInsets.statusBars.asPaddingValues().let { PaddingValues(8.dp, it.calculateTopPadding() + 8.dp, 8.dp, 16.dp) }) {
        item {
     Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable { menu = true }.padding(8.dp, 10.dp), verticalAlignment = Alignment.CenterVertically) {
  H(s.name, 24, Modifier.weight(1f), max = 2)
         Icon(Icons.Rounded.KeyboardArrowDown, "Options du serveur", tint = C.mut)
     }
 }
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
         Sub(members?.let { "${it.size} membre${if (it.size > 1) "s" else ""}" } ?: "Chargement…")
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
        members?.sortedBy { presenceOf(it) == null }?.forEach { u ->
     Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).clickable { close(); Nav.profile = u }.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
  Avatar(u, 38.dp, true)
         Text(Lapid.prof(u).shown, Modifier.padding(start = 12.dp), fontWeight = FontWeight.SemiBold, color = if (presenceOf(u) == null) C.mut else C.text)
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
    LazyColumn(Modifier.fillMaxSize().background(C.panel), contentPadding = WindowInsets.statusBars.asPaddingValues().let { PaddingValues(16.dp, it.calculateTopPadding() + 14.dp, 16.dp, 16.dp) }) {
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

@Composable
fun Spinner() = Box(Modifier.fillMaxWidth().padding(30.dp), Alignment.Center) { CircularProgressIndicator(Modifier.size(28.dp), C.flame, 3.dp) }
