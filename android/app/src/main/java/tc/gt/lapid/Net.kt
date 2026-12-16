package tc.gt.lapid

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Shader
import android.util.Log
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

object Net {
    /** Télécharge un avatar (https uniquement) et le découpe en cercle. */
    fun bitmap(url: String?, size: Int): Bitmap? {
        if (url.isNullOrBlank() || !url.startsWith("https://")) return null
        return try {
            val c = URL(url).openConnection() as HttpURLConnection
            c.connectTimeout = 4000
            c.readTimeout = 5000
            c.instanceFollowRedirects = true
            val src = c.inputStream.use { BitmapFactory.decodeStream(it) }
            c.disconnect()
            if (src == null) null else circle(src, size)
        } catch (e: Exception) {
            null
        }
    }

    fun circle(src: Bitmap, size: Int): Bitmap {
        val out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val scale = size.toFloat() / minOf(src.width, src.height)
        val m = Matrix().apply {
            setScale(scale, scale)
            postTranslate((size - src.width * scale) / 2f, (size - src.height * scale) / 2f)
        }
        val shader = BitmapShader(src, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply { setLocalMatrix(m) }
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.shader = shader }
        Canvas(out).drawCircle(size / 2f, size / 2f, size / 2f, paint)
        return out
    }

    /** Refuse un appel sans ouvrir l'app : l'appelant voit « a refusé l'appel ». */
    fun decline(invite: String, secret: String) {
        try {
            val c = URL(Config.SUPABASE_URL + "/rest/v1/rpc/lapid_call_decline").openConnection() as HttpURLConnection
            c.requestMethod = "POST"
            c.connectTimeout = 6000
            c.readTimeout = 6000
            c.doOutput = true
            c.setRequestProperty("apikey", Config.SUPABASE_KEY)
            c.setRequestProperty("Content-Type", "application/json")
            val body = JSONObject().put("p_id", invite).put("p_secret", secret).toString()
            c.outputStream.use { it.write(body.toByteArray()) }
            Log.i("Lapid", "Refus d'appel : HTTP " + c.responseCode)
            c.disconnect()
        } catch (e: Exception) {
            Log.w("Lapid", "Refus d'appel impossible", e)
        }
    }
}
