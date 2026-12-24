package tc.gt.lapid

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import org.json.JSONArray
import org.json.JSONObject

data class Role(
    val id: String, val name: String, val color: String?, val color2: String?, val style: String, val icon: String?,
    val pos: Int, val perms: Long, val hoist: Boolean, val mention: Boolean, val everyone: Boolean,
)

object Roles {
    const val ALL = 8589934591L
    val list = mutableStateMapOf<String, List<Role>>()
    val held = mutableStateMapOf<String, Map<String, Set<String>>>()
    val perms = mutableStateMapOf<String, Long>()

    suspend fun load(sid: String) {
        val r = Api.select("server_roles", "select=*&server_id=eq.$sid&order=position.desc").map {
            Role(
                it.getString("id"), it.optString("name"), it.str("color"), it.str("color2"), it.str("style") ?: "solid", it.str("icon"),
                it.optInt("position"), it.optLong("permissions"), it.optBoolean("hoist"), it.optBoolean("mentionable"), it.optBoolean("is_default"),
            )
        }
        val m = Api.select("server_member_roles", "select=user_id,role_id&server_id=eq.$sid")
            .groupBy({ it.getString("user_id") }, { it.getString("role_id") }).mapValues { it.value.toSet() }
        perms[sid] = (Api.rpc("lapid_server_perms", "p_server" to sid, "p_user" to Api.uid) as? Number)?.toLong() ?: 0L
        held[sid] = m
        list[sid] = r.filter { !it.everyone } + r.filter { it.everyone }
    }

    fun clear() {
        list.clear()
        held.clear()
        perms.clear()
    }

    fun color(sid: String?, uid: String): Color? {
        val mine = held[sid ?: return null]?.get(uid) ?: return null
        return list[sid]?.filter { it.id in mine && hex(it.color) != null }?.maxByOrNull { it.pos }?.let { hex(it.color) }
    }

    /** Rang le plus élevé de l'utilisateur : on ne peut modifier que les rôles situés en dessous. */
    fun locked(sid: String, r: Role): Boolean {
        if (perms[sid] == ALL || r.everyone) return false
        val mine = held[sid]?.get(Api.uid) ?: emptySet()
        return r.pos >= (list[sid]?.filter { it.id in mine }?.maxOfOrNull { it.pos } ?: 0)
    }
}

private class Perm(val bit: Long, val name: String, val text: String)

private val PERMS = listOf(
    "Serveur" to listOf(
        Perm(1, "Voir les salons", "Voir les salons textuels et vocaux."),
        Perm(2, "Gérer les salons", "Créer, modifier ou supprimer des salons et des catégories."),
        Perm(4, "Gérer les rôles", "Créer ou modifier les rôles situés sous son rôle le plus élevé."),
        Perm(8, "Gérer les émojis", "Ajouter, renommer ou supprimer les émojis du serveur."),
        Perm(16, "Voir les logs du serveur", "Consulter l'historique des modifications et de la modération."),
        Perm(32, "Voir les statistiques", "Accéder aux statistiques d'activité du serveur."),
        Perm(64, "Gérer le serveur", "Modifier le nom et l'icône du serveur."),
    ),
    "Membres" to listOf(
        Perm(128, "Créer une invitation", "Voir et partager le lien d'invitation."),
        Perm(256, "Changer de pseudo", "Modifier son propre pseudo sur le serveur."),
        Perm(512, "Gérer les pseudos", "Modifier le pseudo des autres membres."),
        Perm(1024, "Expulser des membres", "Retirer du serveur les membres placés plus bas."),
        Perm(2048, "Bannir des membres", "Bannir définitivement ou temporairement."),
        Perm(4096, "Modérer les membres", "Exclure temporairement : le membre ne peut plus écrire ni réagir."),
    ),
    "Salons textuels" to listOf(
        Perm(8192, "Envoyer des messages", "Publier dans les salons textuels."),
        Perm(16384, "Écrire dans les fils", "Poster dans les fils publics ou privés."),
        Perm(32768, "Intégrer des liens", "Afficher les aperçus enrichis des liens et vidéos."),
        Perm(65536, "Joindre des fichiers", "Envoyer des images et des fichiers."),
        Perm(131072, "Ajouter des réactions", "Réagir aux messages avec des émojis."),
        Perm(262144, "Émojis externes", "Utiliser les émojis d'autres serveurs."),
        Perm(524288, "Mentionner @everyone, @here et les rôles", "Notifier de larges groupes de membres."),
        Perm(1048576, "Gérer les messages", "Supprimer les messages des autres et épingler."),
        Perm(2097152, "Voir l'historique", "Lire les messages envoyés avant son arrivée."),
        Perm(4194304, "Messages lus à voix haute", "Envoyer des messages avec /tts."),
    ),
    "Salons vocaux" to listOf(
        Perm(8388608, "Se connecter", "Rejoindre un salon vocal."),
        Perm(16777216, "Parler", "Parler dans un salon vocal."),
        Perm(33554432, "Vidéo", "Activer la caméra ou le partage d'écran."),
        Perm(67108864, "Détection de voix", "Parler sans maintenir une touche."),
        Perm(134217728, "Voix prioritaire", "Baisser le volume des autres en parlant."),
        Perm(268435456, "Couper le micro des membres", "Empêcher d'autres membres de parler."),
        Perm(536870912, "Mettre en sourdine", "Empêcher d'autres membres d'entendre."),
        Perm(1073741824, "Déplacer les membres", "Déplacer quelqu'un d'un vocal à un autre."),
        Perm(2147483648L, "Demander la parole", "Lever la main quand on n'a pas le droit de parler."),
    ),
    "Avancé" to listOf(
        Perm(4294967296L, "Administrateur", "Donne toutes les permissions. À réserver aux personnes de confiance."),
    ),
)

@Composable
private fun RoleIcon(r: Role) {
    val url = r.icon?.takeIf { it.startsWith("https") }
    Box(Modifier.size(34.dp).clip(CircleShape).background(hex(r.color) ?: C.high), Alignment.Center) {
        if (url != null) AsyncImage(url, null, Modifier.fillMaxSize())
        else if (!r.icon.isNullOrBlank()) Text(r.icon, fontSize = 17.sp, maxLines = 1)
    }
}

@Composable
fun RolesPage(sid: String) {
    var open by remember(sid) { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    LaunchedEffect(sid) { Lapid.act { Roles.load(sid) } }
    val list = Roles.list[sid]
    val cur = list?.firstOrNull { it.id == open }
    if (cur != null) {
        RoleEditor(sid, cur) { open = null }
        return
    }
    fun move(i: Int, by: Int) {
        if (busy) return
        busy = true
        val ids = list!!.filter { !it.everyone }.map { it.id }.toMutableList()
        ids.add(i + by, ids.removeAt(i))
        Lapid.act { try { Api.rpc("lapid_role_reorder", "p_server" to sid, "p_ids" to JSONArray(ids)); Roles.load(sid) } finally { busy = false } }
    }
    Page("Rôles", { Nav.page = null }) {
        Sub("Un membre reçoit la couleur de son rôle le plus haut dans la liste. Utilise les flèches pour changer l'ordre.")
        Btn("Créer un rôle", Modifier.fillMaxWidth(), icon = Icons.Rounded.Add, enabled = !busy && list != null) {
            busy = true
            Lapid.act {
                try {
                    val r = Api.rpc("lapid_role_save", "p_server" to sid, "p_role" to null, "p_data" to obj("name" to "nouveau rôle")) as? JSONObject
                    Roles.load(sid)
                    open = r?.str("id")
                } finally {
                    busy = false
                }
            }
        }
        if (list == null) Spinner()
        val n = list?.count { !it.everyone } ?: 0
        list?.forEachIndexed { i, r ->
            val lock = Roles.locked(sid, r)
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(C.raised).clickable(!lock) { open = r.id }.padding(12.dp, 8.dp), verticalAlignment = Alignment.CenterVertically) {
                RoleIcon(r)
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                    Text(r.name, fontWeight = FontWeight.Bold, fontSize = 16.sp, color = hex(r.color) ?: C.text, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    val c = Roles.held[sid]?.values?.count { r.id in it } ?: 0
                    Sub(if (r.everyone) "Permissions de tous les membres" else "$c membre${if (c > 1) "s" else ""}")
                }
                if (lock) Icon(Icons.Rounded.Lock, "Rôle verrouillé", Modifier.padding(12.dp).size(18.dp), tint = C.mut)
                else if (!r.everyone) {
                    if (i > 0 && !Roles.locked(sid, list[i - 1])) IconBtn(Icons.Rounded.KeyboardArrowUp, "Monter") { move(i, -1) }
                    if (i < n - 1) IconBtn(Icons.Rounded.KeyboardArrowDown, "Descendre") { move(i, 1) }
                }
            }
        }
    }
}

@Composable
private fun RoleEditor(sid: String, r: Role, back: () -> Unit) {
    var tab by remember(r.id) { mutableStateOf(if (r.everyone) "perms" else "look") }
    var name by remember(r.id) { mutableStateOf(r.name) }
    var color by remember(r.id) { mutableStateOf(r.color ?: "") }
    var color2 by remember(r.id) { mutableStateOf(r.color2 ?: "") }
    var style by remember(r.id) { mutableStateOf(r.style) }
    var icon by remember(r.id) { mutableStateOf(r.icon ?: "") }
    var hoist by remember(r.id) { mutableStateOf(r.hoist) }
    var mention by remember(r.id) { mutableStateOf(r.mention) }
    var perms by remember(r.id) { mutableStateOf(r.perms) }
    var busy by remember { mutableStateOf(false) }
    var del by remember { mutableStateOf(false) }
    BackHandler { back() }
    fun save() {
        val c = color.trim()
        val c2 = color2.trim()
        if (c.isNotEmpty() && hex(c) == null || c2.isNotEmpty() && hex(c2) == null) return Lapid.say("Couleur invalide, par exemple #ff7900")
        busy = true
        Lapid.act {
            try {
                val d = obj("permissions" to perms, "mentionable" to mention)
                if (!r.everyone) d.put("name", name.trim()).put("color", c).put("color2", c2).put("style", style).put("icon", icon.trim()).put("hoist", hoist)
                Api.rpc("lapid_role_save", "p_server" to sid, "p_role" to r.id, "p_data" to d)
                Roles.load(sid)
                Lapid.say("Rôle enregistré")
            } finally {
                busy = false
            }
        }
    }
    Page(r.name, back, { if (tab != "members") Btn(if (busy) "…" else "Enregistrer", enabled = !busy && name.isNotBlank()) { save() } }) {
        if (!r.everyone) Chips(listOf("look" to "Affichage", "perms" to "Permissions", "members" to "Membres"), tab) { tab = it }
        when (tab) {
            "look" -> {
                Text(name.ifBlank { "Nom du rôle" }, Modifier.padding(vertical = 6.dp), color = hex(color) ?: C.text, fontSize = 24.sp, lineHeight = 30.sp, fontWeight = FontWeight.ExtraBold)
                Field(name, { name = it.take(100) }, "Modérateur", label = "Nom du rôle")
                ColorField("Couleur (vide : aucune)", color) { color = it }
                Text("Style", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = C.mut)
                Chips(listOf("solid" to "Uni", "gradient" to "Dégradé", "holographic" to "Holographique"), style) {
                    style = it
                    if (it == "gradient" && color2.isEmpty()) color2 = "#9b59b6"
                    if (it == "gradient" && color.isEmpty()) color = "#ff7900"
                }
                if (style != "solid") Sub("Les dégradés et l'effet holographique s'affichent sur le site. L'app utilise la première couleur.")
                if (style == "gradient") ColorField("Deuxième couleur", color2) { color2 = it }
                ImageField("Icône : un émoji ou une image", icon) { icon = it.take(500) }
                Toggle("Afficher séparément", "Montrer les membres de ce rôle dans leur propre groupe.", hoist) { hoist = it }
                Toggle("Autoriser tout le monde à mentionner ce rôle", null, mention) { mention = it }
                Btn("Supprimer le rôle", Modifier.fillMaxWidth().padding(top = 12.dp), "bad") { del = true }
            }
            "perms" -> PERMS.forEach { (title, l) ->
                Text(title, Modifier.padding(top = 8.dp), color = C.mut, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                Column(Modifier.clip(RoundedCornerShape(18.dp)).background(C.raised).padding(4.dp)) {
                    l.forEach { p ->
                        // On ne peut donner ou retirer que les permissions que l'on possède.
                        val can = (Roles.perms[sid] ?: 0L) and p.bit != 0L
                        Toggle(p.name, p.text, perms and p.bit != 0L, can) { perms = perms xor p.bit }
                    }
                }
            }
            else -> RoleMembers(sid, r)
        }
    }
    if (del) Confirm("Supprimer « ${r.name} »", "Les membres perdront ce rôle et ses permissions.", "Supprimer", { del = false }) {
        Api.rpc("lapid_role_delete", "p_role" to r.id)
        back()
        Roles.load(sid)
    }
}

@Composable
private fun RoleMembers(sid: String, r: Role) {
    var all by remember(sid) { mutableStateOf<List<String>?>(null) }
    var q by remember { mutableStateOf("") }
    LaunchedEffect(sid) { Lapid.act { all = Lapid.members(sid) } }
    val l = all
    if (l == null) {
        Spinner()
        return
    }
    Field(q, { q = it }, "Rechercher un membre")
    l.filter { u -> Lapid.prof(u).let { it.shown.contains(q.trim(), true) || it.name.contains(q.trim(), true) } }.forEach { u ->
        val on = Roles.held[sid]?.get(u)?.contains(r.id) == true
        Row(verticalAlignment = Alignment.CenterVertically) {
            Avatar(u, 38.dp)
            Box(Modifier.weight(1f)) {
                Toggle(Lapid.prof(u).shown, null, on) { v ->
                    Lapid.act {
                        Api.rpc("lapid_role_member", "p_role" to r.id, "p_user" to u, "p_on" to v)
                        Roles.load(sid)
                    }
                }
            }
        }
    }
}
