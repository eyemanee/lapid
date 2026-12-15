package tc.gt.lapid

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.media.AudioAttributes
import android.media.RingtoneManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.graphics.drawable.IconCompat

object Notifs {
    const val CH_MSG = "messages"
    const val CH_SOCIAL = "social"
    const val CH_CALL = "calls_ring"
    const val CH_CALL_SILENT = "calls_silent"
    const val CH_ONGOING = "ongoing_call"
    const val ID_CALL = 4242
    const val ID_ONGOING = 4243
    const val ID_MISSED = 4244
    val ACCENT = 0xFFFF5A36.toInt()

    fun createChannels(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        val ring = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
        val ringAttrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        nm.createNotificationChannels(
            listOf(
                NotificationChannel(CH_MSG, ctx.getString(R.string.ch_messages), NotificationManager.IMPORTANCE_HIGH).apply {
                    enableLights(true)
                    lightColor = ACCENT
                },
                NotificationChannel(CH_SOCIAL, ctx.getString(R.string.ch_social), NotificationManager.IMPORTANCE_DEFAULT),
                NotificationChannel(CH_CALL, ctx.getString(R.string.ch_calls), NotificationManager.IMPORTANCE_HIGH).apply {
                    setSound(ring, ringAttrs)
                    enableVibration(true)
                    vibrationPattern = longArrayOf(0, 800, 600, 800)
                    lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                },
                NotificationChannel(CH_CALL_SILENT, ctx.getString(R.string.ch_calls_silent), NotificationManager.IMPORTANCE_HIGH).apply {
                    setSound(null, null)
                    enableVibration(false)
                },
                NotificationChannel(CH_ONGOING, ctx.getString(R.string.ch_ongoing), NotificationManager.IMPORTANCE_LOW).apply {
                    setShowBadge(false)
                }
            )
        )
    }

    fun post(ctx: Context, id: Int, n: Notification) {
        val m = NotificationManagerCompat.from(ctx)
        if (!m.areNotificationsEnabled()) return
        try {
            m.notify(id, n)
        } catch (_: SecurityException) {
        }
    }

    private fun openIntent(ctx: Context, req: Int, fill: (Intent) -> Unit): PendingIntent {
        val i = Intent(ctx, MainActivity::class.java)
            .setAction(MainActivity.ACTION_OPEN)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        fill(i)
        return PendingIntent.getActivity(ctx, req, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun person(d: Map<String, String>): Pair<Person, Bitmap> {
        val name = d["name"] ?: "Lapid"
        val bmp = Net.bitmap(d["avatar"]) ?: Net.initials(name)
        val p = Person.Builder().setName(name).setKey(d["from"]).setIcon(IconCompat.createWithBitmap(bmp)).build()
        return p to bmp
    }

    /** Message prive : le contenu est chiffre de bout en bout, la notification indique seulement qui ecrit. */
    fun message(ctx: Context, d: Map<String, String>) {
        val dm = d["dm"] ?: return
        val (p, bmp) = person(d)
        val count = Prefs.bump(ctx, "n_$dm")
        val text = when {
            count > 1 -> ctx.getString(R.string.new_messages, count)
            d["request"] == "true" -> ctx.getString(R.string.new_request)
            else -> ctx.getString(R.string.new_message)
        }
        val me = Person.Builder().setName(ctx.getString(R.string.you)).build()
        val n = NotificationCompat.Builder(ctx, CH_MSG)
            .setSmallIcon(R.drawable.ic_stat_lapid)
            .setColor(ACCENT)
            .setStyle(NotificationCompat.MessagingStyle(me).addMessage(text, System.currentTimeMillis(), p))
            .setLargeIcon(bmp)
            .setContentIntent(openIntent(ctx, dm.hashCode()) { it.putExtra("dm", dm) })
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setNumber(count)
            .build()
        post(ctx, dm.hashCode(), n)
    }

    fun social(ctx: Context, d: Map<String, String>) {
        val (_, bmp) = person(d)
        val id = ("f" + d["from"]).hashCode()
        val n = NotificationCompat.Builder(ctx, CH_SOCIAL)
            .setSmallIcon(R.drawable.ic_stat_lapid)
            .setColor(ACCENT)
            .setContentTitle(d["name"] ?: "Lapid")
            .setContentText(ctx.getString(if (d["type"] == "friend_ok") R.string.friend_ok else R.string.friend_request))
            .setLargeIcon(bmp)
            .setContentIntent(openIntent(ctx, id) { it.putExtra("view", "friends") })
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_SOCIAL)
            .build()
        post(ctx, id, n)
    }

    fun missed(ctx: Context, d: Map<String, String>) {
        val (_, bmp) = person(d)
        val n = NotificationCompat.Builder(ctx, CH_MSG)
            .setSmallIcon(R.drawable.ic_stat_lapid)
            .setColor(ACCENT)
            .setContentTitle(ctx.getString(R.string.missed_call))
            .setContentText(d["name"] ?: "Lapid")
            .setLargeIcon(bmp)
            .setContentIntent(openIntent(ctx, ID_MISSED) { it.putExtra("view", "friends") })
            .setAutoCancel(true)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .build()
        post(ctx, ID_MISSED, n)
    }

    fun clearConversation(ctx: Context, dm: String) {
        Prefs.clear(ctx, "n_$dm")
        NotificationManagerCompat.from(ctx).cancel(dm.hashCode())
    }

    fun clearMessages(ctx: Context) {
        Prefs.clearPrefix(ctx, "n_")
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        try {
            nm.activeNotifications
                .filter { it.notification.channelId == CH_MSG || it.notification.channelId == CH_SOCIAL }
                .forEach { nm.cancel(it.tag, it.id) }
        } catch (_: Exception) {
        }
    }
}
