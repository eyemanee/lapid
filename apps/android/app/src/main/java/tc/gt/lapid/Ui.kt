package tc.gt.lapid

import android.graphics.drawable.GradientDrawable

const val MATCH = -1
const val WRAP = -2

object Ui {
    val BG = 0xFF120F0E.toInt()
    val GRAD = intArrayOf(0xFFFF3B30.toInt(), 0xFFFF6A3D.toInt(), 0xFFFFA24A.toInt())

    fun gradientPill(radius: Float) =
        GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, GRAD).apply { cornerRadius = radius }

    fun circle(color: Int) = GradientDrawable().apply {
        shape = GradientDrawable.OVAL
        setColor(color)
    }
}
