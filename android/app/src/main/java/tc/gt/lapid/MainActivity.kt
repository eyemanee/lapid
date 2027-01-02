package tc.gt.lapid

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay

enum class Tab { HOME, FRIENDS, SHOP, ME }

object Nav {
    var tab by mutableStateOf(Tab.HOME)
    var server by mutableStateOf<String?>(null)
    var call by mutableStateOf(false)
    var profile by mutableStateOf<String?>(null)
    var unlock by mutableStateOf(false)
    var page by mutableStateOf<String?>(null)

    fun back() = Lapid.closeChat()

    fun dm(uid: String) = Lapid.act {
        val t = Lapid.dmWith(uid)
        profile = null
 Lapid.openChat(t)
    }
}

class MainActivity : ComponentActivity() {
    companion object {
        private var current: MainActivity? = null

        /** Demande une autorisation Android si elle manque, puis répond. */
 fun need(vararg perms: String, then: (Boolean) -> Unit) {
     val a = current ?: return then(false)
     if (perms.all { a.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }) return then(true)
     a.pending = then
            a.ask.launch(arrayOf(*perms))
        }
    }

    private var pending: ((Boolean) -> Unit)? = null
    private val ask = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { r ->
        val p = pending
        pending = null
        p?.invoke(r.values.all { it })
    }

    override fun onCreate(b: Bundle?) {
        // Barres système transparentes : le fond de l'app continue derrière l'heure et la batterie.
 enableEdgeToEdge(SystemBarStyle.dark(0), SystemBarStyle.dark(0))
        super.onCreate(b)
        if (Build.VERSION.SDK_INT >= 29) window.isNavigationBarContrastEnforced = false
        current = this
        Lapid.start()
 setContent { LapidTheme { Root(::overLock) } }
 if (b == null) handle(intent)
    }

    private fun overLock(on: Boolean) {
        if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(on)
    }

    override fun onNewIntent(intent: Intent) {
 super.onNewIntent(intent)
 setIntent(intent)
        handle(intent)
    }

    override fun onResume() {
 super.onResume()
        Status.front = true
        Play.resume(this)
        current = this
    }

    override fun onPause() {
        super.onPause()
        Status.front = false
    }

    override fun onDestroy() {
 if (current === this) current = null
        super.onDestroy()
    }

    private fun handle(i: Intent) {
 if (Api.session == null) return
        when (i.action) {
     "accept" -> {
  val r = Notifs.ringOf(i) ?: return
         overLock(true)
  need(Manifest.permission.RECORD_AUDIO) { ok ->
      if (ok) {
          Nav.call = true
          Rtc.accept(r)
      } else {
   Lapid.say("Autorise le micro pour répondre aux appels")
   Rtc.decline(r)
      }
  }
     }
     "dm" -> i.getStringExtra("uid")?.let { u ->
         appScopeWhenReady { Nav.dm(u) }
     }
     "channel" -> {
                val id = i.getStringExtra("conv") ?: return
                val server = i.getStringExtra("server") ?: return
                appScopeWhenReady {
                    Nav.page = null
                    Nav.tab = Tab.HOME
                    Nav.server = server
                    Lapid.openChat(Target(id, server, null))
                }
            }
            "friends" -> Nav.tab = Tab.FRIENDS
     "call" -> Nav.call = Rtc.active
        }
    }

    private fun appScopeWhenReady(f: () -> Unit) {
        Lapid.act {
     var n = 0
     while (!Lapid.started && n++ < 100) delay(200)
     if (Lapid.started) f()
        }
    }
}

@Composable
private fun Root(overLock: (Boolean) -> Unit) {
    Box(Modifier.fillMaxSize().background(C.base)) {
        when {
     Api.session == null -> LoginScreen()
     Lapid.started -> App()
     else -> {}
        }
        AnimatedVisibility(Api.session != null && !Lapid.started, enter = fadeIn(tween(0)), exit = fadeOut(tween(280))) { LoadingScreen() }
        LaunchedEffect(Rtc.active) {
     if (!Rtc.active) {
         Nav.call = false
  overLock(false)
     }
 }
        val solid = Modifier.fillMaxSize().pointerInput(Unit) { detectTapGestures { } }
        AnimatedVisibility(Rtc.active && Rtc.phase != Rtc.Phase.IN && Nav.call, enter = slideInVertically(tween(320)) { it }, exit = slideOutVertically(tween(260)) { it }) {
            BackHandler { Nav.call = false }
     Box(solid) { CallScreen { Nav.call = false } }
        }
 val r = Rtc.ring
        if (Rtc.phase == Rtc.Phase.IN && r != null) Box(solid) {
     IncomingScreen(r, {
  MainActivity.need(Manifest.permission.RECORD_AUDIO) { ok ->
      if (ok) {
          Nav.call = true
   Rtc.accept(r)
      } else Lapid.say("Autorise le micro pour répondre")
         }
     }, { Rtc.decline(r) })
        }
        StatusHost()
        LimitHost()
        PlayHost()
        Toast()
    }
}

@Composable
private fun Toast() {
    val t = Lapid.toast
    var shown by remember { mutableStateOf("") }
    LaunchedEffect(t) {
        if (t != null) {
     shown = t
     delay(3500)
            if (Lapid.toast == t) Lapid.say(null)
        }
    }
    Box(Modifier.fillMaxSize().statusBarsPadding().padding(16.dp), Alignment.TopCenter) {
 AnimatedVisibility(t != null, enter = slideInVertically { -it } + fadeIn(), exit = slideOutVertically { -it } + fadeOut()) {
            Text(shown, Modifier.clip(RoundedCornerShape(16.dp)).background(C.high).padding(18.dp, 12.dp), fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun App() {
    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= 33) MainActivity.need(Manifest.permission.POST_NOTIFICATIONS) {}
        if (!E2E.ready) Nav.unlock = true
    }
    Tabs()
    SearchHost()
    val c = Lapid.chat
    var last by remember { mutableStateOf(c) }
    if (c != null) last = c
    AnimatedVisibility(c != null, enter = slideInHorizontally(tween(260)) { it }, exit = slideOutHorizontally(tween(220)) { it }) {
        BackHandler { Nav.back() }
        Box(Modifier.fillMaxSize().pointerInput(Unit) { detectTapGestures { } }) { last?.let { ChatScreen(it) } }
    }
    PageHost()
    Nav.profile?.let { u -> ProfileSheet(u) { Nav.profile = null } }
    ReportHost()
    if (Nav.unlock && !E2E.ready) UnlockSheet { Nav.unlock = false }
}
