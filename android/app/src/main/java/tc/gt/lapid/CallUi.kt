package tc.gt.lapid

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.StartOffset
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ScreenShare
import androidx.compose.material.icons.automirrored.rounded.StopScreenShare
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Call
import androidx.compose.material.icons.rounded.CallEnd
import androidx.compose.material.icons.rounded.Cameraswitch
import androidx.compose.material.icons.rounded.HeadsetOff
import androidx.compose.material.icons.rounded.Headset
import androidx.compose.material.icons.rounded.Hearing
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.MicOff
import androidx.compose.material.icons.rounded.Videocam
import androidx.compose.material.icons.rounded.VideocamOff
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.delay
import org.webrtc.RendererCommon
import org.webrtc.SurfaceViewRenderer
import org.webrtc.VideoTrack

private val callBg = Brush.verticalGradient(listOf(Color(0xFF33251D), Color(0xFF0E0D0C)))

@Composable
fun Elapsed(since: Long): String {
    var n by remember { mutableIntStateOf(0) }
    LaunchedEffect(since) { while (since > 0) { n = ((System.currentTimeMillis() - since) / 1000).toInt(); delay(500) } }
    return clock(n)
}

@Composable
private fun Waves() {
    val t = rememberInfiniteTransition(label = "ondes")
    repeat(3) { i ->
        val v by t.animateFloat(0f, 1f, infiniteRepeatable(tween(2700, easing = LinearEasing), initialStartOffset = StartOffset(i * 900)), label = "onde")
        Box(Modifier.size(140.dp).graphicsLayer { scaleX = 1f + v * 1.1f; scaleY = 1f + v * 1.1f; alpha = (1f - v) * 0.5f }.border(2.dp, C.flame, CircleShape))
    }
}

@Composable
private fun Round(icon: ImageVector, label: String, bg: Color = Color(0x29FFFFFF), size: Int = 58, tint: Color = Color.White, onClick: () -> Unit) {
    Box(Modifier.size(size.dp).clip(CircleShape).background(bg).clickable { onClick() }, Alignment.Center) { Icon(icon, label, Modifier.size((size * 0.45f).dp), tint = tint) }
}

/** Appel entrant : le même écran dans l'app et par-dessus l'écran verrouillé. */
@Composable
fun IncomingScreen(r: Rtc.Ring, accept: () -> Unit, decline: () -> Unit) = OnDark { Incoming(r, accept, decline) }

@Composable
private fun Incoming(r: Rtc.Ring, accept: () -> Unit, decline: () -> Unit) {
    Column(Modifier.fillMaxSize().background(callBg).clickable(enabled = false) {}.systemBarsPadding().padding(28.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Spacer(Modifier.height(20.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            Logo(22.dp)
            Spacer(Modifier.width(8.dp))
            Text("Appel Lapid entrant", color = Color(0xFFFFC7A1), fontWeight = FontWeight.SemiBold)
        }
        Spacer(Modifier.weight(1f))
        Box(Modifier.size(300.dp), Alignment.Center) {
            Waves()
            Pic(r.avatar, r.name, 140.dp)
        }
        H(r.name, 38, color = Color.White, max = 2)
        Spacer(Modifier.weight(1.4f))
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceEvenly) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Round(Icons.Rounded.CallEnd, "Refuser", C.bad, 76, onClick = decline)
                Text("Refuser", Modifier.padding(top = 10.dp), fontWeight = FontWeight.SemiBold)
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Round(Icons.Rounded.Call, "Accepter", C.ok, 76, onClick = accept)
                Text("Accepter", Modifier.padding(top = 10.dp), fontWeight = FontWeight.SemiBold)
            }
        }
        Spacer(Modifier.height(24.dp))
    }
}

@Composable
private fun Video(track: VideoTrack, mirror: Boolean, fit: Boolean, modifier: Modifier) {
    key(track) {
        var view by remember { mutableStateOf<SurfaceViewRenderer?>(null) }
        AndroidView(
            { ctx ->
                SurfaceViewRenderer(ctx).also {
                    it.init(Rtc.egl.eglBaseContext, null)
                    it.setEnableHardwareScaler(true)
                    view = it
                }
            }, modifier,
            update = {
                it.setMirror(mirror)
                it.setScalingType(if (fit) RendererCommon.ScalingType.SCALE_ASPECT_FIT else RendererCommon.ScalingType.SCALE_ASPECT_FILL)
            },
        )
        DisposableEffect(view) {
            val v = view
            if (v != null) try { track.addSink(v) } catch (e: Exception) { Lapid.say(null) }
            onDispose {
                if (v != null) {
                    try { track.removeSink(v) } catch (e: Exception) { android.util.Log.w(TAG, "vidéo", e) }
                    v.release()
                }
            }
        }
    }
}

@Composable
private fun Tile(uid: String, modifier: Modifier) {
    val on = Rtc.speaking[uid] == true
    val p = Lapid.prof(uid)
    val v = Rtc.voice
    val st = v?.let { Rtc.people[it.id]?.get(uid) }
    val muted = if (uid == Api.uid) Rtc.muted || Rtc.deaf else st?.optBoolean("muted") == true || st?.optBoolean("deaf") == true
    val track = Rtc.videos["$uid:cam"]
    val shape = RoundedCornerShape(24.dp)
    Box(modifier.clip(shape).background(hex(p.accent)?.copy(alpha = 0.28f) ?: Color(0x1FFFFFFF)).border(3.dp, if (on) Color(0xFF5CC98F) else Color.Transparent, shape), Alignment.Center) {
        if (track != null) Video(track, uid == Api.uid && Rtc.frontCam, false, Modifier.fillMaxSize().padding(3.dp)) else Avatar(uid, 84.dp)
        Row(Modifier.align(Alignment.BottomStart).padding(12.dp).clip(CircleShape).background(Color(0x99000000)).padding(10.dp, 4.dp), verticalAlignment = Alignment.CenterVertically) {
            if (muted) {
                Icon(Icons.Rounded.MicOff, "Micro coupé", Modifier.size(15.dp), tint = Color(0xFFFF7A7C))
                Spacer(Modifier.width(5.dp))
            }
            Text(p.shown, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

/** Écran d'appel : privé ou salon vocal. */
@Composable
fun CallScreen(minimize: () -> Unit) = OnDark { Calling(minimize) }

@Composable
private fun Calling(minimize: () -> Unit) {
    val v = Rtc.voice
    val other = Rtc.other
    val ctx = LocalContext.current
    val cast = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val d = r.data
        if (r.resultCode == Activity.RESULT_OK && d != null) Rtc.startScreen(d)
    }
    Column(Modifier.fillMaxSize().background(callBg).clickable(enabled = false) {}.systemBarsPadding(), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.fillMaxWidth().padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            IconBtn(Icons.Rounded.KeyboardArrowDown, "Réduire", tint = Color.White, size = 30.dp, onClick = minimize)
            Column(Modifier.weight(1f).padding(horizontal = 6.dp)) {
                H(v?.name ?: other?.let { Lapid.prof(it).shown } ?: "Appel", 20, color = Color.White, max = 1)
                Text(
                    when {
                        Rtc.phase == Rtc.Phase.OUT -> "Ça sonne…"
                        Rtc.phase == Rtc.Phase.LINKING -> "Connexion…"
                        else -> Elapsed(Rtc.since)
                    }, color = Color(0xFFFFC7A1), fontSize = 13.sp,
                )
            }
            if (Rtc.camOn) IconBtn(Icons.Rounded.Cameraswitch, "Changer de caméra", tint = Color.White) { Rtc.flipCam() }
        }
        val screen = Rtc.videos.keys.firstOrNull { it.endsWith(":screen") && !it.startsWith(Api.uid) }
        Column(Modifier.weight(1f).fillMaxWidth().padding(12.dp), Arrangement.spacedBy(10.dp), Alignment.CenterHorizontally) {
            if (screen != null) {
                Box(Modifier.weight(2f).fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(Color.Black)) {
                    Video(Rtc.videos.getValue(screen), false, true, Modifier.fillMaxSize())
                    Text("Écran de " + Lapid.prof(screen.substringBefore(":")).shown, Modifier.padding(12.dp).clip(CircleShape).background(Color(0x99000000)).padding(10.dp, 4.dp), fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                }
            }
            if (v == null && Rtc.phase != Rtc.Phase.ON && other != null) {
                Box(Modifier.weight(1f), Alignment.Center) {
                    Waves()
                    Avatar(other, 140.dp)
                }
            } else {
                val l = if (v != null) (Rtc.people[v.id]?.keys ?: emptySet()).let { if (Api.uid in it) it.toList() else it + Api.uid } else listOfNotNull(other, Api.uid)
                val cols = if (l.size <= 2) 1 else 2
                l.toList().chunked(cols).forEach { row ->
                    Row(Modifier.weight(1f).fillMaxWidth(), Arrangement.spacedBy(10.dp)) { row.forEach { u -> key(u) { Tile(u, Modifier.weight(1f).fillMaxHeight()) } } }
                }
            }
        }
        val lit = Color.White
        val dark = Color(0xFF16100F)
        Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp), Arrangement.SpaceEvenly) {
            Round(if (Rtc.muted) Icons.Rounded.MicOff else Icons.Rounded.Mic, "Micro", if (Rtc.muted) lit else Color(0x29FFFFFF), tint = if (Rtc.muted) dark else lit) { Rtc.toggleMute() }
            Round(if (Rtc.deaf) Icons.Rounded.HeadsetOff else Icons.Rounded.Headset, "Sourdine", if (Rtc.deaf) lit else Color(0x29FFFFFF), tint = if (Rtc.deaf) dark else lit) { Rtc.toggleDeaf() }
            Round(if (Rtc.speaker) Icons.AutoMirrored.Rounded.VolumeUp else Icons.Rounded.Hearing, "Haut-parleur", if (Rtc.speaker) lit else Color(0x29FFFFFF), tint = if (Rtc.speaker) dark else lit) { Rtc.chooseSpeaker(!Rtc.speaker) }
            Round(if (Rtc.camOn) Icons.Rounded.Videocam else Icons.Rounded.VideocamOff, "Caméra", if (Rtc.camOn) lit else Color(0x29FFFFFF), tint = if (Rtc.camOn) dark else lit) {
                MainActivity.need(Manifest.permission.CAMERA) { if (it) Rtc.toggleCam() else Lapid.say("Autorise la caméra dans les réglages du téléphone") }
            }
            Round(if (Rtc.screenOn) Icons.AutoMirrored.Rounded.StopScreenShare else Icons.AutoMirrored.Rounded.ScreenShare, "Partager l'écran", if (Rtc.screenOn) lit else Color(0x29FFFFFF), tint = if (Rtc.screenOn) dark else lit) {
                if (Rtc.screenOn) Rtc.stopScreen()
                else if (Rtc.live) cast.launch(ctx.getSystemService(MediaProjectionManager::class.java).createScreenCaptureIntent())
            }
        }
        Spacer(Modifier.height(18.dp))
        Row(Modifier, Arrangement.spacedBy(28.dp), Alignment.CenterVertically) {
            SoundButton()
            Round(Icons.Rounded.CallEnd, "Raccrocher", C.bad, 70) { Rtc.hang() }
            Spacer(Modifier.size(58.dp))
        }
        Spacer(Modifier.height(18.dp))
    }
}

class IncomingCallActivity : ComponentActivity() {
    override fun onCreate(b: Bundle?) {
        enableEdgeToEdge(SystemBarStyle.dark(0), SystemBarStyle.dark(0))
        super.onCreate(b)
        val r = with(Notifs) { ringOf(intent) }
        if (r == null || Rtc.phase != Rtc.Phase.IN) {
            finish()
            return
        }
        setContent {
            LapidTheme {
                LaunchedEffect(Rtc.phase) { if (Rtc.phase != Rtc.Phase.IN) finish() }
                IncomingScreen(Rtc.ring ?: r, {
                    val i = Intent(this, MainActivity::class.java).setAction("accept").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                    startActivity(with(Notifs) { i.putRing(Rtc.ring ?: r) })
                    finish()
                }, {
                    Rtc.decline(Rtc.ring ?: r)
                    finish()
                })
            }
        }
    }
}
