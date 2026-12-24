package tc.gt.lapid

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.random.Random

/** Soundboard : les sons sont joués sur le téléphone et mélangés au micro pendant un appel. */
object Sounds {
    data class Sound(val id: String, val name: String, val emoji: String, val url: String?, val volume: Float, val server: String?)

    private const val RATE = 48000
    private const val MAX_SECONDS = 15

    val BUILTIN = listOf(
        Sound("b-ding", "Ding", "🔔", null, 1f, null),
        Sound("b-horn", "Klaxon", "📯", null, 1f, null),
        Sound("b-clap", "Applaudissements", "👏", null, 1f, null),
        Sound("b-drum", "Ba-dum-tss", "🥁", null, 1f, null),
        Sound("b-fail", "Raté", "🎺", null, 1f, null),
        Sound("b-boing", "Boing", "🌀", null, 1f, null),
    )
    var custom by mutableStateOf<List<Sound>>(emptyList())
        private set

    private class Clip(val pcm: ShortArray, val gain: Float) {
        var pos = 0.0
        val until = System.currentTimeMillis() + pcm.size * 1000L / RATE + 1500
    }

    @Volatile
    private var clip: Clip? = null
    private val cache = ConcurrentHashMap<String, ShortArray>()
    private var last = 0L

    suspend fun load() {
        custom = Api.select("lapid_sounds", "select=*&order=created_at").map {
            Sound(it.getString("id"), it.optString("name"), it.str("emoji") ?: "🔊", it.str("url"), it.optDouble("volume", 1.0).toFloat(), it.str("server_id"))
        }
    }

    /** Appelé par WebRTC pour chaque bloc de 10 ms capté par le micro (PCM 16 bits). */
    fun mix(channels: Int, rate: Int, buffer: ByteBuffer) {
        val c = clip ?: return
        if (System.currentTimeMillis() > c.until || channels < 1 || rate < 1) {
            clip = null
            return
        }
        val b = buffer.duplicate().order(ByteOrder.LITTLE_ENDIAN)
        val frames = b.capacity() / 2 / channels
        val step = RATE.toDouble() / rate
        for (f in 0 until frames) {
            val i = c.pos.toInt()
            if (i >= c.pcm.size - 1) {
                clip = null
                return
            }
            val k = c.pos - i
            val v = (c.pcm[i] * (1 - k) + c.pcm[i + 1] * k) * c.gain
            for (ch in 0 until channels) {
                val at = (f * channels + ch) * 2
                b.putShort(at, (b.getShort(at) + v).toInt().coerceIn(-32768, 32767).toShort())
            }
            c.pos += step
        }
    }

    suspend fun play(s: Sound) {
        val now = System.currentTimeMillis()
        if (now - last < 700) return
        last = now
        val pcm = cache[s.id] ?: (if (s.url == null) withContext(Dispatchers.Default) { synth(s.id) } else fetch(s)).also { cache[s.id] = it }
        if (pcm.size < 2) throw ApiError("Ce son est illisible")
        if (Rtc.live) clip = Clip(pcm, s.volume.coerceIn(0f, 1f) * 0.9f)
        if (!Rtc.deaf) appScope.launch(Dispatchers.IO) { local(pcm, s.volume.coerceIn(0f, 1f)) }
    }

    private fun local(pcm: ShortArray, volume: Float) {
        try {
            val usage = if (Rtc.live) AudioAttributes.USAGE_VOICE_COMMUNICATION else AudioAttributes.USAGE_MEDIA
            val size = AudioTrack.getMinBufferSize(RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT) * 2
            val t = AudioTrack.Builder()
                .setAudioAttributes(AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                .setAudioFormat(AudioFormat.Builder().setSampleRate(RATE).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                .setBufferSizeInBytes(size).setTransferMode(AudioTrack.MODE_STREAM).build()
            t.setVolume(volume)
            t.play()
            t.write(pcm, 0, pcm.size)
            t.stop()
            Thread.sleep(400)
            t.release()
        } catch (e: Exception) {
            Log.w(TAG, "son", e)
        }
    }

    private suspend fun fetch(s: Sound): ShortArray {
        val (code, raw) = Api.bytes("GET", s.url!!, null)
        if (code != 200) throw ApiError("Ce son est introuvable")
        return withContext(Dispatchers.IO) {
            val f = File(Vault.app.cacheDir, "son" + s.id.hashCode())
            f.writeBytes(raw)
            try {
                decode(f.path)
            } catch (e: Exception) {
                Log.w(TAG, "décodage du son", e)
                throw ApiError("Format audio non pris en charge")
            } finally {
                f.delete()
            }
        }
    }

    /** Décode un fichier audio en PCM mono 48 kHz. */
    private fun decode(path: String): ShortArray {
        val ex = MediaExtractor()
        ex.setDataSource(path)
        val track = (0 until ex.trackCount).first { ex.getTrackFormat(it).getString(MediaFormat.KEY_MIME)!!.startsWith("audio/") }
        val fmt = ex.getTrackFormat(track)
        ex.selectTrack(track)
        var rate = fmt.getInteger(MediaFormat.KEY_SAMPLE_RATE)
        var channels = fmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
        val codec = MediaCodec.createDecoderByType(fmt.getString(MediaFormat.KEY_MIME)!!)
        val out = ByteArrayOutputStream()
        try {
            codec.configure(fmt, null, null, 0)
            codec.start()
            val info = MediaCodec.BufferInfo()
            var fed = false
            var idle = 0
            while (idle < 200 && out.size() < rate * channels * 2 * MAX_SECONDS) {
                if (!fed) {
                    val i = codec.dequeueInputBuffer(10_000)
                    if (i >= 0) {
                        val n = ex.readSampleData(codec.getInputBuffer(i)!!, 0)
                        if (n < 0) {
                            codec.queueInputBuffer(i, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                            fed = true
                        } else {
                            codec.queueInputBuffer(i, 0, n, ex.sampleTime, 0)
                            ex.advance()
                        }
                    }
                }
                val o = codec.dequeueOutputBuffer(info, 10_000)
                if (o >= 0) {
                    idle = 0
                    val b = codec.getOutputBuffer(o)!!
                    val part = ByteArray(info.size)
                    b.position(info.offset)
                    b.get(part)
                    out.write(part)
                    codec.releaseOutputBuffer(o, false)
                    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
                } else if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                    rate = codec.outputFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                    channels = codec.outputFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                } else idle++
            }
        } finally {
            codec.release()
            ex.release()
        }
        val src = ByteBuffer.wrap(out.toByteArray()).order(ByteOrder.nativeOrder()).asShortBuffer()
        val frames = src.remaining() / channels
        if (frames < 2) return ShortArray(0)
        fun at(f: Int): Double {
            var v = 0.0
            for (c in 0 until channels) v += src.get(f * channels + c)
            return v / channels
        }
        val step = rate.toDouble() / RATE
        return ShortArray((frames / step).toInt()) { i ->
            val p = i * step
            val f = p.toInt().coerceAtMost(frames - 2)
            val k = (p - f).coerceIn(0.0, 1.0)
            (at(f) * (1 - k) + at(f + 1) * k).toInt().toShort()
        }
    }

    // ---------- sons intégrés, identiques à ceux du site ----------

    private fun make(seconds: Double, f: (Double) -> Double) =
        ShortArray((RATE * seconds).toInt()) { (f(it / RATE.toDouble()).coerceIn(-1.0, 1.0) * 32767).toInt().toShort() }

    private fun wave(f: Double, t: Double) = sin(2 * PI * f * t)
    private fun saw(f: Double, t: Double) = 2 * ((f * t) % 1.0) - 1
    private fun noise() = Random.nextDouble() * 2 - 1

    private fun synth(id: String): ShortArray = when (id) {
        "b-ding" -> make(1.6) { t -> 0.45 * exp(-3 * t) * (wave(1318.0, t) + 0.5 * wave(2636.0, t) + 0.25 * wave(1975.0, t)) }
        "b-horn" -> make(1.4) { t ->
            val e = min(1.0, t * 30) * (if (t > 1.2) max(0.0, 1 - (t - 1.2) * 5) else 1.0)
            0.2 * e * (saw(440.0, t) + saw(554.0, t) + saw(659.0, t))
        }
        "b-clap" -> make(2.2) { t ->
            var v = 0.0
            for (k in 0 until 16) {
                val d = t - (k * 0.12 + ((k * 37) % 7) * 0.011)
                if (d >= 0 && d < 0.09) v += noise() * exp(-d * 55)
            }
            0.45 * v * max(0.0, 1 - t / 2.4)
        }
        "b-drum" -> make(1.6) { t ->
            fun hit(s: Double, f: Double, dec: Double, n: Boolean = false): Double {
                val d = t - s
                return if (d < 0) 0.0 else exp(-d * dec) * (if (n) noise() * 0.6 else wave(f, d))
            }
            0.5 * (hit(0.0, 150.0, 12.0) + 0.8 * hit(0.2, 190.0, 10.0) + 0.7 * hit(0.42, 60.0, 6.0) + 0.6 * hit(0.42, 0.0, 4.0, true) + 0.5 * hit(0.2, 0.0, 25.0, true))
        }
        "b-fail" -> make(2.2) { t ->
            val seg = min(3, (t / 0.45).toInt())
            val d = t - seg * 0.45
            val vib = if (seg == 3) 8 * wave(6.0, t) else 0.0
            0.22 * exp(-(if (seg == 3) 0.9 else 2.5) * d) * saw(listOf(392.0, 370.0, 349.0, 330.0)[seg] + vib, t)
        }
        else -> make(0.9) { t -> 0.5 * exp(-3 * t) * sin(2 * PI * (200 * t + 18 * wave(9.0, t) * exp(-2 * t))) }
    }
}
