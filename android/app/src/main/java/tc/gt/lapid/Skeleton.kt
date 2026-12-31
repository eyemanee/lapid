package tc.gt.lapid

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.State
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.unit.dp

/** Avancement du reflet, partagé par tous les blocs d'un même écran pour qu'il les traverse d'un seul trait. */
private val LocalShine = compositionLocalOf<State<Float>?> { null }

@Composable
private fun shine(): State<Float> = rememberInfiniteTransition(label = "reflet")
    .animateFloat(0f, 1f, infiniteRepeatable(tween(1500, easing = FastOutSlowInEasing)), label = "reflet")

@Composable
fun Skeleton(content: @Composable () -> Unit) {
    val s = shine()
    Box(Modifier.clearAndSetSemantics { contentDescription = "Chargement" }) { CompositionLocalProvider(LocalShine provides s, content = content) }
}

/** Un bloc gris qui tient la place d'un contenu pas encore chargé. */
@Composable
fun Bone(modifier: Modifier, shape: Shape = CircleShape) {
    val s = LocalShine.current ?: shine()
    val m = LocalContext.current.resources.displayMetrics
    val band = m.widthPixels * 0.45f
    val span = m.widthPixels + m.heightPixels * 0.35f
    var at by remember { mutableFloatStateOf(0f) }
    Box(
        modifier.onGloballyPositioned { val p = it.positionInWindow(); at = p.x + p.y * 0.35f }.clip(shape).drawBehind {
            drawRect(C.high)
            val x = s.value * (span + 2 * band) - band - at
            drawRect(Brush.linearGradient(listOf(Color.Transparent, if (Look.light) Color(0x99FFFFFF) else Color(0x1FFFFFFF), Color.Transparent), Offset(x - band / 2, 0f), Offset(x + band / 2, band * 0.35f)))
        },
    )
}

private val WIDE = listOf(0.62f, 0.44f, 0.71f, 0.5f, 0.38f, 0.66f, 0.55f)

@Composable
private fun RowBones(i: Int) {
    Row(Modifier.fillMaxWidth().padding(8.dp, 9.dp), verticalAlignment = Alignment.CenterVertically) {
        Bone(Modifier.size(46.dp))
        Column(Modifier.weight(1f).padding(start = 14.dp), Arrangement.spacedBy(8.dp)) {
            Bone(Modifier.fillMaxWidth(WIDE[i % WIDE.size]).height(14.dp))
            Bone(Modifier.fillMaxWidth(WIDE[(i + 3) % WIDE.size] * 0.7f).height(11.dp))
        }
    }
}

/** Attente d'une liste : quelques lignes avatar + texte. */
@Composable
fun Spinner() = Skeleton { Column(Modifier.fillMaxWidth()) { repeat(6) { RowBones(it) } } }

/** Attente du démarrage : la silhouette de l'accueil, barre comprise. */
@Composable
fun HomeSkeleton() = Skeleton {
    Box(Modifier.fillMaxSize().background(C.base)) {
        Row(Modifier.fillMaxSize()) {
            Column(Modifier.width(72.dp).statusBarsPadding().padding(top = 10.dp), Arrangement.spacedBy(8.dp), Alignment.CenterHorizontally) {
                Bone(Modifier.size(50.dp), RoundedCornerShape(16.dp))
                Box(Modifier.width(30.dp).height(2.dp).background(C.high))
                repeat(5) { Bone(Modifier.size(50.dp)) }
            }
            Column(Modifier.weight(1f).fillMaxHeight().background(C.panel).statusBarsPadding().padding(10.dp, 14.dp)) {
                Bone(Modifier.padding(start = 6.dp, bottom = 18.dp, top = 4.dp).width(150.dp).height(26.dp), RoundedCornerShape(9.dp))
                repeat(8) { RowBones(it) }
            }
        }
        Row(Modifier.align(Alignment.BottomCenter).fillMaxWidth().navigationBarsPadding().padding(16.dp, 0.dp, 16.dp, 10.dp), Arrangement.spacedBy(10.dp)) {
            Bone(Modifier.weight(1f).height(60.dp))
            Bone(Modifier.size(60.dp))
        }
    }
}

/** Attente d'une conversation. Avec `few`, seulement de quoi patienter pendant l'arrivée des anciens messages. */
@Composable
fun ChatSkeleton(few: Boolean) = Skeleton {
    Column(Modifier.fillMaxWidth()) {
        repeat(if (few) 2 else 8) { i ->
            Row(Modifier.fillMaxWidth().padding(14.dp, 9.dp)) {
                Bone(Modifier.size(40.dp))
                Column(Modifier.weight(1f).padding(start = 12.dp, top = 3.dp), Arrangement.spacedBy(9.dp)) {
                    Bone(Modifier.width(if (i % 2 == 0) 96.dp else 128.dp).height(14.dp))
                    Bone(Modifier.fillMaxWidth(WIDE[i % WIDE.size] + 0.2f).height(13.dp))
                    if (i % 3 == 0) Bone(Modifier.fillMaxWidth(WIDE[(i + 2) % WIDE.size]).height(13.dp))
                    if (!few && i == 4) Bone(Modifier.size(210.dp, 130.dp), RoundedCornerShape(16.dp))
                }
            }
        }
    }
}

/** Attente des quêtes et de la boutique. */
@Composable
fun CardsSkeleton(quests: Boolean) = Skeleton {
    Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp)) {
        if (quests) repeat(5) { i ->
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(C.raised).padding(16.dp), Arrangement.spacedBy(11.dp)) {
                Bone(Modifier.fillMaxWidth(WIDE[i % WIDE.size]).height(16.dp))
                Bone(Modifier.fillMaxWidth(0.8f).height(11.dp))
                Bone(Modifier.fillMaxWidth().height(7.dp))
            }
        } else repeat(3) {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                repeat(2) {
                    Column(Modifier.weight(1f).clip(RoundedCornerShape(20.dp)).background(C.raised).padding(12.dp), Arrangement.spacedBy(12.dp)) {
                        Bone(Modifier.fillMaxWidth().height(76.dp), RoundedCornerShape(12.dp))
                        Bone(Modifier.fillMaxWidth(0.6f).height(14.dp))
                        Bone(Modifier.fillMaxWidth().height(46.dp), RoundedCornerShape(14.dp))
                    }
                }
            }
        }
    }
}
