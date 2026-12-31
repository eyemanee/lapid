package tc.gt.lapid

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.DeleteForever
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.Policy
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
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

private val WHY = listOf(
    "spam" to "Spam ou arnaque", "harassment" to "Harcèlement", "hate" to "Propos haineux", "sexual" to "Contenu sexuel",
    "violence" to "Violence ou menaces", "illegal" to "Contenu illégal", "other" to "Autre",
)

object Reports {
    class Draft(val user: String, val msg: Msg?)

    var draft by mutableStateOf<Draft?>(null)
}

/** Partie lisible d'un message, sans les clés des fichiers joints. */
private fun excerpt(m: Msg): String? =
    listOfNotNull(m.text, m.poll?.q, m.file?.name, m.embed?.title, m.embed?.desc, m.image).filter { it.isNotBlank() }.joinToString("\n").take(1000).ifEmpty { null }

@Composable
fun ReportRow(uid: String, m: Msg? = null, close: () -> Unit) {
    if (uid == Api.uid || uid.isEmpty()) return
    MenuRow(Icons.Rounded.Flag, "Signaler", true) { close(); Reports.draft = Reports.Draft(uid, m) }
}

@Composable
fun ReportHost() {
    val d = Reports.draft ?: return
    val close = { Reports.draft = null }
    var why by remember(d) { mutableStateOf("") }
    var details by remember(d) { mutableStateOf("") }
    var busy by remember(d) { mutableStateOf(false) }
    Sheet(close) {
        H(if (d.msg != null) "Signaler le message" else "Signaler ce compte")
        Spacer(Modifier.height(8.dp))
        Sub(
            if (d.msg != null) "Le texte de ce message sera envoyé en clair à l'équipe Lapid avec ton signalement. La personne signalée n'est pas prévenue."
            else "Ton signalement est lu par l'équipe Lapid. La personne signalée n'est pas prévenue.",
        )
        Spacer(Modifier.height(16.dp))
        Text(if (d.msg != null) "Pourquoi signales-tu ce message ?" else "Pourquoi signales-tu ce compte ?", fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(10.dp))
        Chips(WHY, why) { why = it }
        Spacer(Modifier.height(16.dp))
        Field(details, { details = it.take(1000) }, "Explique ce qui s'est passé", label = "Précisions (facultatif)", lines = 5)
        Spacer(Modifier.height(16.dp))
        Btn(if (busy) "Un instant…" else "Envoyer le signalement", Modifier.fillMaxWidth(), "bad", enabled = why.isNotEmpty() && !busy) {
            busy = true
            Lapid.act({ close(); Lapid.say("Signalement envoyé. Merci.") }) {
                try {
                    Api.rpc(
                        "lapid_report", "p_user" to d.user, "p_reason" to why, "p_details" to details.trim().ifEmpty { null },
                        "p_message" to d.msg?.id, "p_excerpt" to d.msg?.let { excerpt(it) },
                    )
                } finally {
                    busy = false
                }
            }
        }
    }
}

// ---------- administration ----------

@Composable
fun ReportList(back: () -> Unit) {
    var tick by remember { mutableIntStateOf(0) }
    var list by remember { mutableStateOf<List<JSONObject>?>(null) }
    var ban by remember { mutableStateOf<JSONObject?>(null) }
    LaunchedEffect(tick) { Lapid.act { list = (Api.rpc("lapid_admin_reports") as? JSONArray)?.objs() ?: emptyList() } }
    Page("Signalements", back) {
        val l = list
        if (l == null) Spinner()
        else if (l.isEmpty()) Empty(Icons.Rounded.Flag, "Aucun signalement ouvert", "Les nouveaux signalements s'afficheront ici.")
        l?.forEach { r ->
            val target = r.str("target") ?: ""
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(C.raised).padding(14.dp), Arrangement.spacedBy(8.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        r.str("target_name") ?: "?", Modifier.weight(1f).clip(RoundedCornerShape(8.dp)).clickable { if (target.isNotEmpty()) Nav.profile = target }.padding(vertical = 4.dp),
                        fontWeight = FontWeight.Bold, fontSize = 17.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    )
                    if (r.optBoolean("banned")) Text("Banni", color = C.bad, fontSize = 13.sp, fontWeight = FontWeight.Bold)
                }
                Text(WHY.firstOrNull { it.first == r.optString("reason") }?.second ?: r.optString("reason"), color = C.flame, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                Sub("Signalé par " + (r.str("reporter_name") ?: "?"))
                Sub(day(parseTime(r.optString("created_at"))) + ", " + hour(parseTime(r.optString("created_at"))) + " · " + tr("Total : ${r.optLong("total")}"))
                listOf("details", "excerpt").forEach { k ->
                    val t = r.str(k)
                    if (!t.isNullOrBlank()) Text(AnnotatedString(t), Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(C.base).padding(12.dp), fontSize = 14.sp)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    if (!r.optBoolean("banned") && target.isNotEmpty()) Btn("Bannir", Modifier.weight(1f), "bad") { ban = r }
                    Btn("Classer", Modifier.weight(1f), "soft") {
                        Lapid.act({ Lapid.say("Signalement classé"); tick++ }) { Api.rpc("lapid_admin_report_close", "p_id" to r.getString("id")) }
                    }
                }
            }
        }
    }
    ban?.let { r -> BanSheet(r, { ban = null }) { ban = null; tick++ } }
}

@Composable
private fun BanSheet(r: JSONObject, close: () -> Unit, done: () -> Unit) {
    var reason by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    Sheet(close) {
        H("Bannir " + (r.str("target_name") ?: ""))
        Spacer(Modifier.height(8.dp))
        Sub("Ce compte ne pourra plus utiliser Lapid.")
        Spacer(Modifier.height(16.dp))
        Field(reason, { reason = it.take(200) }, "Spam répété", label = "Raison du bannissement")
        Spacer(Modifier.height(16.dp))
        Btn("Bannir", Modifier.fillMaxWidth(), "bad", enabled = reason.isNotBlank() && !busy) {
            busy = true
            Lapid.act({ Lapid.say("C'est fait"); done() }) {
                try { Api.rpc("lapid_admin_ban", "p_user" to r.getString("target"), "p_reason" to reason.trim()) } finally { busy = false }
            }
        }
    }
}

// ---------- compte ----------

private fun legal(ctx: Context, part: String) = try {
    ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://eyemanee.github.io/lapid/site/legal.html?lang=" + (if (Lang.en) "en" else "fr") + "#" + part)))
} catch (e: Exception) {
    Lapid.say("Aucune app pour ouvrir ce lien")
}

/** Bas de l'écran de connexion : conditions et choix de la langue. */
@Composable
fun LoginFooter(signup: Boolean) {
    val ctx = LocalContext.current
    Column(Modifier.fillMaxWidth().padding(top = 14.dp), Arrangement.spacedBy(4.dp), Alignment.CenterHorizontally) {
        if (signup) Sub("En créant un compte, tu acceptes les conditions et la politique de confidentialité.", align = TextAlign.Center)
        Row {
            Text("Conditions d'utilisation", Modifier.clip(CircleShape).clickable { legal(ctx, "terms") }.padding(12.dp), color = C.mut, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            Text("Confidentialité", Modifier.clip(CircleShape).clickable { legal(ctx, "privacy") }.padding(12.dp), color = C.mut, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
        }
        LangChoice()
    }
}

@Composable
fun AccountRows() {
    val ctx = LocalContext.current
    var del by remember { mutableStateOf(false) }
    MenuRow(Icons.Rounded.Description, "Conditions d'utilisation") { legal(ctx, "terms") }
    MenuRow(Icons.Rounded.Policy, "Politique de confidentialité") { legal(ctx, "privacy") }
    MenuRow(Icons.Rounded.DeleteForever, "Supprimer mon compte", true) { del = true }
    if (del) DeleteAccount { del = false }
}

@Composable
private fun DeleteAccount(close: () -> Unit) {
    var pass by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    Sheet(close) {
        H("Supprimer mon compte")
        Spacer(Modifier.height(8.dp))
        Sub("Ton profil, tes messages, tes fichiers, tes amis et tes orbes seront supprimés définitivement. Tes serveurs passeront à leur plus ancien membre, ou seront supprimés si tu y es seul.")
        Spacer(Modifier.height(8.dp))
        Sub("Les images déjà envoyées restent chez leur hébergeur, ImgBB.")
        Spacer(Modifier.height(16.dp))
        Field(pass, { pass = it }, "Ton mot de passe", label = "Mot de passe", password = true)
        Spacer(Modifier.height(16.dp))
        Btn(if (busy) "Un instant…" else "Supprimer définitivement", Modifier.fillMaxWidth(), "bad", enabled = pass.isNotEmpty() && !busy) {
            busy = true
            Lapid.act({ close(); Limits.made(false); Lapid.say("Compte supprimé"); Lapid.logout() }) {
                try {
                    if (Extra.admin && Api.select("lapid_admins", "select=user_id").size < 2) {
                        throw ApiError("Tu es le seul administrateur : nomme quelqu'un d'autre avant de supprimer ton compte")
                    }
                    if (!Api.checkPassword(pass)) throw ApiError("Mot de passe incorrect")
                    wipeFiles()
                    Api.rpc("lapid_delete_account", "p_password" to pass)
                } finally {
                    busy = false
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        Btn("Annuler", Modifier.fillMaxWidth(), "soft", onClick = close)
    }
}

/** Les fichiers joints ne partent pas avec le compte : ils sont effacés avant, par lots de 100. */
private suspend fun wipeFiles() {
    val json = "application/json".toMediaType()
    val base = Cfg.URL + "/storage/v1/object"
    repeat(200) {
        val (code, raw) = Api.bytes("POST", "$base/list/lapid-files", obj("prefix" to Api.uid, "limit" to 100, "offset" to 0).toString().toRequestBody(json), Api.authHeaders())
        if (code !in 200..299) throw ApiError("Impossible de supprimer tes fichiers, réessaie", code)
        val names = JSONArray(String(raw)).objs().filter { it.str("id") != null }.map { Api.uid + "/" + it.getString("name") }
        if (names.isEmpty()) return
        val (c2, r2) = Api.bytes("DELETE", "$base/lapid-files", obj("prefixes" to JSONArray(names)).toString().toRequestBody(json), Api.authHeaders())
        if (c2 !in 200..299) throw ApiError("Impossible de supprimer tes fichiers, réessaie", c2)
        if (JSONArray(String(r2)).length() == 0) return
    }
}
