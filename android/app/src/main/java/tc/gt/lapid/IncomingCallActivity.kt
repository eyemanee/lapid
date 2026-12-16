package tc.gt.lapid

import android.animation.ObjectAnimator
import android.animation.PropertyValuesHolder
import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.AccelerateDecelerateInterpolator
import android.view.animation.DecelerateInterpolator
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.lang.ref.WeakReference

/** Écran d'appel entrant plein écran aux couleurs de Lapid (s'affiche aussi téléphone verrouillé). */
class IncomingCallActivity : ComponentActivity() {
    private val anims = mutableListOf<ValueAnimator>()
    private val handler = Handler(Looper.getMainLooper())
    private var call: Map<String, String> = emptyMap()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        call = Calls.KEYS.mapNotNull { k -> intent.getStringExtra(k)?.let { k to it } }.toMap()
        val invite = call["invite"]
        if (invite == null || Calls.current?.get("invite") != invite) {
            finish()
            return
        }
        Calls.screen = WeakReference(this)
        setContentView(build())
        handler.postDelayed({ if (!isFinishing) finish() }, 45_000)
    }

    private fun px(v: Float) = Ui.px(this, v)

    private fun label(s: String, sp: Float, weight: Int, color: Int) = TextView(this).apply {
        text = s
        setTextColor(color)
        setTextSize(TypedValue.COMPLEX_UNIT_SP, sp)
        typeface = Ui.font(this@IncomingCallActivity, weight)
        gravity = Gravity.CENTER
    }

    private fun initialsOf(name: String): String =
        name.trim().split(" ").filter { it.isNotEmpty() }.take(2)
            .joinToString("") { it.substring(0, 1).uppercase() }
            .ifEmpty { "L" }

    private fun build(): View {
        val name = call["name"]?.takeIf { it.isNotBlank() } ?: "Lapid"
        val root = FrameLayout(this).apply { clipChildren = false }
        root.addView(GlowBackground(this), FrameLayout.LayoutParams(-1, -1))
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            clipChildren = false
            clipToPadding = false
        }
        root.addView(col, FrameLayout.LayoutParams(-1, -1))
        ViewCompat.setOnApplyWindowInsetsListener(col) { v, insets ->
            val b = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(px(24f), px(28f) + b.top, px(24f), px(40f) + b.bottom)
            insets
        }

        // Marque
        val brand = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        brand.addView(ImageView(this).apply { setImageResource(R.drawable.ic_lapid_logo) }, LinearLayout.LayoutParams(px(26f), px(26f)))
        brand.addView(label("Lapid", 19f, 800, Ui.TEXT).apply { setPadding(px(8f), 0, 0, 0) })
        col.addView(brand, LinearLayout.LayoutParams(-2, -2))
        col.addView(View(this), LinearLayout.LayoutParams(1, 0, 1f))

        col.addView(label(tr("APPEL ENTRANT", "INCOMING CALL"), 13f, 700, Ui.AMBER).apply { letterSpacing = 0.22f }, LinearLayout.LayoutParams(-2, -2))

        // Avatar entouré d'ondes orange
        val size = px(150f)
        val stage = FrameLayout(this).apply {
            clipChildren = false
            clipToPadding = false
        }
        for (i in 0 until 3) {
            val ring = View(this).apply {
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setStroke(px(2f), Ui.ORANGE)
                }
                alpha = 0f
            }
            stage.addView(ring, FrameLayout.LayoutParams(size, size, Gravity.CENTER))
            anims += ObjectAnimator.ofPropertyValuesHolder(
                ring,
                PropertyValuesHolder.ofFloat(View.SCALE_X, 1f, 1.75f),
                PropertyValuesHolder.ofFloat(View.SCALE_Y, 1f, 1.75f),
                PropertyValuesHolder.ofFloat(View.ALPHA, 0.8f, 0f)
            ).apply {
                duration = 2400
                startDelay = i * 800L
                repeatCount = ValueAnimator.INFINITE
                interpolator = DecelerateInterpolator()
                start()
            }
        }
        val halo = View(this).apply {
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(Ui.RED, Ui.AMBER)).apply {
                shape = GradientDrawable.OVAL
            }
        }
        stage.addView(halo, FrameLayout.LayoutParams(size + px(8f), size + px(8f), Gravity.CENTER))
        anims += ObjectAnimator.ofPropertyValuesHolder(
            halo,
            PropertyValuesHolder.ofFloat(View.SCALE_X, 1f, 1.05f),
            PropertyValuesHolder.ofFloat(View.SCALE_Y, 1f, 1.05f)
        ).apply {
            duration = 1200
            repeatCount = ValueAnimator.INFINITE
            repeatMode = ValueAnimator.REVERSE
            interpolator = AccelerateDecelerateInterpolator()
            start()
        }
        val avatar = ImageView(this).apply { scaleType = ImageView.ScaleType.CENTER_CROP }
        val initials = label(initialsOf(name), 54f, 800, Color.WHITE)
        stage.addView(avatar, FrameLayout.LayoutParams(size, size, Gravity.CENTER))
        stage.addView(initials, FrameLayout.LayoutParams(size, size, Gravity.CENTER))
        col.addView(stage, LinearLayout.LayoutParams(-1, px(290f)))

        col.addView(label(name, 34f, 800, Ui.TEXT).apply {
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            letterSpacing = -0.02f
        }, LinearLayout.LayoutParams(-1, -2))
        col.addView(label(tr("t'appelle sur Lapid", "is calling you on Lapid"), 15f, 400, Ui.MUTED).apply {
            setPadding(0, px(6f), 0, 0)
        }, LinearLayout.LayoutParams(-1, -2))
        col.addView(View(this), LinearLayout.LayoutParams(1, 0, 1.3f))

        // Boutons
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            clipChildren = false
        }
        row.addView(button(R.drawable.ic_call_end, Ui.DANGER, tr("Refuser", "Decline"), false) { decline() }, LinearLayout.LayoutParams(0, -2, 1f))
        row.addView(button(R.drawable.ic_call, Ui.GREEN, tr("Accepter", "Accept"), true) { accept() }, LinearLayout.LayoutParams(0, -2, 1f))
        col.addView(row, LinearLayout.LayoutParams(-1, -2))

        Thread {
            val bmp = Net.bitmap(call["avatar"], size)
            if (bmp != null) runOnUiThread {
                avatar.setImageBitmap(bmp)
                initials.visibility = View.GONE
            }
        }.start()
        return root
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun button(icon: Int, color: Int, text: String, wiggle: Boolean, onClick: () -> Unit): View {
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            clipChildren = false
        }
        val circle = FrameLayout(this).apply {
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(color)
            }
            elevation = px(10f).toFloat()
            isClickable = true
            isFocusable = true
            contentDescription = text
            setOnClickListener { onClick() }
            setOnTouchListener { v, e ->
                when (e.actionMasked) {
                    MotionEvent.ACTION_DOWN -> v.animate().scaleX(0.9f).scaleY(0.9f).setDuration(90).start()
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> v.animate().scaleX(1f).scaleY(1f).setDuration(160).start()
                }
                false
            }
        }
        circle.addView(ImageView(this).apply {
            setImageResource(icon)
            setColorFilter(Color.WHITE)
        }, FrameLayout.LayoutParams(px(34f), px(34f), Gravity.CENTER))
        box.addView(circle, LinearLayout.LayoutParams(px(78f), px(78f)))
        box.addView(label(text, 14f, 600, Ui.TEXT).apply { setPadding(0, px(10f), 0, 0) }, LinearLayout.LayoutParams(-2, -2))
        if (wiggle) {
            anims += ObjectAnimator.ofFloat(circle, View.TRANSLATION_Y, 0f, -px(8f).toFloat(), 0f).apply {
                duration = 900
                startDelay = 300
                repeatCount = ValueAnimator.INFINITE
                interpolator = AccelerateDecelerateInterpolator()
                start()
            }
        }
        return box
    }

    private fun accept() {
        val km = getSystemService(KeyguardManager::class.java)
        if (km != null && km.isKeyguardLocked) {
            km.requestDismissKeyguard(this, object : KeyguardManager.KeyguardDismissCallback() {
                override fun onDismissSucceeded() {
                    openApp()
                }
            })
        } else {
            openApp()
        }
    }

    private fun openApp() {
        Calls.current = null
        NotificationManagerCompat.from(this).cancel(Notifs.ID_CALL)
        val i = Intent(this, MainActivity::class.java)
            .setAction(MainActivity.ACCEPT)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        call.forEach { (k, v) -> i.putExtra(k, v) }
        startActivity(i)
        finish()
    }

    private fun decline() {
        sendBroadcast(
            Intent(this, CallActionReceiver::class.java)
                .setAction(CallActionReceiver.DECLINE)
                .putExtra("invite", call["invite"])
                .putExtra("secret", call["secret"] ?: "")
        )
        finish()
    }

    override fun onDestroy() {
        anims.forEach { it.cancel() }
        handler.removeCallbacksAndMessages(null)
        if (Calls.screen?.get() === this) Calls.screen = null
        super.onDestroy()
    }
}
