package tc.gt.lapid

import android.Manifest
import android.app.Activity
import android.app.Application
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Shader
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.Person
import androidx.core.app.RemoteInput
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.core.graphics.drawable.IconCompat
import coil.ImageLoader
import coil.ImageLoaderFactory
import coil.decode.GifDecoder
import coil.decode.ImageDecoderDecoder
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeoutOrNull

class LapidApp : Application(), ImageLoaderFactory {
    companion object {
        var foreground = false
            private set
    }

    private var visible = 0
    private var sleep: Job? = null

    override fun onCreate() {
        super.onCreate()
        Vault.init(this)
        Lang.init()
        Api.restore()
        Notifs.channels()
        registerActivityLifecycleCallbacks(object : ActivityLifecycleCallbacks {
            override fun onActivityStarted(a: Activity) {
                if (visible++ == 0) {
                    foreground = true
                    val slept = sleep?.isCompleted == true
                    sleep?.cancel()
                    if (Lapid.started && slept) {
                        RT.connect()
                        Lapid.act { Lapid.resync() }
                    }
                    Lapid.chat?.let {
                        Lapid.unread.remove(it.t.id)
                        Notifs.cancelMessage(it.t.id)
                    }
                }
            }
            override fun onActivityStopped(a: Activity) {
                if (--visible == 0) {
                    foreground = false
                    // En arrière-plan, les notifications push prennent le relais du temps réel.
                    sleep = appScope.launch {
                        delay(60_000)
                        while (Rtc.active) delay(10_000)
                        RT.disconnect()
                    }
                }
            }
            override fun onActivityCreated(a: Activity, b: Bundle?) {}
            override fun onActivityResumed(a: Activity) {}
            override fun onActivityPaused(a: Activity) {}
            override fun onActivitySaveInstanceState(a: Activity, b: Bundle) {}
            override fun onActivityDestroyed(a: Activity) {}
        })
    }

    override fun newImageLoader(): ImageLoader = ImageLoader.Builder(this).crossfade(true)
        .components { if (Build.VERSION.SDK_INT >= 28) add(ImageDecoderDecoder.Factory()) else add(GifDecoder.Factory()) }
        .build()
}

object Notifs {
    private const val CALLS = "lapid_appels_v2"
    private const val CALLS_SILENT = "lapid_appels_silencieux"
    private const val MSGS = "lapid_messages_v2"
    private const val SERVERS = "lapid_serveurs"
    private const val SOCIAL = "lapid_amis"
    const val ONGOING = "lapid_en_cours"
    private const val CALL_ID = 71
    const val ONGOING_ID = 72

    private val app get() = Vault.app
    private val nm get() = app.getSystemService(NotificationManager::class.java)

    fun channels() {
        val ring = Uri.parse("${ContentResolver.SCHEME_ANDROID_RESOURCE}://${app.packageName}/${R.raw.lapid_ring}")
        nm.createNotificationChannels(
            listOf(
                NotificationChannel(CALLS, tr("Appels entrants"), NotificationManager.IMPORTANCE_HIGH).apply {
                    setSound(ring, AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                    enableVibration(true)
                    vibrationPattern = longArrayOf(0, 700, 500, 700, 1200)
                    lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                },
                NotificationChannel(CALLS_SILENT, tr("Appels en Ne pas déranger"), NotificationManager.IMPORTANCE_LOW),
                NotificationChannel(MSGS, tr("Messages privés"), NotificationManager.IMPORTANCE_HIGH),
                NotificationChannel(SERVERS, tr("Messages de serveur"), NotificationManager.IMPORTANCE_HIGH),
                NotificationChannel(SOCIAL, tr("Amis et appels manqués"), NotificationManager.IMPORTANCE_DEFAULT),
                NotificationChannel(ONGOING, tr("Appel en cours"), NotificationManager.IMPORTANCE_LOW),
            ),
        )
    }

    private fun show(tag: String?, id: Int, n: Notification) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(app, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        nm.notify(tag, id, n)
    }

    private const val FIXED = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

    fun main(action: String, code: Int, fill: Intent.() -> Unit = {}): PendingIntent = PendingIntent.getActivity(
        app, code,
        Intent(app, MainActivity::class.java).setAction(action).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP).apply(fill), FIXED,
    )

    fun Intent.putRing(r: Rtc.Ring): Intent = putExtra("from", r.from).putExtra("peer", r.peer).putExtra("dm", r.dm)
        .putExtra("invite", r.invite).putExtra("secret", r.secret).putExtra("name", r.name).putExtra("avatar", r.avatar)

    fun ringOf(i: Intent): Rtc.Ring? {
        val from = i.getStringExtra("from") ?: return null
        // La sonnerie en mémoire peut avoir reçu entre-temps l'identifiant d'invitation.
        Rtc.ring?.let { if (it.from == from) return it }
        return Rtc.Ring(from, i.getStringExtra("peer") ?: "", i.getStringExtra("dm") ?: "", i.getStringExtra("invite"), i.getStringExtra("secret"), i.getStringExtra("name") ?: "Lapid", i.getStringExtra("avatar"))
    }

    private suspend fun avatar(url: String?): Bitmap? {
        if (url.isNullOrEmpty() || !url.startsWith("https")) return null
        return try {
            withTimeoutOrNull(2500) {
                val (code, raw) = Api.bytes("GET", url, null)
                val src = if (code == 200) BitmapFactory.decodeByteArray(raw, 0, raw.size) else null
                src?.let { round(it) }
            }
        } catch (e: Exception) {
            null
        }
    }

    private fun round(b: Bitmap): Bitmap {
        val s = 192
        val m = minOf(b.width, b.height)
        val sq = Bitmap.createScaledBitmap(Bitmap.createBitmap(b, (b.width - m) / 2, (b.height - m) / 2, m, m), s, s, true)
        val out = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = BitmapShader(sq, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) }
        Canvas(out).drawCircle(s / 2f, s / 2f, s / 2f, p)
        return out
    }

    private fun person(name: String, id: String, pic: Bitmap?) =
        Person.Builder().setName(name.ifEmpty { "Lapid" }).setKey(id).setImportant(true).apply { if (pic != null) setIcon(IconCompat.createWithBitmap(pic)) }.build()

    private fun builder(channel: String) = NotificationCompat.Builder(app, channel).setSmallIcon(R.drawable.ic_notif).setColor(0xFFFF7900.toInt())

    fun incoming(r: Rtc.Ring, silent: Boolean) {
        appScope.launch {
            // L'appel s'affiche tout de suite ; la photo est ajoutée ensuite, sans relancer la sonnerie.
            ringing(r, silent, null, false)
            avatar(r.avatar)?.let { ringing(r, silent, it, true) }
        }
    }

    private fun ringing(r: Rtc.Ring, silent: Boolean, pic: Bitmap?, again: Boolean) {
        run {
            if (Rtc.phase != Rtc.Phase.IN || Rtc.ring?.from != r.from) return
            val full = PendingIntent.getActivity(app, 1, Intent(app, IncomingCallActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putRing(r), FIXED)
            val no = PendingIntent.getBroadcast(app, 2, Intent(app, ActionReceiver::class.java).setAction("decline").putRing(r), FIXED)
            val yes = main("accept", 3) { putRing(r) }
            val n = builder(if (silent) CALLS_SILENT else CALLS)
                .setContentTitle(r.name).setContentText(tr("Appel Lapid entrant"))
                .setCategory(NotificationCompat.CATEGORY_CALL).setPriority(NotificationCompat.PRIORITY_MAX)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true).setAutoCancel(false).setTimeoutAfter(50_000).setOnlyAlertOnce(again)
                .setContentIntent(full).setFullScreenIntent(full, !silent)
                .setStyle(NotificationCompat.CallStyle.forIncomingCall(person(r.name, r.from, pic), no, yes))
                .build()
            if (!silent) n.flags = n.flags or Notification.FLAG_INSISTENT
            show(null, CALL_ID, n)
        }
    }

    fun cancelCall() = nm.cancel(CALL_ID)
    fun cancelMessage(conv: String) = nm.cancel(conv, 1)
    fun clearAll() = nm.cancelAll()

    fun missed(name: String, from: String) {
        show("miss$from", 2, builder(SOCIAL).setContentTitle(tr("Appel manqué")).setContentText(name).setCategory(NotificationCompat.CATEGORY_MISSED_CALL)
            .setAutoCancel(true).setContentIntent(main("dm", from.hashCode()) { putExtra("uid", from) }).build())
    }

    fun social(title: String, text: String, from: String) {
        show("ami$from", 3, builder(SOCIAL).setContentTitle(tr(title)).setContentText(tr(text)).setAutoCancel(true).setContentIntent(main("friends", 5)).build())
    }

    suspend fun message(conv: String, from: String, name: String, pic: String?, text: String, reply: Boolean, server: String? = null, title: String? = null) {
        val who = person(name, from, avatar(pic))
        val old = nm.activeNotifications.firstOrNull { it.tag == conv }?.notification
        val style = old?.let { NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(it) }
            ?: NotificationCompat.MessagingStyle(Person.Builder().setName(tr("Moi")).build())
        style.addMessage(text, System.currentTimeMillis(), who)
        if (title != null) style.setConversationTitle(title).setGroupConversation(true)
        val b = builder(if (server != null) SERVERS else MSGS).setStyle(style).setCategory(NotificationCompat.CATEGORY_MESSAGE).setAutoCancel(true)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setContentIntent(main(if (server != null) "channel" else "dm", conv.hashCode()) { putExtra("uid", from).putExtra("conv", conv).putExtra("server", server) })
        if (reply) {
            val i = Intent(app, ActionReceiver::class.java).setAction("reply").putExtra("conv", conv).putExtra("uid", from).putExtra("server", server)
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
            val pi = PendingIntent.getBroadcast(app, conv.hashCode(), i, flags)
            b.addAction(
                NotificationCompat.Action.Builder(R.drawable.ic_notif, tr("Répondre"), pi)
                    .addRemoteInput(RemoteInput.Builder("text").setLabel(tr("Répondre")).build())
                    .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY).setShowsUserInterface(false).build(),
            )
        }
        show(conv, 1, b.build())
    }

    fun ongoing(): Notification {
        val v = Rtc.voice
        val title = v?.name ?: Rtc.other?.let { Lapid.prof(it).shown.takeIf { n -> n != "…" } ?: Rtc.ring?.name } ?: "Lapid"
        val hang = PendingIntent.getBroadcast(app, 4, Intent(app, ActionReceiver::class.java).setAction("hang"), FIXED)
        val b = builder(ONGOING).setContentTitle(title)
            .setContentText(tr(if (v != null) "Salon vocal" else if (Rtc.phase == Rtc.Phase.OUT) "Ça sonne…" else "Appel en cours"))
            .setCategory(NotificationCompat.CATEGORY_CALL).setOngoing(true).setContentIntent(main("call", 6))
            .setStyle(NotificationCompat.CallStyle.forOngoingCall(person(title, "appel", null), hang))
        if (Rtc.since > 0) b.setUsesChronometer(true).setWhen(Rtc.since).setShowWhen(true)
        return b.build()
    }
}

/** Garde le micro, la caméra et le partage d'écran actifs quand l'app passe en arrière-plan. */
class CallService : Service() {
    companion object {
        private var cam = false
        private var screen = false
        private var ready: CompletableDeferred<Boolean>? = null
        private var running = false

        fun sync() {
            if (!Rtc.live && Rtc.phase != Rtc.Phase.OUT) {
                cam = false
                screen = false
                if (running) Vault.app.stopService(Intent(Vault.app, CallService::class.java))
                return
            }
            cam = Rtc.camOn
            screen = Rtc.screenOn
            launch()
        }

        private fun launch() {
            try {
                ContextCompat.startForegroundService(Vault.app, Intent(Vault.app, CallService::class.java))
            } catch (e: Exception) {
                Log.w(TAG, "service d'appel", e)
                ready?.complete(false)
            }
        }

        /** Android exige que le service soit déclaré caméra ou projection avant le début de la capture. */
        suspend fun prepare(cam: Boolean, screen: Boolean) {
            this.cam = cam
            this.screen = screen
            val d = CompletableDeferred<Boolean>()
            ready = d
            launch()
            if (withTimeoutOrNull(5000) { d.await() } != true) throw ApiError("Service d'appel indisponible")
        }
    }

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(i: Intent?, f: Int, id: Int): Int {
        running = true
        var type = 0
        if (Build.VERSION.SDK_INT >= 30) {
            type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            if (cam) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
        }
        if (screen && Build.VERSION.SDK_INT >= 29) type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
        try {
            ServiceCompat.startForeground(this, Notifs.ONGOING_ID, Notifs.ongoing(), type)
            ready?.complete(true)
        } catch (e: Exception) {
            Log.w(TAG, "premier plan", e)
            ready?.complete(false)
        }
        ready = null
        if (!Rtc.active) stopSelf()
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        running = false
        super.onDestroy()
    }
}

class ActionReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        when (i.action) {
            "decline" -> {
                val r = Notifs.ringOf(i) ?: return
                Notifs.cancelCall()
                val p = goAsync()
                Rtc.decline(r)
                appScope.launch { delay(4000); p.finish() }
            }
            "hang" -> Rtc.hang()
            "reply" -> {
                val text = RemoteInput.getResultsFromIntent(i)?.getCharSequence("text")?.toString()?.trim() ?: return
                val conv = i.getStringExtra("conv") ?: return
                val uid = i.getStringExtra("uid") ?: return
                val server = i.getStringExtra("server")
                if (text.isEmpty()) return
                val p = goAsync()
                appScope.launch {
                    try {
                        E2E.initLocal()
                        Lapid.post(Target(conv, server, if (server == null) uid else null), text, null)
                        Notifs.cancelMessage(conv)
                    } catch (e: Exception) {
                        Log.w(TAG, "réponse", e)
                        Notifs.message(conv, "lapid", "Lapid", null, tr("Réponse non envoyée. Ouvre l'app pour réessayer."), false)
                    } finally {
                        p.finish()
                    }
                }
            }
        }
    }
}

class PushService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        appScope.launch { if (Api.session != null) Lapid.registerPush() }
    }

    override fun onMessageReceived(m: RemoteMessage) {
        val d = m.data
        if (Api.session == null) return
        val from = d["sender"] ?: ""
        val name = d["name"] ?: "Lapid"
        when (d["type"]) {
            "call" -> appScope.launch {
                Rtc.incoming(Rtc.Ring(from, d["peer"] ?: "", d["dm"] ?: "", d["invite"], d["secret"], name, d["avatar"]), d["silent"] == "true" || Lapid.presence == "dnd")
            }
            "call_end" -> appScope.launch { Rtc.ringOver(d["invite"], from, d["reason"], name) }
            "friend" -> Notifs.social("Demande d'ami", "$name veut t'ajouter en ami", from)
            "friend_ok" -> Notifs.social("Demande acceptée", "$name et toi êtes maintenant amis", from)
            "msg", "smsg" -> runBlocking { message(d, from, name) }
        }
    }

    /** Le texte est déchiffré sur le téléphone : la notification reçue ne contient que l'expéditeur. */
    private suspend fun message(d: Map<String, String>, from: String, name: String) {
        val server = d["server"]
        val conv = (if (server != null) d["channel"] else d["dm"]) ?: return
        val avatar = d["avatar"]
        val request = d["request"] == "true"
        if (server != null && (LapidApp.foreground || Extra.quiet(server))) return
        if ((LapidApp.foreground && Lapid.chat?.t?.id == conv)) return
        if (Vault.prefs.getString("presence", "online") == "dnd") return
        val text = if (request) tr("Nouvelle demande de message") else try {
            withTimeoutOrNull(7000) {
                E2E.initLocal()
                Api.select("messages", "select=*&id=eq.${d["mid"]}").firstOrNull()
                    ?.let { Lapid.preview(Lapid.read(it, Target(conv, server, if (server == null) from else null))) }
            }
        } catch (e: Exception) {
            Log.w(TAG, "aperçu", e)
            null
        } ?: tr("Nouveau message")
        Notifs.message(conv, from, name, avatar, text, !request, server, server?.let { "#${d["channel_name"]} · ${d["server_name"]}" })
    }
}
