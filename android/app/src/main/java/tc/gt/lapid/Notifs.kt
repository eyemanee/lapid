package tc.gt.lapid

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

object Notifs {
    const val CH_MSG = "lapid_messages"
    const val CH_SOCIAL = "lapid_social"
    const val CH_CALL = "lapid_calls"
    const val CH_CALL_SILENT = "lapid_calls_silent"
    const val CH_ONGOING = "lapid_ongoing"
    const val CH_MISSED = "lapid_missed"

    const val ID_CALL = 4201
    const val ID_ONGOING = 4202
    private const val ID_SUMMARY = 4200
    private const val ID_SIMPLE = 4203
    private const val ID_MISSED = 4204
    private const val GROUP_MSG = "lapid_msgs"
    private const val COUNTS = "lapid_counts"

    fun createChannels(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        val raw = ctx.resources.getIdentifier("lapid_ring", "raw", ctx.packageName)
        val ring: Uri = if (raw != 0) Uri.parse("android.resource://" + ctx.packageName + "/" + raw)
        else RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
        val ringAttrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        val msg = NotificationChannel(CH_MSG, tr("Messages privés", "Direct messages"), NotificationManager.IMPORTANCE_HIGH).apply {
            description = tr("Nouveaux messages et demandes de message", "New messages and message requests")
            enableLights(true)
            lightColor = Ui.ORANGE
        }
        val social = NotificationChannel(CH_SOCIAL, tr("Amis", "Friends"), NotificationManager.IMPORTANCE_DEFAULT)
        val call = NotificationChannel(CH_CALL, tr("Appels entrants", "Incoming calls"), NotificationManager.IMPORTANCE_HIGH).apply {
            setSound(ring, ringAttrs)
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 700, 500, 700, 500)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        val callSilent = NotificationChannel(CH_CALL_SILENT, tr("Appels en Ne pas déranger", "Calls in Do not disturb"), NotificationManager.IMPORTANCE_LOW)
        val ongoing = NotificationChannel(CH_ONGOING, tr("Appel en cours", "Ongoing call"), NotificationManager.IMPORTANCE_LOW)
        val missed = NotificationChannel(CH_MISSED, tr("Appels manqués", "Missed calls"), NotificationManager.IMPORTANCE_DEFAULT)
        nm.createNotificationChannels(listOf(msg, social, call, callSilent, ongoing, missed))
    }

    private fun canPost(ctx: Context) = Build.VERSION.SDK_INT < 33 ||
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission")
    fun post(ctx: Context, id: Int, n: Notification) {
        if (canPost(ctx)) NotificationManagerCompat.from(ctx).notify(id, n)
    }

    fun openIntent(ctx: Context, action: String, extras: Map<String, String>, req: Int): PendingIntent {
        val i = Intent(ctx, MainActivity::class.java)
            .setAction(action)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        extras.forEach { (k, v) -> i.putExtra(k, v) }
        return PendingIntent.getActivity(ctx, req, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    fun base(ctx: Context, channel: String): NotificationCompat.Builder =
        NotificationCompat.Builder(ctx, channel)
            .setSmallIcon(R.drawable.ic_notif)
            .setColor(Ui.ORANGE)

    /** Message privé : le contenu est chiffré de bout en bout, la notification ne l'affiche donc pas. */
    fun message(ctx: Context, d: Map<String, String>) {
        val dm = d["dm"] ?: return
        val name = d["name"]?.takeIf { it.isNotBlank() } ?: "Lapid"
        val prefs = ctx.getSharedPreferences(COUNTS, Context.MODE_PRIVATE)
        val n = prefs.getInt(dm, 0) + 1
        prefs.edit().putInt(dm, n).apply()
        val text = when {
            d["request"] == "true" -> tr("Nouvelle demande de message", "New message request")
            n == 1 -> tr("🔒 Nouveau message chiffré", "🔒 New encrypted message")
            else -> tr("🔒 $n nouveaux messages chiffrés", "🔒 $n new encrypted messages")
        }
        val notif = base(ctx, CH_MSG)
            .setContentTitle(name)
            .setContentText(text)
            .setLargeIcon(Net.bitmap(d["avatar"], Ui.px(ctx, 64f)))
            .setNumber(n)
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setGroup(GROUP_MSG)
            .setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_CHILDREN)
            .setContentIntent(openIntent(ctx, MainActivity.OPEN_DM, mapOf("dm" to dm), dm.hashCode()))
            .build()
        post(ctx, dm.hashCode(), notif)
        val summary = base(ctx, CH_MSG)
            .setContentTitle("Lapid")
            .setGroup(GROUP_MSG)
            .setGroupSummary(true)
            .setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_CHILDREN)
            .setAutoCancel(true)
            .build()
        post(ctx, ID_SUMMARY, summary)
    }

    fun clearMessages(ctx: Context) {
        val prefs = ctx.getSharedPreferences(COUNTS, Context.MODE_PRIVATE)
        val nm = NotificationManagerCompat.from(ctx)
        for (k in prefs.all.keys) nm.cancel(k.hashCode())
        nm.cancel(ID_SUMMARY)
        prefs.edit().clear().apply()
    }

    fun friend(ctx: Context, d: Map<String, String>) {
        val name = d["name"]?.takeIf { it.isNotBlank() } ?: "Lapid"
        val accepted = d["type"] == "friend_ok"
        val n = base(ctx, CH_SOCIAL)
            .setContentTitle(name)
            .setContentText(
                if (accepted) tr("a accepté ta demande d'ami", "accepted your friend request")
                else tr("t'a envoyé une demande d'ami", "sent you a friend request")
            )
            .setLargeIcon(Net.bitmap(d["avatar"], Ui.px(ctx, 64f)))
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_SOCIAL)
            .setContentIntent(openIntent(ctx, MainActivity.HOME, emptyMap(), 31))
            .build()
        post(ctx, ("friend:" + (d["from"] ?: name)).hashCode(), n)
    }

    fun missed(ctx: Context, name: String, dm: String?) {
        val open = if (dm != null) openIntent(ctx, MainActivity.OPEN_DM, mapOf("dm" to dm), 41)
        else openIntent(ctx, MainActivity.HOME, emptyMap(), 41)
        val n = base(ctx, CH_MISSED)
            .setContentTitle(tr("Appel manqué", "Missed call"))
            .setContentText(name)
            .setAutoCancel(true)
            .setContentIntent(open)
            .build()
        post(ctx, ID_MISSED, n)
    }

    /** Repli quand Firebase n'est pas configuré : notification locale envoyée par la page. */
    fun simple(ctx: Context, title: String, body: String) {
        val n = base(ctx, CH_MSG)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setContentIntent(openIntent(ctx, MainActivity.HOME, emptyMap(), 51))
            .build()
        post(ctx, ID_SIMPLE, n)
    }
}
