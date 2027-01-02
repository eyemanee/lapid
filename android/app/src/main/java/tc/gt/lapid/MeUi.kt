package tc.gt.lapid

import android.Manifest
import android.content.Intent
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Chat
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Block
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.Diamond
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.PersonAdd
import androidx.compose.material.icons.rounded.PersonRemove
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import org.json.JSONObject

private fun JSONObject?.ids(k: String): List<String> = this?.optJSONArray(k)?.let { a -> (0 until a.length()).map { a.optString(it) } } ?: emptyList()

private fun style(item: JSONObject?): Brush? {
    val s = item?.optJSONObject("style") ?: return null
    val l = listOf("c1", "c2", "c3").mapNotNull { hex(s.str(it)) }
    return when (l.size) { 0 -> null; 1 -> SolidColor(l[0]); else -> Brush.linearGradient(l) }
}

@Composable
fun ProfileCard(uid: String, modifier: Modifier = Modifier) {
    val p = Lapid.prof(uid)
    var banner by remember(uid) { mutableStateOf<Brush?>(null) }
    var full by remember { mutableStateOf(false) }
    LaunchedEffect(uid, Lapid.wallet) {
 try {
            val id = Api.select("lapid_wallets", "select=equipped&user_id=eq.$uid").firstOrNull()?.optJSONObject("equipped")?.str("banner")
     banner = id?.let { style(Api.select("lapid_shop_items", "select=style&id=eq.${enc(it)}").firstOrNull()) }
 } catch (e: Exception) {
     banner = null
        }
    }
    Column(modifier.fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(C.raised)) {
        Box(Modifier.fillMaxWidth().height(170.dp)) {
     Box(Modifier.fillMaxWidth().height(122.dp).background(banner ?: hex(p.accent)?.let { SolidColor(it) } ?: C.brand)) {
  if (!p.banner.isNullOrEmpty()) AsyncImage(p.banner, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
     }
     Box(Modifier.align(Alignment.BottomStart).padding(start = 18.dp).clip(CircleShape).background(C.raised).padding(6.dp)) { Avatar(uid, 88.dp, true, C.raised) }
     if (!p.status.isNullOrBlank()) Text(
         androidx.compose.ui.text.AnnotatedString(p.status), Modifier.align(Alignment.BottomStart).padding(start = 130.dp, end = 14.dp).clip(RoundedCornerShape(16.dp)).background(C.high).padding(14.dp, 8.dp), fontSize = 14.sp, maxLines = 2,
            )
        }
 Column(Modifier.padding(18.dp)) {
     H(p.shown, 28, max = 3)
     Sub(p.name + "#" + p.tag + (p.pronouns?.takeIf { it.isNotBlank() }?.let { " · $it" } ?: ""))
     if (!p.bio.isNullOrBlank()) {
         Spacer(Modifier.height(12.dp))
  val long = p.bio.length > 180
  Md(if (long && !full) p.bio.take(180) + "…" else p.bio, 15)
  if (long) Text(if (full) "Réduire" else "Afficher la bio complète", Modifier.clip(CircleShape).clickable { full = !full }.padding(vertical = 8.dp), color = C.flame, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
     }
        }
    }
}

@Composable
fun ProfileSheet(uid: String, close: () -> Unit) {
    val f = Lapid.friends.firstOrNull { it.other == uid }
    val blocked = uid in Lapid.blocks
    Sheet(close) {
        ProfileCard(uid)
        if (uid == Api.uid) return@Sheet
        NoteBox(uid)
        Spacer(Modifier.height(14.dp))
 if (!blocked) Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
     Btn("Message", Modifier.weight(1f), icon = Icons.AutoMirrored.Rounded.Chat) { Nav.dm(uid) }
     Btn("Appeler", Modifier.weight(1f), "soft", Icons.Rounded.Call) {
  MainActivity.need(Manifest.permission.RECORD_AUDIO) { if (it) Lapid.act { Rtc.call(Lapid.dmWith(uid)); close(); Nav.call = true } }
            }
        }
 Spacer(Modifier.height(8.dp))
        if (!blocked) when {
     f == null -> MenuRow(Icons.Rounded.PersonAdd, "Ajouter en ami") { Lapid.act({ Lapid.say("Demande envoyée") }) { val p = Lapid.prof(uid); Lapid.addFriend(p.name + "#" + p.tag) } }
     f.status == "pending" && f.addressee == Api.uid -> MenuRow(Icons.Rounded.PersonAdd, "Accepter la demande d'ami") { Lapid.act { Lapid.acceptFriend(f) } }
     else -> MenuRow(Icons.Rounded.PersonRemove, if (f.status == "pending") "Annuler la demande" else "Retirer de mes amis") { Lapid.act { Lapid.removeFriend(f) } }
 }
        MenuRow(Icons.Rounded.Block, if (blocked) "Débloquer" else "Bloquer", !blocked) { Lapid.act { if (blocked) Lapid.unblock(uid) else Lapid.block(uid) } }
        ReportRow(uid, close = close)
    }
}

@Composable
fun MeScreen() {
    val ctx = LocalContext.current
    var edit by remember { mutableStateOf(false) }
    var out by remember { mutableStateOf(false) }
    Column(
 Modifier.fillMaxSize().background(C.panel).verticalScroll(rememberScrollState()).statusBarsPadding().padding(16.dp),
 Arrangement.spacedBy(10.dp),
    ) {
        ProfileCard(Api.uid)
 Btn("Modifier mon profil", Modifier.fillMaxWidth(), icon = Icons.Rounded.Edit) { edit = true }
 Text("Statut", Modifier.padding(top = 10.dp), color = C.mut, fontSize = 13.sp, fontWeight = FontWeight.Bold)
        Column(Modifier.clip(RoundedCornerShape(18.dp)).background(C.raised)) {
     listOf("online", "idle", "dnd", "invisible").forEach { s ->
         Row(Modifier.fillMaxWidth().clickable { Lapid.choosePresence(s) }.padding(16.dp, 13.dp), verticalAlignment = Alignment.CenterVertically) {
      Box(Modifier.size(14.dp).clip(CircleShape).background(statusColor(s)))
      Text(statusLabel(s), Modifier.weight(1f).padding(start = 14.dp), fontWeight = FontWeight.Medium)
      if (Lapid.presence == s) Box(Modifier.size(10.dp).clip(CircleShape).background(C.brand))
         }
     }
        }
        Text("Réglages", Modifier.padding(top = 10.dp), color = C.mut, fontSize = 13.sp, fontWeight = FontWeight.Bold)
        Column(Modifier.clip(RoundedCornerShape(18.dp)).background(C.raised).padding(4.dp)) {
     AdminEntry()
            LangChoice()
            LookChoice()
            PlayRows()
            MenuRow(Icons.Rounded.Notifications, "Notifications et sonnerie") { ctx.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName)) }
     if (Build.VERSION.SDK_INT >= 34 && !ctx.getSystemService(android.app.NotificationManager::class.java).canUseFullScreenIntent()) {
  MenuRow(Icons.Rounded.Call, "Autoriser l'écran d'appel sur écran verrouillé") {
      ctx.startActivity(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, android.net.Uri.parse("package:" + ctx.packageName)))
  }
     }
     if (!E2E.ready) MenuRow(Icons.Rounded.Lock, "Déverrouiller mes messages") { Nav.unlock = true }
     MenuRow(Icons.AutoMirrored.Rounded.Logout, if (out) "Confirmer la déconnexion" else "Se déconnecter", true) { if (out) Lapid.logout() else out = true }
            AccountRows()
        }
        if (Lapid.blocks.isNotEmpty()) {
     Text("Comptes bloqués", Modifier.padding(top = 10.dp), color = C.mut, fontSize = 13.sp, fontWeight = FontWeight.Bold)
     LaunchedEffect(Lapid.blocks.size) { Lapid.act { Lapid.loadProfiles(Lapid.blocks.toList()) } }
     Lapid.blocks.toList().forEach { u ->
  Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
      Avatar(u, 38.dp)
      Text(androidx.compose.ui.text.AnnotatedString(Lapid.prof(u).shown), Modifier.weight(1f).padding(horizontal = 12.dp), fontWeight = FontWeight.SemiBold)
      Btn("Débloquer", kind = "soft") { Lapid.act { Lapid.unblock(u) } }
         }
     }
        }
 Sub("Lapid pour Android ${BuildConfig.VERSION_NAME} · ${Api.session?.email ?: ""}", Modifier.padding(top = 12.dp, bottom = barSpace()))
    }
    if (edit) EditProfile { edit = false }
}

@Composable
private fun EditProfile(close: () -> Unit) {
    val p = Lapid.prof(Api.uid)
    var name by remember { mutableStateOf(p.display ?: "") }
    var pro by remember { mutableStateOf(p.pronouns ?: "") }
    var st by remember { mutableStateOf(p.status ?: "") }
    var bio by remember { mutableStateOf(p.bio ?: "") }
    var busy by remember { mutableStateOf(false) }
    var target by remember { mutableStateOf("avatar_url") }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { u ->
        if (u != null) {
     busy = true
     Lapid.act({ Lapid.say("Image mise à jour") }) { try { Lapid.saveProfile(target to Lapid.uploadImage(Lapid.readUri(u, 32 * 1024 * 1024))) } finally { busy = false } }
        }
    }
    fun image(k: String) { target = k; pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
    Sheet(close) {
        H("Modifier mon profil")
        Spacer(Modifier.height(14.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
     Btn("Avatar", Modifier.weight(1f), "soft", enabled = !busy) { image("avatar_url") }
     Btn("Bannière", Modifier.weight(1f), "soft", enabled = !busy) { image("banner_url") }
        }
        Spacer(Modifier.height(14.dp))
 Field(name, { name = it.take(32) }, p.name, label = "Nom affiché")
 Spacer(Modifier.height(12.dp))
        Field(pro, { pro = it.take(40) }, "il, elle, iel…", label = "Pronoms")
        Spacer(Modifier.height(12.dp))
        Field(st, { st = it.take(100) }, "En train de jouer", label = "Statut personnalisé")
        Spacer(Modifier.height(12.dp))
        Field(bio, { bio = it.take(500) }, "Parle un peu de toi", label = "Bio", lines = 6)
 Spacer(Modifier.height(16.dp))
        Btn("Enregistrer", Modifier.fillMaxWidth(), enabled = !busy) {
     busy = true
     Lapid.act {
         try {
      fun v(s: String) = s.trim().ifEmpty { null }
      Lapid.saveProfile("display_name" to v(name), "pronouns" to v(pro), "status" to v(st), "bio" to v(bio))
      close()
         } finally {
      busy = false
         }
     }
 }
    }
}

private val KINDS = listOf("banner" to "Bannières", "theme" to "Thèmes de profil", "color" to "Couleurs de pseudo", "deco" to "Décorations d'avatar", "effect" to "Effets")

@Composable
fun ShopScreen() {
    var quests by remember { mutableStateOf(true) }
    val w = Lapid.wallet
    LaunchedEffect(Unit) { Lapid.act { Lapid.loadWallet(); Lapid.loadShop() } }
    Column(Modifier.fillMaxSize().background(C.panel).verticalScroll(rememberScrollState()).statusBarsPadding().padding(16.dp), Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
     H(if (quests) "Quêtes" else "Boutique", 32, Modifier.weight(1f))
     Icon(Icons.Rounded.Diamond, "Orbes", Modifier.size(22.dp), tint = C.flame)
            H("${w?.optInt("orbs") ?: 0}", 24, Modifier.padding(start = 8.dp))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
     Btn("Quêtes", Modifier.weight(1f), if (quests) "main" else "soft") { quests = true }
     Btn("Boutique", Modifier.weight(1f), if (quests) "soft" else "main") { quests = false }
        }
        if (w == null || (!quests && Lapid.shop.isEmpty())) CardsSkeleton(quests) else if (quests) Quests(w) else Items(w)
        Spacer(Modifier.height(barSpace()))
    }
}

@Composable
private fun Quests(w: JSONObject) {
    val d = Lapid.daily
    val done = w.ids("claimed")
    val prog = w.optJSONObject("progress") ?: JSONObject()
    if (d != null) Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(C.soft).padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
     Text("Récompense du jour", fontWeight = FontWeight.Bold, fontSize = 17.sp)
            Sub("Série de ${d.optInt("streak")} jour${if (d.optInt("streak") > 1) "s" else ""}")
        }
        if (d.optBoolean("available")) Btn("+${d.optInt("reward")} orbes") { Lapid.act { Lapid.claimDaily() } } else Sub("Déjà récupérée")
    }
    MissionCards()
    (w.optJSONArray("quests")?.objs() ?: emptyList()).forEach { q ->
        val id = q.optString("id")
 val goal = maxOf(1, q.optInt("target", 1))
        val n = minOf(goal, prog.optInt(id))
        Column(Modifier.fillMaxWidth().rise().clip(RoundedCornerShape(20.dp)).background(C.raised).padding(16.dp), Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
  Column(Modifier.weight(1f).padding(end = 10.dp)) {
      Text(q.str("name") ?: q.str("title") ?: id, fontWeight = FontWeight.Bold, fontSize = 17.sp)
      Sub(q.str("description") ?: q.str("desc") ?: "")
  }
  if (id in done) Text("Terminée", color = C.ok, fontWeight = FontWeight.Bold, fontSize = 14.sp)
  else if (n >= goal) Btn("+${q.optInt("reward")}") { Lapid.act { Lapid.claimQuest(id) } }
  else Text("+${q.optInt("reward")}", color = C.flame, fontWeight = FontWeight.Bold)
     }
     Box(Modifier.fillMaxWidth().height(7.dp).clip(CircleShape).background(C.high)) { Box(Modifier.fillMaxHeight().fillMaxWidth(n / goal.toFloat()).background(C.brand)) }
     Sub("$n sur $goal")
        }
    }
}

@Composable
private fun Items(w: JSONObject) {
    val own = w.ids("owned")
    val eq = w.optJSONObject("equipped") ?: JSONObject()
    val orbs = w.optInt("orbs")
    KINDS.forEach { (k, title) ->
        val l = Lapid.shop.filter { it.optString("kind") == k }
        if (l.isEmpty()) return@forEach
        H(title, 20, Modifier.padding(top = 8.dp))
        l.chunked(2).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
         row.forEach { i ->
      val id = i.optString("id")
      val price = i.optInt("price")
      val on = eq.str(k) == id
      val has = id in own || price == 0
      val b = style(i) ?: C.brand
      Column(Modifier.weight(1f).rise().clip(RoundedCornerShape(20.dp)).background(C.raised).border(2.dp, if (on) C.flame else Color.Transparent, RoundedCornerShape(20.dp)).padding(12.dp), Arrangement.spacedBy(10.dp)) {
          Box(Modifier.fillMaxWidth().height(76.dp).clip(RoundedCornerShape(12.dp)).background(if (k == "banner" || k == "theme") b else SolidColor(Color(0xFF26201D))), Alignment.Center) {
       when (k) {
           "color" -> Text(Lapid.prof(Api.uid).shown, style = androidx.compose.material3.LocalTextStyle.current.copy(brush = b, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp), maxLines = 1)
    "deco", "effect" -> Box(Modifier.clip(CircleShape).background(b).padding(4.dp)) { Avatar(Api.uid, 48.dp) }
           else -> {}
       }
   }
   Text(i.optString("name"), fontWeight = FontWeight.Bold, maxLines = 1)
   Btn(if (on) "Retirer" else if (has) "Équiper" else "$price orbes", Modifier.fillMaxWidth(), if (on || (!has && orbs < price)) "soft" else "main", enabled = has || orbs >= price) {
       Lapid.act { if (on) Lapid.equip(k, null) else if (has) Lapid.equip(k, id) else Lapid.buy(id) }
   }
      }
         }
  if (row.size == 1) Spacer(Modifier.weight(1f))
     }
        }
    }
}
