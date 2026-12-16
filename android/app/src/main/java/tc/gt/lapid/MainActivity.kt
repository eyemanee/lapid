package tc.gt.lapid

import android.Manifest
import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.app.Activity
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

class MainActivity : ComponentActivity() {
    companion object {
        const val ACCEPT = "tc.gt.lapid.ACCEPT_CALL"
        const val OPEN_DM = "tc.gt.lapid.OPEN_DM"
        const val HOME = "tc.gt.lapid.HOME"
    }

    private lateinit var web: WebView
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var pendingPermission: PermissionRequest? = null

    private val pickFiles = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data))
        fileCallback = null
    }
    private val askMedia = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answerPermission() }
    private val askNotifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) { }

    private var screenId = ""
    private val askScreen = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val data = r.data
        if (r.resultCode == Activity.RESULT_OK && data != null) ScreenService.start(this, screenId, r.resultCode, data)
        else Screen.state(screenId, "denied")
    }

    /** Partage d'écran : fenêtre Android « Commencer l'enregistrement ou la diffusion ». */
    fun askScreenCapture(id: String) = runOnUiThread {
        screenId = id
        try {
            askScreen.launch(getSystemService(MediaProjectionManager::class.java).createScreenCaptureIntent())
        } catch (e: Exception) {
            Screen.state(id, "error")
        }
    }

    private fun has(p: String) = ContextCompat.checkSelfPermission(this, p) == PackageManager.PERMISSION_GRANTED

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val root = FrameLayout(this).apply { setBackgroundColor(Ui.BG) }
        web = WebView(this).apply { setBackgroundColor(Ui.BG) }
        root.addView(web, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)
        WindowCompat.getInsetsController(window, root).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val b = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime()
            )
            v.setPadding(b.left, b.top, b.right, b.bottom)
            WindowInsetsCompat.CONSUMED
        }
        setupWeb()
        WebLink.attach(this)
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) web.loadUrl(Config.START_URL)
        handleIntent(intent)
        if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS)) {
            askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
        Push.refresh(this)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("(window.__lapidBack?window.__lapidBack():false)") { r ->
                    if (r != "true") {
                        if (web.canGoBack()) web.goBack() else moveTaskToBack(true)
                    }
                }
            }
        })
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWeb() {
        WebView.setWebContentsDebuggingEnabled((applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0)
        val assets = WebViewAssetLoader.AssetsPathHandler(this)
        val loader = WebViewAssetLoader.Builder()
            .setDomain(Config.ASSET_HOST)
            .addPathHandler("/web/") { path -> assets.handle("web/$path") }
            .build()
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
            javaScriptCanOpenWindowsAutomatically = false
            setSupportMultipleWindows(false)
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            textZoom = 100
            userAgentString = userAgentString + " LapidAndroid/" + BuildConfig.VERSION_NAME
        }
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        val bridge = NativeBridge(applicationContext)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "LapidNative", setOf("https://" + Config.ASSET_HOST)) { _, message, _, isMainFrame, reply ->
                if (isMainFrame) bridge.onMessage(message.data ?: "", reply)
            }
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(request.url)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.host == Config.ASSET_HOST) return false
                if (!request.isForMainFrame) return false
                openExternal(u)
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread { onMediaRequest(request) }
            }

            override fun onShowFileChooser(
                webView: WebView,
                filePathCallback: ValueCallback<Array<Uri>>,
                fileChooserParams: FileChooserParams
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = filePathCallback
                return try {
                    pickFiles.launch(fileChooserParams.createIntent())
                    true
                } catch (e: ActivityNotFoundException) {
                    fileCallback = null
                    false
                }
            }
        }
    }

    /** Micro et caméra : uniquement pour la page Lapid, après l'autorisation Android. */
    private fun onMediaRequest(req: PermissionRequest) {
        if (req.origin.host != Config.ASSET_HOST) {
            req.deny()
            return
        }
        val need = mutableListOf<String>()
        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE in req.resources && !has(Manifest.permission.RECORD_AUDIO)) {
            need += Manifest.permission.RECORD_AUDIO
        }
        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE in req.resources && !has(Manifest.permission.CAMERA)) {
            need += Manifest.permission.CAMERA
        }
        pendingPermission?.deny()
        pendingPermission = req
        if (need.isEmpty()) answerPermission() else askMedia.launch(need.toTypedArray())
    }

    private fun answerPermission() {
        val req = pendingPermission ?: return
        pendingPermission = null
        val ok = req.resources.filter {
            (it == PermissionRequest.RESOURCE_AUDIO_CAPTURE && has(Manifest.permission.RECORD_AUDIO)) ||
                (it == PermissionRequest.RESOURCE_VIDEO_CAPTURE && has(Manifest.permission.CAMERA))
        }
        if (ok.isEmpty()) req.deny() else req.grant(ok.toTypedArray())
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(source: Intent?) {
        val i = source ?: return
        val o = JSONObject()
        when (i.action) {
            ACCEPT -> {
                NotificationManagerCompat.from(this).cancel(Notifs.ID_CALL)
                Calls.current = null
                Calls.closeScreen()
                o.put("action", "accept")
                for (k in Calls.KEYS) i.getStringExtra(k)?.let { o.put(k, it) }
            }
            OPEN_DM -> {
                val dm = i.getStringExtra("dm") ?: return
                o.put("action", "open_dm").put("dm", dm)
            }
            HOME -> o.put("action", "home")
            else -> return
        }
        i.action = Intent.ACTION_MAIN
        WebLink.post(o.toString())
    }

    private fun openExternal(u: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: ActivityNotFoundException) {
            // Aucun navigateur installé
        }
    }

    fun js(code: String) {
        runOnUiThread { if (!isDestroyed) web.evaluateJavascript(code, null) }
    }

    override fun onResume() {
        super.onResume()
        LapidApp.foreground = true
        web.onResume()
        web.resumeTimers()
        Notifs.clearMessages(this)
        WebLink.poke()
    }

    override fun onPause() {
        LapidApp.foreground = false
        // Hors appel, la page se met en pause : les notifications push prennent le relais.
        if (!CallService.running && !ScreenService.running) {
            web.onPause()
            web.pauseTimers()
        }
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onDestroy() {
        WebLink.detach(this)
        if (isFinishing) web.destroy()
        super.onDestroy()
    }
}
