package tc.gt.lapid

import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.Person
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/** Garde l'appel actif quand l'app passe en arriere-plan : chrono, micro et raccrocher. */
class CallService : Service() {
    companion object {
        @Volatile
        var active = false

        fun update(ctx: Context, title: String, muted: Boolean, since: Long) {
            val i = Intent(ctx, CallService::class.java)
                .putExtra("title", title).putExtra("muted", muted).putExtra("since", since)
            try {
                ContextCompat.startForegroundService(ctx, i)
            } catch (_: Exception) {
            }
        }

        fun stop(ctx: Context) {
            if (active) ctx.stopService(Intent(ctx, CallService::class.java))
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        active = true
        val title = intent?.getStringExtra("title") ?: "Lapid"
        val muted = intent?.getBooleanExtra("muted", false) ?: false
        val since = intent?.getLongExtra("since", 0L)?.takeIf { it > 0 } ?: System.currentTimeMillis()
        val f = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val open = PendingIntent.getActivity(this, 10, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), f)
        val hang = PendingIntent.getBroadcast(this, 11, Intent(this, CallActionReceiver::class.java).setAction(CallActionReceiver.HANGUP), f)
        val mute = PendingIntent.getBroadcast(this, 12, Intent(this, CallActionReceiver::class.java).setAction(CallActionReceiver.MUTE), f)
        val person = Person.Builder().setName(title).setImportant(true).build()
        val n = NotificationCompat.Builder(this, Notifs.CH_ONGOING)
            .setSmallIcon(R.drawable.ic_stat_lapid)
            .setColor(Notifs.ACCENT)
            .setContentTitle(title)
            .setContentText(getString(if (muted) R.string.ongoing_muted else R.string.ongoing))
            .setContentIntent(open)
            .setOngoing(true)
            .setUsesChronometer(true)
            .setWhen(since)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setStyle(NotificationCompat.CallStyle.forOngoingCall(person, hang))
            .addAction(R.drawable.ic_mic, getString(if (muted) R.string.unmute else R.string.mute), mute)
            .build()
        try {
            ServiceCompat.startForeground(
                this, Notifs.ID_ONGOING, n,
                if (Build.VERSION.SDK_INT >= 30) ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE else 0
            )
        } catch (_: Exception) {
            stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        active = false
        super.onDestroy()
    }
}
