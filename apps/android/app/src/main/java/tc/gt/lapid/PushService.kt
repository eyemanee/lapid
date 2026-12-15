package tc.gt.lapid

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class PushService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        Prefs.setToken(this, token)
        MainActivity.instance?.get()?.pushTokenChanged(token)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        val d = message.data
        when (d["type"]) {
            "call" -> Calls.showIncoming(this, d)
            "call_end" -> Calls.ended(this, d)
            "msg" -> if (!MainActivity.visible) Notifs.message(this, d)
            "friend", "friend_ok" -> if (!MainActivity.visible) Notifs.social(this, d)
        }
    }
}
