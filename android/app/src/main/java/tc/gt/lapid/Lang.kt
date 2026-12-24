package tc.gt.lapid

import android.util.Log
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.LocalTextStyle
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

/**
 * Langue de l'app. Le code est écrit en français ; l'anglais vient de i18n/en.js, partagé avec le site.
 * Une phrase absente du dictionnaire reste en français.
 */
object Lang {
    var en by mutableStateOf(false)
        private set

    val locale: Locale get() = if (!en) Locale.FRENCH else Locale.getDefault().takeIf { it.language == "en" } ?: Locale.US

    private class Dict(val words: Map<String, String>, val rules: List<Pair<Regex, String>>)

    private val dict: Dict by lazy { load() }
    private val cache = ConcurrentHashMap<String, String>()

    fun init() {
        en = Vault.prefs.getString("lang", null)?.let { it == "en" } ?: (Locale.getDefault().language != "fr")
    }

    fun choose(english: Boolean) {
        if (en == english) return
        en = english
        Vault.prefs.edit().putString("lang", if (english) "en" else "fr").apply()
        Notifs.channels()
    }

    private fun load(): Dict {
        val words = HashMap<String, String>()
        val rules = ArrayList<Pair<Regex, String>>()
        try {
            Vault.app.assets.open("i18n/en.js").bufferedReader().useLines { lines ->
                lines.forEach { l ->
                    val i = l.lastIndexOf('|')
                    if (i < 1) return@forEach
                    val a = l.substring(0, i)
                    val b = l.substring(i + 1)
                    if (!a.startsWith("~")) words[a.trim()] = b.trim()
                    else try {
                        rules.add(Regex(a.drop(1)) to b)
                    } catch (e: Exception) {
                        Log.w(TAG, "règle de langue $a", e)
                    }
                }
            }
        } catch (e: Exception) {
            Log.w(TAG, "dictionnaire", e)
        }
        return Dict(words, rules)
    }

    internal fun translate(s: String): String {
        cache[s]?.let { return it }
        val k = s.replace('\u2019', '\'').trim()
        val out = dict.words[k] ?: if (k.length > 600) s else dict.rules.firstOrNull { it.first.containsMatchIn(k) }?.let { (rx, to) -> rx.replace(k, to) } ?: s
        if (cache.size > 2000) cache.clear()
        cache[s] = out
        return out
    }
}

/** Traduit un texte de l'interface. Ne jamais l'appliquer à un message ou à un nom d'utilisateur. */
fun tr(s: String): String = if (!Lang.en || s.isBlank()) s else Lang.translate(s)

/**
 * Texte de l'interface, traduit automatiquement.
 * Les noms (coupés par des points de suspension) et les textes enrichis (messages) ne sont pas traduits.
 */
@Composable
fun Text(
    text: String, modifier: Modifier = Modifier, color: Color = Color.Unspecified, fontSize: TextUnit = TextUnit.Unspecified, fontStyle: FontStyle? = null,
    fontWeight: FontWeight? = null, fontFamily: FontFamily? = null, letterSpacing: TextUnit = TextUnit.Unspecified, textDecoration: TextDecoration? = null,
    textAlign: TextAlign? = null, lineHeight: TextUnit = TextUnit.Unspecified, overflow: TextOverflow = TextOverflow.Clip, softWrap: Boolean = true,
    maxLines: Int = Int.MAX_VALUE, minLines: Int = 1, style: TextStyle = LocalTextStyle.current,
) = androidx.compose.material3.Text(
    text = if (overflow == TextOverflow.Ellipsis) text else tr(text), modifier = modifier, color = color, fontSize = fontSize, fontStyle = fontStyle,
    fontWeight = fontWeight, fontFamily = fontFamily, letterSpacing = letterSpacing, textDecoration = textDecoration, textAlign = textAlign,
    lineHeight = lineHeight, overflow = overflow, softWrap = softWrap, maxLines = maxLines, minLines = minLines, style = style,
)

@Composable
fun Text(
    text: AnnotatedString, modifier: Modifier = Modifier, color: Color = Color.Unspecified, fontSize: TextUnit = TextUnit.Unspecified,
    fontWeight: FontWeight? = null, textAlign: TextAlign? = null, lineHeight: TextUnit = TextUnit.Unspecified, overflow: TextOverflow = TextOverflow.Clip,
    softWrap: Boolean = true, maxLines: Int = Int.MAX_VALUE, minLines: Int = 1, style: TextStyle = LocalTextStyle.current,
) = androidx.compose.material3.Text(
    text = text, modifier = modifier, color = color, fontSize = fontSize, fontWeight = fontWeight, textAlign = textAlign, lineHeight = lineHeight,
    overflow = overflow, softWrap = softWrap, maxLines = maxLines, minLines = minLines, style = style,
)

@Composable
fun LangChoice(modifier: Modifier = Modifier) {
    Column(modifier.padding(12.dp), Arrangement.spacedBy(8.dp)) {
        Text("Langue", fontWeight = FontWeight.Medium)
        Chips(listOf("fr" to "Français", "en" to "English"), if (Lang.en) "en" else "fr") { Lang.choose(it == "en") }
    }
}
