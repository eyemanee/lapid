package tc.gt.lapid

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlin.concurrent.thread

class CallActionReceiver : BroadcastReceiver() {
    companion object {
        const val DECLINE = "tc.gt.lapid.DECLINE"
        const val HANGUP = "tc.gt.lapid.HANGUP"
        const val MUTE = "tc.gt.lapid.MUTE"
    }

    override fun onReceive(ctx: Context, intent: Intent) {
        when (intent.action) {
            DECLINE -> {
                Calls.clearRinging(ctx)
                IncomingCallActivity.close()
                val invite = intent.getStringExtra("invite")
                val secret = intent.getStringExtra("secret")
                if (invite != null && secret != null) {
                    val pending = goAsync()
                    thread {
                        try {
                            Net.declineCall(invite, secret)
                        } finally {
                            pending.finish()
                        }
                    }
                }
            }
            HANGUP -> {
                val a = MainActivity.instance?.get()
                if (a != null) a.js("window.lapidNative&&lapidNative.hangup()") else CallService.stop(ctx)
            }
            MUTE -> MainActivity.instance?.get()?.js("window.lapidNative&&lapidNative.toggleMute()")
        }
    }
}
