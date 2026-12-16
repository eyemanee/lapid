package tc.gt.lapid

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationManagerCompat
import org.json.JSONObject

class CallActionReceiver : BroadcastReceiver() {
    companion object {
        const val DECLINE = "tc.gt.lapid.DECLINE"
        const val HANGUP = "tc.gt.lapid.HANGUP"
    }

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            DECLINE -> {
                Calls.current = null
                NotificationManagerCompat.from(context).cancel(Notifs.ID_CALL)
                Calls.closeScreen()
                val invite = intent.getStringExtra("invite") ?: return
                val secret = intent.getStringExtra("secret") ?: ""
                val pending = goAsync()
                Thread {
                    try {
                        Net.decline(invite, secret)
                    } finally {
                        pending.finish()
                    }
                }.start()
            }
            HANGUP -> {
                if (WebLink.alive()) WebLink.post(JSONObject().put("action", "hangup").toString())
                else CallService.stop(context)
            }
        }
    }
}
