package tc.gt.lapid

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.graphics.Typeface
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

object Net {
    /** Avatar rond (https uniquement), ou null. */
    fun bitmap(url: String?): Bitmap? {
        if (url.isNullOrBlank() || !url.startsWith("https://")) return null
        return try {
            val c = URL(url).openConnection() as HttpURLConnection
            c.connectTimeout = 3000
            c.readTimeout = 4000
            c.instanceFollowRedirects = true
            val raw = c.inputStream.use { BitmapFactory.decodeStream(it) } ?: return null
            circle(raw)
        } catch (_: Exception) {
            null
        }
    }

    fun circle(src: Bitmap, size: Int = 256): Bitmap {
        val s = minOf(src.width, src.height)
        val sq = Bitmap.createBitmap(src, (src.width - s) / 2, (src.height - s) / 2, s, s)
        val scaled = Bitmap.createScaledBitmap(sq, size, size, true)
        val out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = BitmapShader(scaled, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) }
        Canvas(out).drawCircle(size / 2f, size / 2f, size / 2f, p)
        return out
    }

    /** Avatar de secours : initiale sur le degrade Lapid. */
    fun initials(name: String, size: Int = 256): Bitmap {
        val out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val c = Canvas(out)
        val bg = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(0f, 0f, size.toFloat(), size.toFloat(), Ui.GRAD, null, Shader.TileMode.CLAMP)
        }
        c.drawCircle(size / 2f, size / 2f, size / 2f, bg)
        val t = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = size * 0.42f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create("sans-serif-black", Typeface.NORMAL)
        }
        val letter = name.trim().take(1).uppercase().ifEmpty { "L" }
        c.drawText(letter, size / 2f, size / 2f - (t.descent() + t.ascent()) / 2f, t)
        return out
    }

    /** Refus d'un appel depuis l'ecran natif : protege par le secret a usage unique recu dans la notification. */
    fun declineCall(invite: String, secret: String): Boolean = try {
        val c = URL(BuildConfig.SUPABASE_URL + "/rest/v1/rpc/lapid_call_decline").openConnection() as HttpURLConnection
        c.requestMethod = "POST"
        c.doOutput = true
        c.connectTimeout = 5000
        c.readTimeout = 5000
        c.setRequestProperty("apikey", BuildConfig.SUPABASE_KEY)
        c.setRequestProperty("Content-Type", "application/json")
        c.outputStream.use { it.write(JSONObject().put("p_id", invite).put("p_secret", secret).toString().toByteArray()) }
        c.responseCode in 200..299
    } catch (_: Exception) {
        false
    }
}
