package tc.gt.lapid

import android.app.Notification
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.graphics.drawable.IconCompat

/** Appels entrants recus par notification push (app fermee ou en arriere-plan). */
object Calls {
    @Volatile
    var ringingInvite: String? = null

    fun showIncoming(ctx: Context, d: Map<String, String>) {
        // App ouverte : l'interface Lapid affiche deja l'appel. Deja en appel : on ne derange pas.
        if (MainActivity.visible || CallService.active) return
        val invite = d["invite"] ?: return
        ringingInvite = invite
        val b = Bundle().apply { d.forEach { (k, v) -> putString(k, v) } }
        val name = d["name"] ?: "Lapid"
        val bmp = Net.bitmap(d["avatar"]) ?: Net.initials(name)
        val person = Person.Builder().setName(name).setIcon(IconCompat.createWithBitmap(bmp)).setImportant(true).build()
        val f = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val full = PendingIntent.getActivity(
            ctx, 1,
            Intent(ctx, IncomingCallActivity::class.java).putExtras(b)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION),
            f
        )
        val answer = PendingIntent.getActivity(
            ctx, 2,
            Intent(ctx, MainActivity::class.java).setAction(MainActivity.ACTION_ACCEPT).putExtras(b)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            f
        )
        val decline = PendingIntent.getBroadcast(
            ctx, 3,
            Intent(ctx, CallActionReceiver::class.java).setAction(CallActionReceiver.DECLINE).putExtras(b),
            f
        )
        val silent = d["silent"] == "true"
        val n = NotificationCompat.Builder(ctx, if (silent) Notifs.CH_CALL_SILENT else Notifs.CH_CALL)
            .setSmallIcon(R.drawable.ic_stat_lapid)
            .setColor(Notifs.ACCENT)
            .setContentTitle(name)
            .setContentText(ctx.getString(R.string.incoming_call))
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setTimeoutAfter(45_000)
            .setFullScreenIntent(full, true)
            .setContentIntent(full)
            .setStyle(NotificationCompat.CallStyle.forIncomingCall(person, decline, answer))
            .addPerson(person)
            .build()
        if (!silent) n.flags = n.flags or Notification.FLAG_INSISTENT
        Notifs.post(ctx, Notifs.ID_CALL, n)
    }

    fun ended(ctx: Context, d: Map<String, String>) {
        val invite = d["invite"]
        if (invite == null || invite != ringingInvite) return
        clearRinging(ctx)
        IncomingCallActivity.close()
        if (d["reason"] != "answered") Notifs.missed(ctx, d)
    }

    fun clearRinging(ctx: Context) {
        ringingInvite = null
        NotificationManagerCompat.from(ctx).cancel(Notifs.ID_CALL)
    }
}
