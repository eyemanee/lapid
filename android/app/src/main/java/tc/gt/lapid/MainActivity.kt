package tc.gt.lapid

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

/**
 * Lapid pour Android : charge l'application web (https://lapid.gt.tc/app) dans une WebView.
 *  - micro et caméra pour le vocal et la vidéo (demandés seulement quand l'app en a besoin)
 *  - envoi d'images (sélecteur de fichiers)
 *  - liens externes ouverts dans le navigateur, liens d'invitation ouverts dans l'app
 *  - bouton Retour : ferme d'abord les fenêtres de l'app (window.lapidBack)
 */
class MainActivity : ComponentActivity() {

    private lateinit var web: WebView
    private var pendingRequest: PermissionRequest? = null
    private var fileCallback: ValueCallback<Array<Uri>>? = null

    private val mediaPermissions = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { _ ->
        val req = pendingRequest ?: return@registerForActivityResult
        pendingRequest = null
        val granted = allowedResources(req)
        if (granted.isNotEmpty()) req.grant(granted) else req.deny()
    }

    private val filePicker = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val cb = fileCallback
        fileCallback = null
        cb?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data))
    }

    private fun has(permission: String) =
        ContextCompat.checkSelfPermission(this, permission) == PackageManager.PERMISSION_GRANTED

    private fun allowedResources(req: PermissionRequest): Array<String> = req.resources.filter {
        (it == PermissionRequest.RESOURCE_AUDIO_CAPTURE && has(Manifest.permission.RECORD_AUDIO)) ||
            (it == PermissionRequest.RESOURCE_VIDEO_CAPTURE && has(Manifest.permission.CAMERA))
    }.toTypedArray()

    private fun isInternal(uri: Uri): Boolean {
        val host = uri.host ?: return false
        val web = uri.scheme == "https" || uri.scheme == "http"
        return web && (host == APP_HOST || host.endsWith(".supabase.co"))
    }

    private fun openExternal(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (e: Exception) {
            // aucune application pour ouvrir ce lien
        }
    }

    private fun offlineHtml() = """
        <!doctype html><html lang="fr"><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <style>body{margin:0;height:100vh;display:grid;place-items:center;background:$BG;color:#ececf1;
        font-family:system-ui,sans-serif;text-align:center}b{color:#ff7900}
        a{display:inline-block;margin-top:18px;padding:10px 20px;border-radius:10px;background:#ff7900;
        color:#111;font-weight:700;text-decoration:none}</style></head>
        <body><div><h1>Lap<b>id</b></h1><p>Impossible de se connecter.<br>Vérifie ta connexion Internet.</p>
        <a href="$APP_URL">Réessayer</a></div></body></html>
    """.trimIndent()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT)
        )
        super.onCreate(savedInstanceState)

        val bg = Color.parseColor(BG)
        val root = FrameLayout(this).apply { setBackgroundColor(bg) }
        web = WebView(this).apply { setBackgroundColor(bg) }
        root.addView(
            web,
            FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        )
        setContentView(root)

        // Barres système et clavier : l'app web reste dans la zone visible
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val b = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            v.setPadding(b.left, b.top, b.right, b.bottom)
            WindowInsetsCompat.CONSUMED
        }

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            setSupportMultipleWindows(false)
            userAgentString = "$userAgentString LapidAndroid/5.0"
        }
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)

        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val req = request ?: return false
                if (!req.isForMainFrame) return false
                if (isInternal(req.url)) return false
                openExternal(req.url)
                return true
            }

            override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: WebResourceError?) {
                if (request?.isForMainFrame == true) {
                    view?.loadDataWithBaseURL(null, offlineHtml(), "text/html", "utf-8", null)
                }
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    if (request.origin.host != APP_HOST) {
                        request.deny()
                        return@runOnUiThread
                    }
                    val needed = mutableListOf<String>()
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE in request.resources &&
                        !has(Manifest.permission.RECORD_AUDIO)
                    ) needed += Manifest.permission.RECORD_AUDIO
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE in request.resources &&
                        !has(Manifest.permission.CAMERA)
                    ) needed += Manifest.permission.CAMERA

                    if (needed.isEmpty()) {
                        val granted = allowedResources(request)
                        if (granted.isNotEmpty()) request.grant(granted) else request.deny()
                    } else {
                        pendingRequest?.deny()
                        pendingRequest = request
                        mediaPermissions.launch(needed.toTypedArray())
                    }
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = filePathCallback
                return try {
                    val intent = fileChooserParams?.createIntent() ?: return false
                    filePicker.launch(intent)
                    true
                } catch (e: Exception) {
                    fileCallback = null
                    false
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript(
                    "(function(){try{return !!(window.lapidBack&&window.lapidBack())}catch(e){return false}})()"
                ) { handled ->
                    if (handled == "true") return@evaluateJavascript
                    if (web.canGoBack()) web.goBack() else moveTaskToBack(true)
                }
            }
        })

        val start = intent?.data?.takeIf { isInternal(it) }?.toString() ?: APP_URL
        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(start)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val uri = intent.data ?: return
        if (isInternal(uri)) web.loadUrl(uri.toString())
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onDestroy() {
        pendingRequest?.deny()
        pendingRequest = null
        web.destroy()
        super.onDestroy()
    }

    companion object {
        const val APP_URL = "https://lapid.gt.tc/app"
        const val APP_HOST = "lapid.gt.tc"
        const val BG = "#070709"
    }
}
