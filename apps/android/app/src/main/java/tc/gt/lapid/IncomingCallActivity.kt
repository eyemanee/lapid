package tc.gt.lapid

import android.animation.ObjectAnimator
import android.animation.PropertyValuesHolder
import android.animation.ValueAnimator
import android.app.KeyguardManager
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.core.view.WindowCompat
import java.lang.ref.WeakReference
import kotlin.concurrent.thread

/** Ecran d'appel entrant natif, affiche meme telephone verrouille. */
class IncomingCallActivity : ComponentActivity() {
    companion object {
        private var ref: WeakReference<IncomingCallActivity>? = null
        fun close() {
            ref?.get()?.let { a -> a.runOnUiThread { if (!a.isFinishing) a.finishAndRemoveTask() } }
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private var data = Bundle()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        data = intent.extras ?: Bundle()
        val invite = data.getString("invite")
        if (invite == null || invite != Calls.ringingInvite) {
            finish()
            return
        }
        ref = WeakReference(this)
        setContentView(build())
        handler.postDelayed({ finishAndRemoveTask() }, 45_000)
        onBackPressedDispatcher.addCallback(this) { }
    }

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun build(): View {
        val name = data.getString("name") ?: "Lapid"
        val root = FrameLayout(this)
        root.background = GradientDrawable(
            GradientDrawable.Orientation.TL_BR,
            intArrayOf(0xFF3A120A.toInt(), 0xFF120F0E.toInt(), 0xFF1E0E1A.toInt())
        )
        val glow = View(this).apply {
            background = GradientDrawable().apply {
                gradientType = GradientDrawable.RADIAL_GRADIENT
                gradientRadius = dp(260).toFloat()
                colors = intArrayOf(0x55FF5A36, 0x00FF5A36)
            }
        }
        root.addView(glow, FrameLayout.LayoutParams(dp(520), dp(520), Gravity.CENTER_HORIZONTAL).apply { topMargin = dp(40) })

        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(dp(24), dp(72), dp(24), dp(56))
        }
        root.addView(col, FrameLayout.LayoutParams(MATCH, MATCH))

        val head = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
        }
        head.addView(ImageView(this).apply { setImageResource(R.drawable.ic_lapid_logo) }, LinearLayout.LayoutParams(dp(22), dp(22)))
        head.addView(TextView(this).apply {
            text = getString(R.string.call_header)
            setTextColor(0xFFE8DCD6.toInt())
            textSize = 14f
            letterSpacing = 0.04f
            setPadding(dp(8), 0, 0, 0)
        })
        col.addView(head)

        val stage = FrameLayout(this)
        col.addView(stage, LinearLayout.LayoutParams(dp(260), dp(260)).apply { topMargin = dp(48) })
        for (i in 0 until 3) {
            val ring = View(this).apply {
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(0x33FF6A3D)
                    setStroke(dp(2), 0x66FF8A4A)
                }
                alpha = 0f
            }
            stage.addView(ring, FrameLayout.LayoutParams(dp(136), dp(136), Gravity.CENTER))
            ObjectAnimator.ofPropertyValuesHolder(
                ring,
                PropertyValuesHolder.ofFloat(View.SCALE_X, 1f, 1.9f),
                PropertyValuesHolder.ofFloat(View.SCALE_Y, 1f, 1.9f),
                PropertyValuesHolder.ofFloat(View.ALPHA, 0.9f, 0f)
            ).apply {
                duration = 2400
                startDelay = i * 800L
                repeatCount = ValueAnimator.INFINITE
                start()
            }
        }
        val border = View(this).apply {
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, Ui.GRAD).apply { shape = GradientDrawable.OVAL }
        }
        stage.addView(border, FrameLayout.LayoutParams(dp(140), dp(140), Gravity.CENTER))
        val avatar = ImageView(this).apply { setImageBitmap(Net.initials(name)) }
        stage.addView(avatar, FrameLayout.LayoutParams(dp(130), dp(130), Gravity.CENTER))
        thread { Net.bitmap(data.getString("avatar"))?.let { b -> runOnUiThread { avatar.setImageBitmap(b) } } }

        col.addView(TextView(this).apply {
            text = name
            setTextColor(Color.WHITE)
            textSize = 34f
            typeface = Typeface.create("sans-serif-black", Typeface.NORMAL)
            gravity = Gravity.CENTER
            letterSpacing = -0.02f
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        }, LinearLayout.LayoutParams(MATCH, WRAP).apply { topMargin = dp(28) })
        val sub = TextView(this).apply {
            text = getString(R.string.calling_you)
            setTextColor(0xFFB9ADA8.toInt())
            textSize = 16f
            gravity = Gravity.CENTER
        }
        col.addView(sub, LinearLayout.LayoutParams(MATCH, WRAP).apply { topMargin = dp(6) })
        ObjectAnimator.ofFloat(sub, View.ALPHA, 1f, 0.45f).apply {
            duration = 900
            repeatMode = ValueAnimator.REVERSE
            repeatCount = ValueAnimator.INFINITE
            start()
        }

        col.addView(View(this), LinearLayout.LayoutParams(1, 0, 1f))

        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
        }
        row.addView(action(R.drawable.ic_call_end, 0xFFFF3B30.toInt(), getString(R.string.decline)) { decline() }, LinearLayout.LayoutParams(0, WRAP, 1f))
        val acc = action(R.drawable.ic_call, 0xFF23C55E.toInt(), getString(R.string.accept)) { accept() }
        row.addView(acc, LinearLayout.LayoutParams(0, WRAP, 1f))
        col.addView(row, LinearLayout.LayoutParams(MATCH, WRAP))
        ObjectAnimator.ofFloat(acc.getChildAt(0), View.TRANSLATION_Y, 0f, -dp(8).toFloat(), 0f).apply {
            duration = 1100
            repeatCount = ValueAnimator.INFINITE
            start()
        }
        return root
    }

    private fun action(icon: Int, color: Int, label: String, onClick: () -> Unit): LinearLayout {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
        }
        val b = ImageView(this).apply {
            setImageResource(icon)
            setColorFilter(Color.WHITE)
            background = Ui.circle(color)
            scaleType = ImageView.ScaleType.CENTER_INSIDE
            setPadding(dp(20), dp(20), dp(20), dp(20))
            elevation = dp(8).toFloat()
            contentDescription = label
            isClickable = true
            isFocusable = true
            setOnClickListener { onClick() }
        }
        box.addView(b, LinearLayout.LayoutParams(dp(76), dp(76)))
        box.addView(TextView(this).apply {
            text = label
            setTextColor(0xFFE8DCD6.toInt())
            textSize = 14f
            gravity = Gravity.CENTER
            setPadding(0, dp(10), 0, 0)
        })
        return box
    }

    private fun accept() {
        Calls.clearRinging(this)
        val i = Intent(this, MainActivity::class.java)
            .setAction(MainActivity.ACTION_ACCEPT)
            .putExtras(data)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val km = getSystemService(KeyguardManager::class.java)
        if (km != null && km.isKeyguardLocked) {
            km.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
                override fun onDismissSucceeded() {
                    startActivity(i)
                    finishAndRemoveTask()
                }
            })
        } else {
            startActivity(i)
            finishAndRemoveTask()
        }
    }

    private fun decline() {
        sendBroadcast(Intent(this, CallActionReceiver::class.java).setAction(CallActionReceiver.DECLINE).putExtras(data))
        finishAndRemoveTask()
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        if (ref?.get() === this) ref = null
        super.onDestroy()
    }
}
