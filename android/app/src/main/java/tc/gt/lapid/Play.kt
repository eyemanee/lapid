package tc.gt.lapid

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.util.Log
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Star
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.appupdate.AppUpdateOptions
import com.google.android.play.core.install.InstallStateUpdatedListener
import com.google.android.play.core.install.model.AppUpdateType
import com.google.android.play.core.install.model.InstallStatus
import com.google.android.play.core.install.model.UpdateAvailability
import com.google.android.play.core.review.ReviewManagerFactory

/** Mises à jour et avis Google Play. Sans effet quand l'app vient d'un APK installé à la main. */
object Play {
    var ready by mutableStateOf(false)
        private set

    val store: Boolean by lazy {
        val a = Vault.app
        try {
            val from = if (Build.VERSION.SDK_INT >= 30) a.packageManager.getInstallSourceInfo(a.packageName).installingPackageName
            else @Suppress("DEPRECATION") a.packageManager.getInstallerPackageName(a.packageName)
            from == "com.android.vending"
        } catch (e: Exception) {
            false
        }
    }

    private val updates by lazy {
        AppUpdateManagerFactory.create(Vault.app).also { m ->
            m.registerListener(InstallStateUpdatedListener { s -> if (s.installStatus() == InstallStatus.DOWNLOADED) ready = true })
        }
    }

    fun resume(a: Activity) {
        if (!store || Api.session == null || Rtc.active) return
        try {
            update(a)
            review(a)
        } catch (e: Exception) {
            Log.w(TAG, "Google Play", e)
        }
    }

    /** Google propose la mise à jour une fois par jour au maximum, et la télécharge pendant que l'app reste ouverte. */
    private fun update(a: Activity) {
        updates.appUpdateInfo.addOnSuccessListener { i ->
            if (i.installStatus() == InstallStatus.DOWNLOADED) ready = true
            else if (i.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE && i.isUpdateTypeAllowed(AppUpdateType.FLEXIBLE)) {
                val now = System.currentTimeMillis()
                if (now - Vault.prefs.getLong("updateAsked", 0) < 86_400_000L || a.isFinishing) return@addOnSuccessListener
                Vault.prefs.edit().putLong("updateAsked", now).apply()
                updates.startUpdateFlow(i, a, AppUpdateOptions.defaultOptions(AppUpdateType.FLEXIBLE))
            }
        }
    }

    fun install() {
        ready = false
        updates.completeUpdate()
    }

    /** Demande un avis après une vraie utilisation : 5 jours et 10 ouvertures. Google décide s'il affiche la fenêtre. */
    private fun review(a: Activity) {
        val p = Vault.prefs
        val now = System.currentTimeMillis()
        val first = p.getLong("firstUse", 0).takeIf { it > 0 } ?: now
        val last = p.getLong("lastUse", 0)
        val n = p.getInt("uses", 0) + if (now - last > 3_600_000L) 1 else 0
        p.edit().putLong("firstUse", first).putLong("lastUse", now).putInt("uses", n).apply()
        if (n < 10 || now - first < 5 * 86_400_000L || now - p.getLong("reviewAsked", 0) < 120 * 86_400_000L) return
        p.edit().putLong("reviewAsked", now).apply()
        val m = ReviewManagerFactory.create(a)
        m.requestReviewFlow().addOnSuccessListener { if (!a.isFinishing) m.launchReviewFlow(a, it) }
    }
}

@Composable
fun PlayRows() {
    val ctx = LocalContext.current
    if (Play.store) MenuRow(Icons.Rounded.Star, two("Noter Lapid sur Google Play", "Rate Lapid on Google Play")) {
        try {
            ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + ctx.packageName)).setPackage("com.android.vending"))
        } catch (e: Exception) {
            Lapid.say("Aucune app pour ouvrir ce lien")
        }
    }
    MenuRow(Icons.Rounded.Share, two("Inviter des amis", "Invite friends")) {
        val link = if (Play.store) "https://play.google.com/store/apps/details?id=" + ctx.packageName else "https://lapid.gt.tc"
        val me = Lapid.me
        val t = two("Rejoins-moi sur Lapid : ", "Join me on Lapid: ") + link + (me?.let { two("\nMon pseudo : ", "\nMy username: ") + it.name + "#" + it.tag } ?: "")
        ctx.startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null))
    }
}

@Composable
fun PlayHost() {
    if (!Play.ready || Rtc.active) return
    val shape = RoundedCornerShape(24.dp)
    Box(Modifier.fillMaxSize().statusBarsPadding().padding(16.dp), Alignment.TopCenter) {
        Row(
            Modifier.fillMaxWidth().clip(shape).background(C.high).border(1.dp, C.edge, shape).padding(start = 18.dp, end = 10.dp, top = 10.dp, bottom = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(two("La mise à jour est prête", "The update is ready"), Modifier.weight(1f).padding(end = 10.dp), fontWeight = FontWeight.SemiBold)
            Btn(two("Redémarrer", "Restart")) { Play.install() }
        }
    }
}
