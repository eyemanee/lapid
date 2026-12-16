package tc.gt.lapid

import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.webkit.JavaScriptReplyProxy
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.max
import kotlin.math.min

/**
 * Partage d'écran natif. La WebView ne sait pas faire getDisplayMedia : on capture l'écran avec
 * MediaProjection, on envoie des images JPEG à la page, et la page en fait une piste vidéo WebRTC.
 */
object Screen {
    private val main = Handler(Looper.getMainLooper())
    private val inflight = AtomicInteger(0)

    @Volatile
    private var reply: JavaScriptReplyProxy? = null

    @Volatile
    var session = ""

    fun request(ctx: Context, id: String, r: JavaScriptReplyProxy) {
        reply = r
        if (ScreenService.running) stop(ctx)
        session = id
        val a = WebLink.activity()
        if (a == null) state(id, "error") else a.askScreenCapture(id)
    }

    fun stop(ctx: Context) {
        if (ScreenService.running) ctx.stopService(Intent(ctx, ScreenService::class.java))
    }

    fun busy() = inflight.get() > 1

    fun state(id: String, s: String) =
        post(JSONObject().put("t", "screen").put("id", id).put("state", s).toString(), false)

    fun frame(id: String, data: String, w: Int, h: Int) =
        post(JSONObject().put("t", "frame").put("id", id).put("w", w).put("h", h).put("d", data).toString(), true)

    private fun post(s: String, counted: Boolean) {
        if (counted) inflight.incrementAndGet()
        main.post {
            try {
                reply?.postMessage(s)
            } catch (e: Exception) {
                Log.w("Lapid", "Message partage d'écran non transmis", e)
            } finally {
                if (counted) inflight.decrementAndGet()
            }
        }
    }
}

class ScreenService : Service() {
    companion object {
        @Volatile
        var running = false
        private const val ID_SCREEN = 7301
        private const val STOP = "tc.gt.lapid.STOP_SCREEN"
        private const val MAX_EDGE = 1080f
        private const val FRAME_MS = 120L

        fun start(ctx: Context, id: String, code: Int, data: Intent) {
            try {
                ContextCompat.startForegroundService(
                    ctx,
                    Intent(ctx, ScreenService::class.java).putExtra("id", id).putExtra("code", code).putExtra("data", data)
                )
            } catch (e: Exception) {
                Log.w("Lapid", "Partage d'écran non démarré", e)
                Screen.state(id, "error")
            }
        }
    }

    private var id = ""
    private var projection: MediaProjection? = null
    private var display: VirtualDisplay? = null
    private var reader: ImageReader? = null
    private var thread: HandlerThread? = null
    private var bmp: Bitmap? = null
    private var tmp: ByteBuffer? = null
    private val out = ByteArrayOutputStream()
    private var lastSent = 0L
    private val callback = object : MediaProjection.Callback() {
        override fun onStop() {
            Handler(Looper.getMainLooper()).post { stopSelf() }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (projection != null) return START_NOT_STICKY
        id = intent?.getStringExtra("id") ?: ""
        val code = intent?.getIntExtra("code", 0) ?: 0
        val data: Intent? = if (Build.VERSION.SDK_INT >= 33) {
            intent?.getParcelableExtra("data", Intent::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent?.getParcelableExtra("data")
        }
        if (data == null) return fail()
        val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val stopPi = PendingIntent.getService(this, 31, Intent(this, ScreenService::class.java).setAction(STOP), piFlags)
        val open = PendingIntent.getActivity(
            this, 32, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), piFlags
        )
        val n = Notifs.base(this, Notifs.CH_ONGOING)
            .setContentTitle(tr("Partage d'écran en cours", "Sharing your screen"))
            .setContentText(tr("Les personnes de l'appel voient ton écran", "People in the call can see your screen"))
            .setContentIntent(open)
            .addAction(0, tr("Arrêter le partage", "Stop sharing"), stopPi)
            .setOngoing(true)
            .build()
        try {
            ServiceCompat.startForeground(
                this, ID_SCREEN, n,
                if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION else 0
            )
        } catch (e: Exception) {
            Log.w("Lapid", "Service de partage d'écran refusé", e)
            return fail()
        }
        val p = try {
            getSystemService(MediaProjectionManager::class.java).getMediaProjection(code, data)
        } catch (e: Exception) {
            Log.w("Lapid", "MediaProjection refusée", e)
            null
        } ?: return fail()
        projection = p
        val t = HandlerThread("lapid-screen").apply { start() }
        thread = t
        val h = Handler(t.looper)
        p.registerCallback(callback, h)
        val m = resources.displayMetrics
        val scale = min(1f, MAX_EDGE / max(m.widthPixels, m.heightPixels))
        val w = (m.widthPixels * scale).toInt() and 1.inv()
        val hh = (m.heightPixels * scale).toInt() and 1.inv()
        val r = ImageReader.newInstance(w, hh, PixelFormat.RGBA_8888, 2)
        reader = r
        r.setOnImageAvailableListener({ rd ->
            val img = try {
                rd.acquireLatestImage()
            } catch (e: Exception) {
                null
            }
            if (img != null) {
                try {
                    val now = SystemClock.uptimeMillis()
                    if (now - lastSent >= FRAME_MS && !Screen.busy()) {
                        lastSent = now
                        encode(img)
                    }
                } catch (e: Exception) {
                    Log.w("Lapid", "Image de partage d'écran ignorée", e)
                } finally {
                    img.close()
                }
            }
        }, h)
        display = try {
            p.createVirtualDisplay(
                "lapid-screen", w, hh, m.densityDpi,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, r.surface, null, h
            )
        } catch (e: Exception) {
            Log.w("Lapid", "Écran virtuel non créé", e)
            null
        }
        if (display == null) return fail()
        running = true
        Screen.state(id, "started")
        return START_NOT_STICKY
    }

    private fun fail(): Int {
        Screen.state(id, "error")
        stopSelf()
        return START_NOT_STICKY
    }

    private fun encode(img: Image) {
        val plane = img.planes[0]
        val ps = plane.pixelStride
        val rs = plane.rowStride
        val padW = rs / ps
        val b = bmp?.takeIf { it.width == padW && it.height == img.height }
            ?: Bitmap.createBitmap(padW, img.height, Bitmap.Config.ARGB_8888).also { bmp = it }
        val need = rs * img.height
        val t = tmp?.takeIf { it.capacity() >= need } ?: ByteBuffer.allocateDirect(need).also { tmp = it }
        t.clear()
        val src = plane.buffer
        src.rewind()
        t.put(src)
        t.rewind()
        b.copyPixelsFromBuffer(t)
        val frame = if (padW != img.width) Bitmap.createBitmap(b, 0, 0, img.width, img.height) else b
        out.reset()
        frame.compress(Bitmap.CompressFormat.JPEG, 55, out)
        if (frame !== b) frame.recycle()
        Screen.frame(id, Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP), img.width, img.height)
    }

    override fun onDestroy() {
        val was = running
        running = false
        try {
            projection?.unregisterCallback(callback)
        } catch (e: Exception) {
        }
        try {
            display?.release()
        } catch (e: Exception) {
        }
        try {
            reader?.close()
        } catch (e: Exception) {
        }
        try {
            projection?.stop()
        } catch (e: Exception) {
        }
        thread?.quitSafely()
        projection = null
        display = null
        reader = null
        thread = null
        if (was) Screen.state(id, "ended")
        super.onDestroy()
    }
}
