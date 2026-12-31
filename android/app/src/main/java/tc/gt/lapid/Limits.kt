package tc.gt.lapid

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import java.io.IOException
import kotlinx.coroutines.delay
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody

/** Limites anti-abus. Les règles sont dans la base de données ; ici on affiche seulement les fenêtres. */
object Limits {
    private const val KNOWN = "Je te reconnais, toi ! Un seul compte est autorisé par personne."
    private val pause = Regex("(Woah, |Tu es en pause).*Reprends dans (\\d+) (s|min)\\.$", RegexOption.DOT_MATCHES_ALL)

    /** Fin de la pause en cours, 0 si aucune fenêtre n'est ouverte. */
    var until by mutableLongStateOf(0L)
    var hard by mutableStateOf(false)
        private set
    var known by mutableStateOf(false)

    /** Augmente quand la personne choisit « Se connecter ». */
    var toLogin by mutableIntStateOf(0)

    /** Ouvre la fenêtre adaptée. Renvoie faux si le texte est un message ordinaire. */
    fun handle(s: String): Boolean {
        if (s.contains("Je te reconnais, toi !")) {
            known = true
            return true
        }
        val m = pause.find(s) ?: return false
        hard = m.groupValues[1] != "Woah, "
        until = System.currentTimeMillis() + m.groupValues[2].toLong() * if (m.groupValues[3] == "min") 60_000 else 1000
        return true
    }

    /** Retient qu'un compte a été créé sur ce téléphone. */
    fun made(v: Boolean) = Vault.prefs.edit().putBoolean("compte", v).apply()

    /** À appeler avant une inscription. */
    suspend fun check() {
        if (Vault.prefs.getBoolean("compte", false)) throw ApiError(KNOWN)
        val ok = try {
            val (code, raw) = Api.bytes(
                "POST", Cfg.URL + "/rest/v1/rpc/lapid_signup_check", "{}".toRequestBody("application/json".toMediaType()), mapOf("apikey" to Cfg.KEY),
            )
            code != 200 || String(raw).trim() != "false"
        } catch (e: IOException) {
            true
        }
        if (!ok) throw ApiError(KNOWN)
    }
}

@Composable
fun LimitHost() {
    if (Limits.until > 0) {
        var left by remember { mutableIntStateOf(1) }
        LaunchedEffect(Limits.until) {
            while (true) {
                left = ((Limits.until - System.currentTimeMillis() + 999) / 1000).toInt().coerceAtLeast(0)
                if (left == 0) break
                delay(250)
            }
            Limits.until = 0
            Lapid.say("C'est bon, tu peux réécrire.")
        }
        Sheet({ Limits.until = 0 }) {
            H(if (Limits.hard) "Tu es en pause" else "Woah, ça fait beaucoup de messages !")
            Spacer(Modifier.height(8.dp))
            Sub(if (Limits.hard) "Tu as envoyé trop de messages. Chaque récidive rallonge la pause." else "Envoie-en moins, sinon il peut y avoir des conséquences.")
            Spacer(Modifier.height(18.dp))
            Sub("Reprends dans")
            H("${left / 60}:${(left % 60).toString().padStart(2, '0')}", 44)
            Spacer(Modifier.height(18.dp))
            Btn("Compris", Modifier.fillMaxWidth()) { Limits.until = 0 }
        }
    }
    if (Limits.known) Sheet({ Limits.known = false }) {
        H("Je te reconnais, toi !")
        Spacer(Modifier.height(8.dp))
        Sub("Un seul compte est autorisé par personne. Connecte-toi avec celui que tu as déjà.")
        Spacer(Modifier.height(18.dp))
        Btn("Se connecter", Modifier.fillMaxWidth()) {
            Limits.known = false
            Limits.toLogin++
        }
        Spacer(Modifier.height(8.dp))
        Btn("Annuler", Modifier.fillMaxWidth(), "soft") { Limits.known = false }
    }
}
