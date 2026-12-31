package tc.gt.lapid

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.Build
import androidx.compose.material.icons.rounded.WebAsset
import androidx.compose.material.icons.rounded.Campaign
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Dns
import androidx.compose.material.icons.rounded.EmojiEvents
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.NewReleases
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Storefront
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

// Les droits sont vérifiés par la base de données : ces écrans ne donnent aucun pouvoir à un compte ordinaire.

private val SECTIONS = listOf(
    Triple("overview", "Vue d'ensemble", Icons.Rounded.BarChart),
    Triple("users", "Utilisateurs", Icons.Rounded.Group),
    Triple("reports", "Signalements", Icons.Rounded.Flag),
    Triple("servers", "Serveurs", Icons.Rounded.Dns),
    Triple("quests", "Quêtes", Icons.Rounded.EmojiEvents),
    Triple("missions", "Missions", Icons.Rounded.PlayArrow),
    Triple("shop", "Boutique", Icons.Rounded.Storefront),
    Triple("changelogs", "Nouveautés", Icons.Rounded.NewReleases),
    Triple("sounds", "Soundboard", Icons.Rounded.MusicNote),
    Triple("ann", "Annonces", Icons.Rounded.Campaign),
    Triple("maint", "Maintenance", Icons.Rounded.Build),
    Triple("popups", "Popups", Icons.Rounded.WebAsset),
)

@Composable
fun AdminPage() {
    var sec by remember { mutableStateOf<String?>(null) }
    val s = SECTIONS.firstOrNull { it.first == sec }
    if (s == null) {
        Page("Administration", { Nav.page = null }) {
            Sub("Le contenu des messages est chiffré : même les administrateurs ne peuvent pas le lire.")
            Column(Modifier.clip(RoundedCornerShape(18.dp)).background(C.raised).padding(4.dp)) {
                SECTIONS.forEach { (k, l, i) -> MenuRow(i, l) { sec = k } }
            }
        }
        return
    }
    BackHandler { sec = null }
    val back = { sec = null }
    when (s.first) {
        "overview" -> Overview(back)
        "users" -> Users(back)
        "reports" -> ReportList(back)
        "servers" -> Servers(back)
        "quests" -> QuestList(back)
        "missions" -> MissionAdmin(back)
        "maint" -> MaintenanceAdmin(back)
        "popups" -> PopupAdmin(back)
        "shop" -> ShopList(back)
        "changelogs" -> Changelogs(back)
        "sounds" -> SoundList(back)
        else -> Announcements(back)
    }
}

@Composable
private fun Card(onClick: (() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(C.raised).then(if (onClick != null) Modifier.clickable { onClick() } else Modifier).padding(14.dp),
        Arrangement.spacedBy(4.dp), content = content,
    )
}

@Composable
private fun Title(t: String) = Text(t, fontWeight = FontWeight.Bold, fontSize = 16.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)

private fun date(s: String?): String = if (s == null) tr("jamais") else day(parseTime(s))

/** Liste chargée depuis la base, avec une fonction pour la recharger. */
@Composable
private fun rows(load: suspend () -> List<JSONObject>): Pair<List<JSONObject>?, () -> Unit> {
    var tick by remember { mutableIntStateOf(0) }
    var list by remember { mutableStateOf<List<JSONObject>?>(null) }
    LaunchedEffect(tick) { Lapid.act { list = load() } }
    return list to { tick++ }
}

private class Todo(val title: String, val text: String, val label: String, val run: suspend () -> Unit)

// ---------- vue d'ensemble ----------

@Composable
private fun Overview(back: () -> Unit) {
    var purge by remember { mutableStateOf(false) }
    val (l, reload) = rows { listOfNotNull(Api.rpc("lapid_admin_stats") as? JSONObject) }
    Page("Vue d'ensemble", back) {
        val s = l?.firstOrNull()
        if (s == null) {
            Spinner()
            return@Page
        }
        listOf(
            "users" to "Utilisateurs", "messages" to "Messages", "messages_24h" to "Messages (24 h)", "encrypted" to "Messages chiffrés", "e2e_users" to "Comptes avec clés",
            "servers" to "Serveurs", "dms" to "Conversations privées", "friendships" to "Amitiés", "bans" to "Bannis", "plaintext" to "Messages en clair",
        ).chunked(2).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                row.forEach { (k, label) ->
                    Column(Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).background(C.raised).padding(16.dp)) {
                        H("${s.optLong(k)}", 28)
                        Sub(label)
                    }
                }
            }
        }
        if (s.optLong("plaintext") > 0) Btn("Supprimer les messages en clair", Modifier.fillMaxWidth(), "bad") { purge = true }
    }
    if (purge) Confirm("Supprimer les messages en clair", "Ces anciens messages non chiffrés seront supprimés définitivement.", "Supprimer", { purge = false }) {
        Api.rpc("lapid_admin_purge_plaintext")
        reload()
    }
}

// ---------- utilisateurs ----------

@Composable
private fun Users(back: () -> Unit) {
    var q by remember { mutableStateOf("") }
    var cur by remember { mutableStateOf<JSONObject?>(null) }
    val (l, reload) = rows { (Api.rpc("lapid_admin_users") as? JSONArray)?.objs() ?: emptyList() }
    Page("Utilisateurs", back) {
        Field(q, { q = it }, "Rechercher un nom ou un e-mail")
        if (l == null) Spinner()
        l?.filter { (it.str("username") ?: "").contains(q.trim(), true) || (it.str("email") ?: "").contains(q.trim(), true) }?.forEach { u ->
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(C.raised).clickable { cur = u }.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                Pic(u.str("avatar_url"), u.str("username") ?: "?", 42.dp)
                Column(Modifier.weight(1f).padding(start = 12.dp)) {
                    Title(u.str("username") ?: tr("Sans profil"))
                    Sub(u.str("email") ?: "", max = 1)
                    Sub("${u.optLong("msgs")} messages · ${u.optLong("orbs")} orbes")
                }
                if (u.optBoolean("banned")) Text("Banni", color = C.bad, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                else if (u.optBoolean("is_admin")) Text("Admin", color = C.flame, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
    cur?.let { UserSheet(it, { cur = null }) { reload(); cur = null } }
}

@Composable
private fun UserSheet(u: JSONObject, close: () -> Unit, done: () -> Unit) {
    val id = u.getString("id")
    val name = u.str("username") ?: tr("ce compte")
    var reason by remember { mutableStateOf("") }
    var orbs by remember { mutableStateOf("100") }
    var todo by remember { mutableStateOf<Todo?>(null) }
    Sheet(close) {
        H(name, max = 2)
        Sub("Inscrit : ${date(u.str("created_at"))} · Dernière connexion : ${date(u.str("last_sign_in_at"))}")
        if (u.optBoolean("banned")) Sub("Raison du bannissement : " + (u.str("ban_reason") ?: tr("non précisée")))
        Spacer(Modifier.height(16.dp))
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.Bottom) {
                Field(orbs, { orbs = it.filter { c -> c.isDigit() || c == '-' }.take(8) }, "100", Modifier.weight(1f), "Orbes (négatif pour retirer)")
                Btn("Donner", enabled = (orbs.toIntOrNull() ?: 0) != 0) {
                    Lapid.act({ Lapid.say("Orbes mis à jour"); done() }) { Api.rpc("lapid_admin_grant_orbs", "p_user" to id, "p_amount" to orbs.toInt()) }
                }
            }
            if (u.optBoolean("banned")) Btn("Débannir", Modifier.fillMaxWidth(), "ok") { Lapid.act({ Lapid.say("$name est débanni"); done() }) { Api.rpc("lapid_admin_unban", "p_user" to id) } }
            else if (!u.optBoolean("is_admin")) {
                Field(reason, { reason = it.take(200) }, "Spam répété", label = "Raison du bannissement")
                Btn("Bannir", Modifier.fillMaxWidth(), "bad", enabled = reason.isNotBlank()) {
                    todo = Todo("Bannir $name", "Ce compte ne pourra plus utiliser Lapid.", "Bannir") { Api.rpc("lapid_admin_ban", "p_user" to id, "p_reason" to reason.trim()) }
                }
            }
            Btn("Réinitialiser l'avatar et le statut", Modifier.fillMaxWidth(), "soft") {
                todo = Todo("Réinitialiser le profil", "L'avatar et le statut de $name seront effacés.", "Réinitialiser") { Api.rpc("lapid_admin_reset_profile", "p_user" to id) }
            }
            Btn("Supprimer tous ses messages", Modifier.fillMaxWidth(), "bad") {
                todo = Todo("Supprimer les messages", "Tous les messages de $name seront supprimés définitivement.", "Supprimer") { Api.rpc("lapid_admin_delete_user_messages", "p_user" to id) }
            }
        }
    }
    todo?.let { t -> Confirm(t.title, t.text, t.label, { todo = null }) { t.run(); Lapid.say("C'est fait"); done() } }
}

// ---------- serveurs ----------

@Composable
private fun Servers(back: () -> Unit) {
    var del by remember { mutableStateOf<JSONObject?>(null) }
    val (l, reload) = rows { (Api.rpc("lapid_admin_servers") as? JSONArray)?.objs() ?: emptyList() }
    Page("Serveurs", back) {
        if (l == null) Spinner()
        l?.forEach { s ->
            Card {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Title(s.optString("name"))
                        Sub("Propriétaire : " + (s.str("owner_name") ?: tr("inconnu")))
                        Sub("${s.optLong("members")} membres · ${s.optLong("channels")} salons · ${s.optLong("msgs")} messages")
                    }
                    IconBtn(Icons.Rounded.Delete, "Supprimer le serveur", tint = C.bad) { del = s }
                }
            }
        }
    }
    del?.let { s ->
        Confirm("Supprimer « ${s.optString("name")} »", "Le serveur et tous ses messages seront supprimés définitivement.", "Supprimer le serveur", { del = null }) {
            Api.rpc("lapid_admin_delete_server", "p_server" to s.getString("id"))
            reload()
        }
    }
}

// ---------- quêtes ----------

private val METRICS = listOf(
    "messages" to "Messages envoyés", "friends" to "Nombre d'amis", "servers" to "Serveurs rejoints", "servers_owned" to "Serveurs créés",
    "avatar" to "Photo de profil", "custom_status" to "Statut personnalisé", "dms" to "Conversations privées", "account_days" to "Ancienneté (jours)",
)
private val ID = Regex("[a-z0-9_-]{2,40}")

@Composable
private fun QuestList(back: () -> Unit) {
    var edit by remember { mutableStateOf<JSONObject?>(null) }
    val (l, reload) = rows { Api.select("lapid_quest_list", "select=*&order=sort,created_at") }
    Page("Quêtes", back, { IconBtn(Icons.Rounded.Add, "Nouvelle quête", tint = C.flame) { edit = JSONObject() } }) {
        if (l == null) Spinner()
        l?.forEach { q ->
            Card({ edit = q }) {
                Title(q.optString("name"))
                Sub(q.optString("description"))
                Sub(tr(METRICS.firstOrNull { it.first == q.optString("metric") }?.second ?: "?") + (if (Lang.en) ": " else " : ") + "${q.optInt("target")} · " + tr("${q.optInt("reward")} orbes") + if (q.optBoolean("active")) "" else " · " + tr("désactivée"))
            }
        }
    }
    edit?.let { QuestForm(it, (l?.size ?: 0) * 10 + 10, { edit = null }) { edit = null; reload() } }
}

@Composable
private fun QuestForm(q: JSONObject, sort: Int, close: () -> Unit, done: () -> Unit) {
    val fresh = !q.has("id")
    var id by remember { mutableStateOf(q.optString("id")) }
    var name by remember { mutableStateOf(q.optString("name")) }
    var desc by remember { mutableStateOf(q.optString("description")) }
    var metric by remember { mutableStateOf(q.optString("metric", "messages")) }
    var target by remember { mutableStateOf("${q.optInt("target", 1)}") }
    var reward by remember { mutableStateOf("${q.optInt("reward", 100)}") }
    var active by remember { mutableStateOf(q.optBoolean("active", true)) }
    var end by remember { mutableStateOf(q.str("ends_at")?.takeIf { it.isNotEmpty() }?.let { parseTime(it).atZone(ZoneId.systemDefault()).toLocalDate().toString() } ?: "") }
    var del by remember { mutableStateOf(false) }
    Sheet(close) {
        H(if (fresh) "Nouvelle quête" else "Modifier la quête")
        Spacer(Modifier.height(14.dp))
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (fresh) Field(id, { id = it.lowercase().take(40) }, "bavard_2", label = "Identifiant (définitif)")
            Field(name, { name = it.take(60) }, "Premier mot", label = "Nom")
            Field(desc, { desc = it.take(200) }, "Envoie ton premier message", label = "Description")
            Text("Objectif mesuré", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = C.mut)
            Chips(METRICS, metric) { metric = it }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Field(target, { target = it.filter(Char::isDigit).take(7) }, "10", Modifier.weight(1f), "Objectif", type = KeyboardType.Number)
                Field(reward, { reward = it.filter(Char::isDigit).take(7) }, "100", Modifier.weight(1f), "Orbes", type = KeyboardType.Number)
            }
            Field(end, { end = it.trim().take(10) }, "2027-01-31", label = "Date de fin (facultatif)")
            Toggle("Active", "Visible dans l'onglet Quêtes de tout le monde.", active) { active = it }
            Btn("Enregistrer", Modifier.fillMaxWidth(), enabled = name.isNotBlank() && (target.toIntOrNull() ?: 0) > 0 && reward.isNotEmpty()) {
                if (fresh && !ID.matches(id)) return@Btn Lapid.say("Identifiant : 2 à 40 lettres minuscules, chiffres, _ ou -")
                val until = if (end.isEmpty()) null else try {
                    LocalDate.parse(end).plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().minusSeconds(1).toString()
                } catch (e: Exception) {
                    return@Btn Lapid.say("Date invalide, par exemple 2027-01-31")
                }
                val row = obj("name" to name.trim(), "description" to desc.trim(), "metric" to metric, "target" to target.toInt(), "reward" to reward.toInt(), "active" to active, "ends_at" to until)
                Lapid.act({ Lapid.say("Quête enregistrée"); done() }) {
                    if (fresh) Api.add("lapid_quest_list", row.put("id", id).put("sort", sort)) else Api.update("lapid_quest_list", "id=eq.$id", row)
                }
            }
            if (!fresh) Btn("Supprimer la quête", Modifier.fillMaxWidth(), "bad") { del = true }
        }
    }
    if (del) Confirm("Supprimer la quête", "Les orbes déjà gagnées restent acquises.", "Supprimer", { del = false }) { Api.delete("lapid_quest_list", "id=eq.$id"); done() }
}

// ---------- boutique ----------

private val TYPES = listOf("color" to "Couleur de pseudo", "deco" to "Décoration d'avatar", "banner" to "Bannière", "theme" to "Thème de profil", "effect" to "Effet")

private fun brush(vararg l: String?): Brush {
    val c = l.mapNotNull { hex(it) }
    return when (c.size) {
        0 -> SolidColor(C.high)
        1 -> SolidColor(c[0])
        else -> Brush.horizontalGradient(c)
    }
}

@Composable
private fun ShopList(back: () -> Unit) {
    var edit by remember { mutableStateOf<JSONObject?>(null) }
    val (l, reload) = rows { Api.select("lapid_shop_items", "select=*&order=kind,sort") }
    Page("Boutique", back, { IconBtn(Icons.Rounded.Add, "Nouvel article", tint = C.flame) { edit = JSONObject() } }) {
        if (l == null) Spinner()
        TYPES.forEach { (k, title) ->
            val items = l?.filter { it.optString("kind") == k } ?: emptyList()
            if (items.isEmpty()) return@forEach
            Text(title, Modifier.padding(top = 8.dp), color = C.mut, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            items.forEach { i ->
                val s = i.optJSONObject("style") ?: JSONObject()
                Card({ edit = i }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(44.dp).clip(RoundedCornerShape(12.dp)).background(brush(s.str("c1"), s.str("c2"), s.str("c3"))))
                        Column(Modifier.padding(start = 12.dp)) {
                            Title(i.optString("name"))
                            Sub("${i.optInt("price")} orbes · " + if (i.optBoolean("active")) "en vente" else "masqué")
                        }
                    }
                }
            }
        }
    }
    edit?.let { ShopForm(it, { edit = null }) { edit = null; reload(); Lapid.act { Lapid.loadShop() } } }
}

@Composable
private fun ShopForm(i: JSONObject, close: () -> Unit, done: () -> Unit) {
    val fresh = !i.has("id")
    val st = i.optJSONObject("style") ?: JSONObject()
    var id by remember { mutableStateOf(i.optString("id")) }
    var kind by remember { mutableStateOf(i.optString("kind", "color")) }
    var name by remember { mutableStateOf(i.optString("name")) }
    var price by remember { mutableStateOf("${i.optInt("price", 500)}") }
    var sort by remember { mutableStateOf("${i.optInt("sort")}") }
    var c1 by remember { mutableStateOf(st.str("c1")?.ifEmpty { null } ?: "#ff7900") }
    var c2 by remember { mutableStateOf(st.str("c2") ?: "") }
    var c3 by remember { mutableStateOf(st.str("c3") ?: "") }
    var fx by remember { mutableStateOf(st.str("fx")?.ifEmpty { null } ?: "none") }
    var active by remember { mutableStateOf(i.optBoolean("active", true)) }
    var del by remember { mutableStateOf(false) }
    Sheet(close) {
        H(if (fresh) "Nouvel article" else "Modifier l'article")
        Spacer(Modifier.height(14.dp))
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.fillMaxWidth().height(70.dp).clip(RoundedCornerShape(16.dp)).background(brush(c1, c2, c3)))
            if (fresh) {
                Field(id, { id = it.lowercase().take(40) }, "coucher_soleil", label = "Identifiant (définitif)")
                Chips(TYPES, kind) { kind = it }
            }
            Field(name, { name = it.take(40) }, "Coucher de soleil", label = "Nom")
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Field(price, { price = it.filter(Char::isDigit).take(7) }, "500", Modifier.weight(1f), "Prix (orbes)", type = KeyboardType.Number)
                Field(sort, { sort = it.filter(Char::isDigit).take(5) }, "0", Modifier.weight(1f), "Ordre", type = KeyboardType.Number)
            }
            ColorField("Couleur 1", c1) { c1 = it }
            ColorField("Couleur 2 (facultatif, crée un dégradé)", c2) { c2 = it }
            if (c2.isNotEmpty()) ColorField("Couleur 3 (facultatif)", c3) { c3 = it }
            Text("Effet", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = C.mut)
            Chips(listOf("none" to "Aucun", "glow" to "Lueur", "pulse" to "Pulsation"), fx) { fx = it }
            Toggle("En vente", "Masqué, l'article reste à ceux qui l'ont acheté.", active) { active = it }
            Btn("Enregistrer", Modifier.fillMaxWidth(), enabled = name.isNotBlank() && price.isNotEmpty()) {
                if (fresh && !ID.matches(id)) return@Btn Lapid.say("Identifiant : 2 à 40 lettres minuscules, chiffres, _ ou -")
                if (hex(c1) == null || c2.isNotEmpty() && hex(c2) == null || c3.isNotEmpty() && hex(c3) == null) return@Btn Lapid.say("Couleur invalide, par exemple #ff7900")
                val s = obj("c1" to c1)
                if (c2.isNotEmpty()) s.put("c2", c2)
                if (c2.isNotEmpty() && c3.isNotEmpty()) s.put("c3", c3)
                if (fx != "none") s.put("fx", fx)
                val row = obj("name" to name.trim(), "price" to price.toInt(), "sort" to (sort.toIntOrNull() ?: 0), "active" to active, "style" to s)
                Lapid.act({ Lapid.say("Article enregistré"); done() }) {
                    if (fresh) Api.add("lapid_shop_items", row.put("id", id).put("kind", kind)) else Api.update("lapid_shop_items", "id=eq.$id", row)
                }
            }
            if (!fresh) Btn("Supprimer et rembourser", Modifier.fillMaxWidth(), "bad") { del = true }
        }
    }
    if (del) Confirm("Supprimer l'article", "Les acheteurs seront remboursés. Pour seulement arrêter la vente, décoche « En vente ».", "Supprimer", { del = false }) {
        Api.rpc("lapid_admin_shop_delete", "p_item" to id)
        done()
    }
}

// ---------- nouveautés ----------

@Composable
private fun Changelogs(back: () -> Unit) {
    var edit by remember { mutableStateOf<JSONObject?>(null) }
    val (l, reload) = rows { Api.select("lapid_changelogs", "select=*&order=created_at.desc") }
    Page("Nouveautés", back, { IconBtn(Icons.Rounded.Add, "Nouvelle version", tint = C.flame) { edit = JSONObject() } }) {
        Sub("Une version publiée s'affiche une fois à chaque utilisateur sur le site.")
        if (l == null) Spinner()
        l?.forEach { c ->
            Card({ edit = c }) {
                Title(c.optString("version") + " · " + c.optString("title"))
                Sub(if (c.optBoolean("published")) "Publiée : " + date(c.str("published_at")) else "Brouillon")
            }
        }
    }
    edit?.let { ChangelogForm(it, { edit = null }) { edit = null; reload() } }
}

@Composable
private fun ChangelogForm(c: JSONObject, close: () -> Unit, done: () -> Unit) {
    val id = c.str("id")?.ifEmpty { null }
    var version by remember { mutableStateOf(c.optString("version")) }
    var title by remember { mutableStateOf(c.optString("title")) }
    var body by remember { mutableStateOf(c.optString("body")) }
    var image by remember { mutableStateOf(c.str("image_url") ?: "") }
    var pub by remember { mutableStateOf(c.optBoolean("published")) }
    var del by remember { mutableStateOf(false) }
    Sheet(close) {
        H(if (id == null) "Nouvelle version" else "Modifier la version")
        Spacer(Modifier.height(14.dp))
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Field(version, { version = it.take(20) }, "V1", label = "Version")
            Field(title, { title = it.take(80) }, "L'app Android arrive", label = "Titre")
            Field(body, { body = it.take(8000) }, "- Une ligne par nouveauté", label = "Contenu (markdown)", lines = 10)
            ImageField("Image (facultatif)", image) { image = it }
            Toggle("Publier", "Tout le monde verra ces nouveautés.", pub) { pub = it }
            Btn("Enregistrer", Modifier.fillMaxWidth(), enabled = version.isNotBlank() && title.isNotBlank()) {
                if (image.isNotEmpty() && !image.startsWith("https://")) return@Btn Lapid.say("Le lien de l'image doit commencer par https://")
                val at = if (!pub) null else c.str("published_at")?.takeIf { it.isNotEmpty() && c.optBoolean("published") } ?: Instant.now().toString()
                val row = obj("version" to version.trim(), "title" to title.trim(), "body" to body, "image_url" to image.ifEmpty { null }, "published" to pub, "published_at" to at)
                Lapid.act({ Lapid.say(if (pub) "Version publiée" else "Brouillon enregistré"); done() }) {
                    if (id == null) Api.add("lapid_changelogs", row) else Api.update("lapid_changelogs", "id=eq.$id", row)
                }
            }
            if (id != null) Btn("Supprimer", Modifier.fillMaxWidth(), "bad") { del = true }
        }
    }
    if (del) Confirm("Supprimer cette version", "Elle disparaîtra de la liste des nouveautés.", "Supprimer", { del = false }) { Api.delete("lapid_changelogs", "id=eq.$id"); done() }
}

// ---------- soundboard ----------

@Composable
private fun SoundList(back: () -> Unit) {
    var add by remember { mutableStateOf(false) }
    var del by remember { mutableStateOf<Sounds.Sound?>(null) }
    LaunchedEffect(Unit) { Lapid.act { Sounds.load() } }
    Page("Soundboard", back, { IconBtn(Icons.Rounded.Add, "Nouveau son", tint = C.flame) { add = true } }) {
        Sub("Ces sons s'ajoutent aux 6 sons intégrés, pour tout le monde.")
        val l = Sounds.custom.filter { it.server == null }
        if (l.isEmpty()) Empty(Icons.Rounded.MusicNote, "Aucun son personnalisé", "Touche + pour ajouter un fichier audio.")
        l.forEach { s ->
            Card {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(s.emoji, fontSize = 26.sp, lineHeight = 32.sp)
                    Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                        Title(s.name)
                        Sub("Volume ${(s.volume * 100).toInt()} %")
                    }
                    IconBtn(Icons.Rounded.PlayArrow, "Écouter", tint = C.text) { Lapid.act { Sounds.play(s) } }
                    IconBtn(Icons.Rounded.Delete, "Supprimer", tint = C.bad) { del = s }
                }
            }
        }
    }
    if (add) SoundForm(null, { add = false }) { Lapid.act { Sounds.load() } }
    del?.let { s ->
        Confirm("Supprimer « ${s.name} »", "Ce son sera retiré de la soundboard.", "Supprimer", { del = null }) {
            Api.delete("lapid_sounds", "id=eq.${s.id}")
            Sounds.load()
        }
    }
}

// ---------- annonces ----------

@Composable
private fun Announcements(back: () -> Unit) {
    var text by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var del by remember { mutableStateOf<JSONObject?>(null) }
    val (l, reload) = rows { Api.select("lapid_announcements", "select=*&order=created_at.desc&limit=50") }
    Page("Annonces", back) {
        Sub("Visibles par tous dans « Lapid OFFICIEL » sur le site. Elles ne sont pas chiffrées.")
        Field(text, { text = it.take(4000) }, "Écris ton annonce", lines = 8)
        Btn(if (busy) "Publication…" else "Publier", Modifier.fillMaxWidth(), enabled = text.isNotBlank() && !busy) {
            busy = true
            Lapid.act {
                try {
                    Api.add("lapid_announcements", obj("content" to text.trim()))
                    text = ""
                    Lapid.say("Annonce publiée")
                    reload()
                } finally {
                    busy = false
                }
            }
        }
        if (l == null) Spinner()
        l?.forEach { a ->
            Card {
                Row {
                    Column(Modifier.weight(1f)) {
                        Sub(date(a.str("created_at")))
                        Md(a.optString("content"), 15)
                    }
                    IconBtn(Icons.Rounded.Delete, "Supprimer l'annonce", tint = C.bad) { del = a }
                }
            }
        }
    }
    del?.let { a ->
        Confirm("Supprimer l'annonce", "Elle disparaîtra pour tout le monde.", "Supprimer", { del = null }) {
            Api.delete("lapid_announcements", "id=eq.${a.getString("id")}")
            reload()
        }
    }
}
