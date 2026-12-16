package tc.gt.lapid

import android.Manifest
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.Person
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat

/**
 * Appel ou salon vocal en cours : notification avec chrono et bouton Raccrocher, et service
 * au premier plan pour que le micro continue de marcher quand l'app passe en arrière-plan.
 */
class CallService : Service() {
    companion object {
        @Volatile
        var running = false

        fun start(ctx: Context, name: String, kind: String) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return
            try {
                ContextCompat.startForegroundService(
                    ctx,
                    Intent(ctx, CallService::class.java).putExtra("name", name).putExtra("kind", kind)
                )
            } catch (e: Exception) {
                Log.w("Lapid", "Service d'appel non démarré", e)
            }
        }

        fun stop(ctx: Context) {
            if (running) ctx.stopService(Intent(ctx, CallService::class.java))
        }
    }

    private var since = 0L

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val name = intent?.getStringExtra("name") ?: "Lapid"
        val kind = intent?.getStringExtra("kind") ?: "dm"
        if (since == 0L) since = System.currentTimeMillis()
        val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val hangUp = PendingIntent.getBroadcast(
            this, 21, Intent(this, CallActionReceiver::class.java).setAction(CallActionReceiver.HANGUP), piFlags
        )
        val open = PendingIntent.getActivity(
            this, 22, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), piFlags
        )
        val notification = Notifs.base(this, Notifs.CH_ONGOING)
            .setStyle(NotificationCompat.CallStyle.forOngoingCall(Person.Builder().setName(name).build(), hangUp))
            .setContentTitle(name)
            .setContentText(
                if (kind == "voice") tr("Salon vocal sur Lapid", "Voice channel on Lapid")
                else tr("Appel en cours sur Lapid", "Ongoing call on Lapid")
            )
            .setContentIntent(open)
            .setOngoing(true)
            .setUsesChronometer(true)
            .setWhen(since)
            .setShowWhen(true)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .build()
        var type = ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            type = type or ServiceInfo.FOREGROUND_SERVICE_TYPE_CAMERA
        }
        try {
            ServiceCompat.startForeground(this, Notifs.ID_ONGOING, notification, type)
            if (!running) {
                running = true
                Audio.begin(this)
            }
        } catch (e: Exception) {
            Log.w("Lapid", "Service au premier plan refusé", e)
            stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        if (running) Audio.end(this)
        running = false
        super.onDestroy()
    }
}

/** Son des appels : haut-parleur par défaut, sauf si un casque ou des écouteurs sont branchés. */
object Audio {
    private val headsets = setOf(
        AudioDeviceInfo.TYPE_WIRED_HEADSET,
        AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
        AudioDeviceInfo.TYPE_BLUETOOTH_SCO,
        AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
        AudioDeviceInfo.TYPE_USB_HEADSET
    )

    fun begin(ctx: Context) {
        val am = ctx.getSystemService(AudioManager::class.java) ?: return
        try {
            am.mode = AudioManager.MODE_IN_COMMUNICATION
            if (am.getDevices(AudioManager.GET_DEVICES_OUTPUTS).any { it.type in headsets }) return
            if (Build.VERSION.SDK_INT >= 31) {
                val speaker = am.availableCommunicationDevices.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER }
                if (speaker != null) am.setCommunicationDevice(speaker)
            } else {
                @Suppress("DEPRECATION")
                am.isSpeakerphoneOn = true
            }
        } catch (e: Exception) {
            Log.w("Lapid", "Réglage audio impossible", e)
        }
    }

    fun end(ctx: Context) {
        val am = ctx.getSystemService(AudioManager::class.java) ?: return
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                am.clearCommunicationDevice()
            } else {
                @Suppress("DEPRECATION")
                am.isSpeakerphoneOn = false
            }
            am.mode = AudioManager.MODE_NORMAL
        } catch (e: Exception) {
            Log.w("Lapid", "Réglage audio impossible", e)
        }
    }
}
