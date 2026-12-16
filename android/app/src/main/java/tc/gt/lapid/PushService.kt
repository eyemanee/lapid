package tc.gt.lapid

import android.content.Context
import android.util.Log
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

/** Jeton Firebase de l'appareil, enregistré dans Supabase par la page (lapid_register_push). */
object Push {
    private const val PREFS = "lapid_push"

    fun token(ctx: Context): String =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("token", "") ?: ""

    fun save(ctx: Context, token: String) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("token", token).apply()
    }

    fun refresh(ctx: Context) {
        val app = ctx.applicationContext
        try {
            FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                if (task.isSuccessful) {
                    val t = task.result
                    if (!t.isNullOrEmpty()) {
                        save(app, t)
                        WebLink.poke()
                    }
                } else {
                    Log.w("Lapid", "Jeton push indisponible", task.exception)
                }
            }
        } catch (e: Exception) {
            Log.i("Lapid", "Firebase non configuré : notifications push désactivées")
        }
    }
}

class PushService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        Push.save(this, token)
        WebLink.poke()
    }

    override fun onMessageReceived(message: RemoteMessage) {
        val d = message.data
        when (d["type"]) {
            // Quand l'app est ouverte, la page gère déjà les appels et les messages en direct.
            "call" -> if (!LapidApp.foreground) Calls.incoming(this, d)
            "call_end" -> Calls.ended(this, d)
            "msg" -> if (!LapidApp.foreground) Notifs.message(this, d)
            "friend", "friend_ok" -> if (!LapidApp.foreground) Notifs.friend(this, d)
        }
    }
}
