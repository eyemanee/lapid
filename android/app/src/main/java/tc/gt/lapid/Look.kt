package tc.gt.lapid

import android.animation.ValueAnimator
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

/** Apparence choisie : Jour (comme le site), Nuit, ou celle du téléphone. */
object Look {
    var mode by mutableStateOf(Vault.prefs.getString("look", "day") ?: "day")
        private set
    var systemDark by mutableStateOf(false)

    val light: Boolean get() = if (mode == "auto") !systemDark else mode != "night"

    fun choose(m: String) {
        mode = m
        Vault.prefs.edit().putString("look", m).apply()
    }
}

@Composable
fun LookWatch() {
    val dark = isSystemInDarkTheme()
    SideEffect { Look.systemDark = dark }
}

@Composable
fun LookChoice() {
    Column(Modifier.padding(12.dp), Arrangement.spacedBy(8.dp)) {
        Text(two("Apparence", "Appearance"), fontWeight = FontWeight.Medium)
        Chips(listOf("day" to two("Jour", "Day"), "night" to two("Nuit", "Night"), "auto" to two("Comme le téléphone", "Match my phone")), Look.mode) { Look.choose(it) }
    }
}

/** Texte écrit directement dans les deux langues. */
fun two(fr: String, en: String): String = if (Lang.en) en else fr

/** Écrans qui restent sombres dans les deux thèmes, comme les appels. */
@Composable
fun OnDark(content: @Composable () -> Unit) =
    CompositionLocalProvider(LocalTextStyle provides LocalTextStyle.current.copy(color = Color.White), LocalContentColor provides Color.White, content = content)

/** Les couleurs de rôle sont choisies pour un fond noir : on les fonce en thème Jour pour qu'elles restent lisibles. */
fun ink(c: Color): Color {
    if (!Look.light) return c
    var out = c
    var n = 0
    while (out.luminance() > 0.17f && n++ < 12) out = lerp(out, Color(0xFF26201D), 0.15f)
    return out
}

/** La carte se pose en entrant par le bas de l'écran. Immobile si les animations du téléphone sont coupées. */
fun Modifier.rise(): Modifier = composed {
    val h = LocalContext.current.resources.displayMetrics.heightPixels.toFloat()
    val move = remember { ValueAnimator.areAnimatorsEnabled() }
    var y by remember { mutableFloatStateOf(0f) }
    if (!move) Modifier else Modifier.onGloballyPositioned { y = it.positionInWindow().y }.graphicsLayer {
        val p = ((h - y) / (h * 0.16f)).coerceIn(0f, 1f)
        alpha = 0.25f + 0.75f * p
        translationY = (1f - p) * 36.dp.toPx()
        scaleX = 0.95f + 0.05f * p
        scaleY = scaleX
    }
}
