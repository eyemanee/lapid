package tc.gt.lapid

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import android.view.View
import kotlin.math.max
import kotlin.math.roundToInt

object Ui {
    const val BG = 0xFF0E0C0B.toInt()
    const val SURFACE = 0xFF1A1614.toInt()
    const val TEXT = 0xFFF6F1ED.toInt()
    const val MUTED = 0xFFA89D96.toInt()
    const val ORANGE = 0xFFFF6A3D.toInt()
    const val RED = 0xFFFF2D2D.toInt()
    const val AMBER = 0xFFFF9A4D.toInt()
    const val GREEN = 0xFF23A55A.toInt()
    const val DANGER = 0xFFF23F43.toInt()

    private val fonts = HashMap<Int, Typeface>()

    /** Bricolage Grotesque (police variable) avec la graisse demandée, ou la police système. */
    fun font(ctx: Context, weight: Int): Typeface = synchronized(fonts) {
        fonts.getOrPut(weight) {
            val custom = try {
                Typeface.Builder(ctx.assets, "fonts/bricolage.ttf")
                    .setFontVariationSettings("'wght' $weight, 'opsz' 48")
                    .build()
            } catch (e: Exception) {
                null
            }
            custom ?: Typeface.create(Typeface.DEFAULT, if (weight >= 600) Typeface.BOLD else Typeface.NORMAL)
        }
    }

    fun px(ctx: Context, dp: Float): Int = (dp * ctx.resources.displayMetrics.density).roundToInt()
}

/** Fond sombre avec les lueurs rouge-orange du logo Lapid. */
class GlowBackground(ctx: Context) : View(ctx) {
    private val glow = Paint(Paint.ANTI_ALIAS_FLAG)
    private val glow2 = Paint(Paint.ANTI_ALIAS_FLAG)

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        val r = max(w, h).toFloat()
        glow.shader = RadialGradient(
            w * 0.5f, h * 0.38f, r * 0.62f,
            intArrayOf(0x70FF5A2D, 0x26FF2D2D, 0x00000000), floatArrayOf(0f, 0.5f, 1f), Shader.TileMode.CLAMP
        )
        glow2.shader = RadialGradient(
            w * 0.9f, h * 1.02f, r * 0.55f,
            intArrayOf(0x44FF9A4D, 0x00000000), null, Shader.TileMode.CLAMP
        )
    }

    override fun onDraw(canvas: Canvas) {
        canvas.drawColor(Ui.BG)
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), glow)
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), glow2)
    }
}
