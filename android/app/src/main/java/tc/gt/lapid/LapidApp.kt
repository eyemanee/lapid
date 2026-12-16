package tc.gt.lapid

import android.app.Application
import java.util.Locale

object Config {
    const val SUPABASE_URL = "https://mdzgdmgrzfryyfwwgmzc.supabase.co"
    const val SUPABASE_KEY = "sb_publishable__vR4v0yKwFQ7JaOKTe4RdA_VzOfAdU5"

    // L'interface web (index.html du dépôt) est embarquée dans l'APK et servie sur cette origine https.
    const val ASSET_HOST = "appassets.androidplatform.net"
    const val START_URL = "https://appassets.androidplatform.net/web/index.html"
}

fun tr(fr: String, en: String): String = if (Locale.getDefault().language == "fr") fr else en

class LapidApp : Application() {
    companion object {
        @Volatile
        var foreground = false
    }

    override fun onCreate() {
        super.onCreate()
        Notifs.createChannels(this)
        Push.refresh(this)
    }
}
