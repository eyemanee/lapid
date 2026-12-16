package tc.gt.lapid

import android.app.Activity
import android.app.Notification
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.graphics.drawable.IconCompat
import java.lang.ref.WeakReference

/** Appels entrants reçus par notification push (app fermée ou en arrière-plan). */
object Calls {
    val KEYS = listOf("invite", "secret", "from", "dm", "peer", "name", "avatar")

    @Volatile
    var current: Map<String, String>? = null

    @Volatile
    var screen: WeakReference<Activity>? = null

    private val main = Handler(Looper.getMainLooper())

    fun closeScreen() {
        main.post {
            screen?.get()?.finish()
            screen = null
        }
    }

    fun incoming(ctx: Context, d: Map<String, String>) {
        val invite = d["invite"] ?: return
        val call = d.filterKeys { it in KEYS }
        current = call
        val name = d["name"]?.takeIf { it.isNotBlank() } ?: "Lapid"
        val silent = d["silent"] == "true"
        val avatar = Net.bitmap(d["avatar"], Ui.px(ctx, 96f))
        val person = Person.Builder().setName(name).setImportant(true).apply {
            if (avatar != null) setIcon(IconCompat.createWithBitmap(avatar))
        }.build()
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val accept = Notifs.openIntent(ctx, MainActivity.ACCEPT, call, 11)
        val decline = PendingIntent.getBroadcast(
            ctx, 12,
            Intent(ctx, CallActionReceiver::class.java)
                .setAction(CallActionReceiver.DECLINE)
                .putExtra("invite", invite)
                .putExtra("secret", d["secret"] ?: ""),
            flags
        )
        val screenIntent = Intent(ctx, IncomingCallActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
        call.forEach { (k, v) -> screenIntent.putExtra(k, v) }
        val full = PendingIntent.getActivity(ctx, 13, screenIntent, flags)

        val b = Notifs.base(ctx, if (silent) Notifs.CH_CALL_SILENT else Notifs.CH_CALL)
            .setContentTitle(name)
            .setContentText(tr("Appel entrant sur Lapid", "Incoming call on Lapid"))
            .setLargeIcon(avatar)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setTimeoutAfter(45_000)
            .setContentIntent(full)
        if (silent) {
            // Ne pas déranger : pas de sonnerie ni d'écran plein.
            b.setPriority(NotificationCompat.PRIORITY_LOW)
                .addAction(0, tr("Refuser", "Decline"), decline)
                .addAction(0, tr("Accepter", "Accept"), accept)
        } else {
            b.setPriority(NotificationCompat.PRIORITY_MAX)
                .setFullScreenIntent(full, true)
                .setStyle(NotificationCompat.CallStyle.forIncomingCall(person, decline, accept))
        }
        val n = b.build()
        if (!silent) n.flags = n.flags or Notification.FLAG_INSISTENT
        Notifs.post(ctx, Notifs.ID_CALL, n)
        main.postDelayed({
            if (current?.get("invite") == invite) {
                current = null
                closeScreen()
            }
        }, 45_000)
    }

    fun ended(ctx: Context, d: Map<String, String>) {
        val cur = current
        val inv = d["invite"]
        if (cur != null && inv != null && cur["invite"] != inv) return
        current = null
        NotificationManagerCompat.from(ctx).cancel(Notifs.ID_CALL)
        closeScreen()
        if (cur != null && d["reason"] == "cancelled") {
            Notifs.missed(ctx, d["name"] ?: cur["name"] ?: "Lapid", cur["dm"])
        }
    }
}
