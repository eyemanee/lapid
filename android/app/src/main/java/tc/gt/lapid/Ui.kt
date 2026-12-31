@file:OptIn(ExperimentalTextApi::class, ExperimentalMaterial3Api::class)

package tc.gt.lapid

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.StartOffset
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage

/** Couleurs de l'app, les mêmes que sur le site : Jour ou Nuit selon le réglage. */
object C {
    private fun pick(day: Long, night: Long) = Color(if (Look.light) day else night)

    val base get() = pick(0xFFFDEEE2, 0xFF0E0D0C)
    val panel get() = pick(0xFFFFFDFB, 0xFF141312)
    val raised get() = pick(0xFFFBF0E7, 0xFF1E1C1B)
    val high get() = pick(0xFFF3E2D4, 0xFF2D2B29)
    val line get() = pick(0x1A26201D, 0x14FFF4E8)
    val edge get() = pick(0x2B26201D, 0x26FFF4E8)
    val text get() = pick(0xFF26201D, 0xFFF4F1ED)
    val mut get() = pick(0xFF6B5F57, 0xFFA59C94)
    val flame get() = pick(0xFFD23A12, 0xFFFF6A3D)
    val flameText get() = pick(0xFFB93009, 0xFFFFB49A)
    val onBrand get() = pick(0xFFFFFFFF, 0xFF1C0D06)
    val ok get() = pick(0xFF1F7D47, 0xFF3BA55D)
    val warn get() = pick(0xFFC98A12, 0xFFF0B232)
    val bad get() = pick(0xFFC4302F, 0xFFED4245)
    val brand: Brush get() = SolidColor(flame)
    val soft: Brush get() = SolidColor(flame.copy(alpha = 0.13f))
}

fun hex(s: String?): Color? = try {
    if (s != null && Regex("#[0-9a-fA-F]{6}").matches(s)) Color(android.graphics.Color.parseColor(s)) else null
} catch (e: Exception) {
    null
}

@Composable
fun LapidTheme(content: @Composable () -> Unit) {
    LookWatch()
    val ctx = LocalContext.current
    val family = remember {
        val there = try { ctx.assets.open("fonts/bricolage.ttf").close(); true } catch (e: Exception) { false }
        if (!there) FontFamily.Default
        else FontFamily(
            listOf(FontWeight.Normal, FontWeight.Medium, FontWeight.SemiBold, FontWeight.Bold, FontWeight.ExtraBold).map {
                Font("fonts/bricolage.ttf", ctx.assets, weight = it, variationSettings = FontVariation.Settings(FontVariation.weight(it.weight)))
            },
        )
    }
    val base = TextStyle(fontFamily = family, color = C.text, fontSize = 15.sp, lineHeight = 21.sp)
    MaterialTheme(
        colorScheme = (if (Look.light) lightColorScheme() else darkColorScheme()).copy(
            primary = C.flame, onPrimary = C.onBrand, background = C.base, onBackground = C.text, surface = C.panel, onSurface = C.text,
            surfaceContainerLow = C.panel, surfaceContainer = C.panel, surfaceContainerHigh = C.raised, onSurfaceVariant = C.mut, error = C.bad, outline = C.line,
        ),
    ) {
        CompositionLocalProvider(LocalTextStyle provides base, LocalContentColor provides C.text, content = content)
    }
}

@Composable
fun H(text: String, size: Int = 24, modifier: Modifier = Modifier, color: Color = C.text, max: Int = Int.MAX_VALUE) =
    Text(if (max == Int.MAX_VALUE) tr(text) else text, modifier, color = color, fontSize = size.sp, lineHeight = (size * 1.08f).sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.035f * size).sp, maxLines = max, overflow = TextOverflow.Ellipsis)

@Composable
fun Sub(text: String, modifier: Modifier = Modifier, max: Int = Int.MAX_VALUE, align: TextAlign? = null) =
    Text(if (max == Int.MAX_VALUE) tr(text) else text, modifier, color = C.mut, fontSize = 13.sp, lineHeight = 18.sp, maxLines = max, overflow = TextOverflow.Ellipsis, textAlign = align)

@Composable
fun Logo(size: Dp) = Image(painterResource(R.drawable.ic_lapid_logo), "Lapid", Modifier.size(size))

@Composable
fun Btn(
    text: String, modifier: Modifier = Modifier, kind: String = "main", icon: ImageVector? = null, enabled: Boolean = true, onClick: () -> Unit,
) {
    val src = remember { MutableInteractionSource() }
    val down by src.collectIsPressedAsState()
    val s by animateFloatAsState(if (down) 0.98f else 1f, spring(1f, 900f), label = "appui")
    val fg = when (kind) {
        "main" -> C.onBrand
        "bad", "ok" -> Color.White
        else -> C.text
    }.copy(alpha = if (enabled) 1f else 0.6f)
    val bg = when (kind) {
        "main" -> C.brand
        "bad" -> SolidColor(C.bad)
        "ok" -> SolidColor(C.ok)
        else -> SolidColor(C.panel)
    }
    Row(
        modifier.scale(s).clip(CircleShape).background(bg, alpha = if (enabled) 1f else 0.4f)
            .border(1.dp, if (kind in listOf("main", "bad", "ok")) Color.Transparent else C.edge, CircleShape)
            .clickable(src, null, enabled) { onClick() }.heightIn(min = 50.dp).padding(horizontal = 22.dp, vertical = 10.dp),
        Arrangement.Center, Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Icon(icon, null, Modifier.size(20.dp), tint = fg)
            Spacer(Modifier.width(8.dp))
        }
        Text(tr(text), color = fg, fontWeight = FontWeight.SemiBold, fontSize = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun IconBtn(icon: ImageVector, label: String, modifier: Modifier = Modifier, tint: Color = C.mut, size: Dp = 24.dp, onClick: () -> Unit) {
    Box(modifier.size(44.dp).clip(CircleShape).clickable { onClick() }, Alignment.Center) { Icon(icon, tr(label), Modifier.size(size), tint = tint) }
}

@Composable
fun Field(
    value: String, onChange: (String) -> Unit, hint: String, modifier: Modifier = Modifier, label: String? = null, password: Boolean = false,
    type: KeyboardType = KeyboardType.Text, lines: Int = 1, onDone: (() -> Unit)? = null,
) {
    Column(modifier) {
        if (label != null) Text(label, Modifier.padding(start = 2.dp, bottom = 6.dp), fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = C.mut)
        BasicTextField(
            value, onChange, Modifier.fillMaxWidth(),
            textStyle = LocalTextStyle.current.copy(color = C.text, fontSize = 16.sp),
            cursorBrush = SolidColor(C.flame), singleLine = lines == 1, maxLines = lines, minLines = if (lines > 1) 3 else 1,
            visualTransformation = if (password) PasswordVisualTransformation() else VisualTransformation.None,
            keyboardOptions = KeyboardOptions(keyboardType = if (password) KeyboardType.Password else type, imeAction = if (lines > 1) ImeAction.Default else if (onDone != null) ImeAction.Go else ImeAction.Next),
            keyboardActions = if (onDone != null) KeyboardActions(onGo = { onDone() }) else KeyboardActions.Default,
            decorationBox = { inner ->
                Box(
                    Modifier.clip(RoundedCornerShape(20.dp)).background(C.panel).border(1.dp, C.edge, RoundedCornerShape(20.dp)).padding(horizontal = 18.dp, vertical = 14.dp),
                ) {
                    if (value.isEmpty()) Text(tr(hint), color = C.mut.copy(alpha = 0.7f), fontSize = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    inner()
                }
            },
        )
    }
}

@Composable
fun Count(n: Int, modifier: Modifier = Modifier) {
    if (n <= 0) return
    Box(modifier.heightIn(min = 18.dp).widthIn(min = 18.dp).clip(CircleShape).background(C.bad).padding(horizontal = 5.dp), Alignment.Center) {
        Text(if (n > 99) "99+" else "$n", color = Color.White, fontSize = 11.sp, lineHeight = 14.sp, fontWeight = FontWeight.Bold)
    }
}

/** Les trois points de saisie, signature de Lapid. */
@Composable
fun Dots(color: Color = Color.White, size: Dp = 5.dp) {
    val t = rememberInfiniteTransition(label = "saisie")
    Row(horizontalArrangement = Arrangement.spacedBy(size * 0.6f), verticalAlignment = Alignment.CenterVertically) {
        repeat(3) { i ->
            val y by t.animateFloat(0f, -1f, infiniteRepeatable(tween(420), RepeatMode.Reverse, StartOffset(i * 140)), label = "point")
            Box(Modifier.offset(y = size * 0.7f * y).size(size).clip(CircleShape).background(color))
        }
    }
}

fun statusColor(s: String?): Color = when (s) {
    "online" -> C.ok
    "idle" -> C.warn
    "dnd" -> C.bad
    else -> Color(0xFF80808A)
}

fun statusLabel(s: String?): String = tr(statusFr(s))

private fun statusFr(s: String?): String = when (s) {
    "online" -> "En ligne"
    "idle" -> "Inactif"
    "dnd" -> "Ne pas déranger"
    "invisible" -> "Invisible"
    else -> "Hors ligne"
}

fun presenceOf(uid: String): String? = if (uid == Api.uid) Lapid.presence.takeIf { it != "invisible" } else Lapid.online[uid]

@Composable
fun Pic(url: String?, name: String, size: Dp, modifier: Modifier = Modifier, radius: Dp = size / 2) {
    val h = (name.hashCode() and 0x7fffffff) % 360
    Box(modifier.size(size).clip(RoundedCornerShape(radius)).background(Color.hsv(h.toFloat(), 0.55f, 0.55f)), Alignment.Center) {
        Text(name.trim().take(1).uppercase().ifEmpty { "?" }, color = Color.White, fontWeight = FontWeight.Bold, fontSize = (size.value * 0.42f).sp, lineHeight = (size.value * 0.5f).sp)
        if (!url.isNullOrEmpty() && url.startsWith("http")) AsyncImage(url, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
    }
}

@Composable
fun Avatar(uid: String, size: Dp, status: Boolean = false, on: Color = C.panel, modifier: Modifier = Modifier) {
    val p = Lapid.prof(uid)
    Box(modifier.size(size)) {
        Pic(p.avatar, p.shown, size)
        if (status) {
            val col = statusColor(presenceOf(uid))
            if (Lapid.isTyping(uid)) {
                Box(Modifier.align(Alignment.BottomEnd).offset(6.dp, 3.dp).clip(CircleShape).background(on).padding(2.dp).clip(CircleShape).background(col).padding(horizontal = 5.dp, vertical = 5.dp)) { Dots(size = 3.dp) }
            } else {
                Box(Modifier.align(Alignment.BottomEnd).offset(2.dp, 2.dp).size(size * 0.36f).clip(CircleShape).background(on).padding(size * 0.06f).clip(CircleShape).background(col))
            }
        }
    }
}

@Composable
fun Sheet(onClose: () -> Unit, content: @Composable ColumnScope.() -> Unit) {
    ModalBottomSheet(
        onDismissRequest = onClose, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = C.panel, contentColor = C.text,
        shape = RoundedCornerShape(topStart = 36.dp, topEnd = 36.dp), scrimColor = Color(0x99000000),
    ) {
        // Une feuille ouverte depuis un appel ne doit pas garder le texte blanc de l'écran d'appel.
        CompositionLocalProvider(LocalTextStyle provides LocalTextStyle.current.copy(color = C.text), LocalContentColor provides C.text) {
            Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).imePadding().padding(horizontal = 24.dp).padding(bottom = 24.dp), content = content)
        }
    }
}

@Composable
fun MenuRow(icon: ImageVector, text: String, bad: Boolean = false, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).clickable { onClick() }.padding(horizontal = 12.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, null, Modifier.size(22.dp), tint = if (bad) C.bad else C.mut)
        Spacer(Modifier.width(14.dp))
        Text(text, color = if (bad) C.bad else C.text, fontSize = 16.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
fun Empty(icon: ImageVector, title: String, text: String, modifier: Modifier = Modifier) {
    Column(modifier.fillMaxWidth().padding(36.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(icon, null, Modifier.size(44.dp), tint = C.mut)
        Spacer(Modifier.height(12.dp))
        Text(title, fontWeight = FontWeight.Bold, fontSize = 18.sp, textAlign = TextAlign.Center)
        Spacer(Modifier.height(4.dp))
        Sub(text, align = TextAlign.Center)
    }
}
