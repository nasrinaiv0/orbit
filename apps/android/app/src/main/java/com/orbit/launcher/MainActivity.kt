package com.orbit.launcher

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.WindowInsets
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebSettings
import android.widget.Toast
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

class MainActivity : Activity() {
    private lateinit var workspace: WebView
    private val origin = "https://appassets.androidplatform.net"
    private val entry = "$origin/assets/apps/web/index.html"
    private var picker: AlertDialog? = null
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        workspace = WebView(this).apply { setBackgroundColor(Color.rgb(16,19,27)) }
        setContentView(workspace)
        workspace.setOnApplyWindowInsetsListener { view, insets ->
            @Suppress("DEPRECATION")
            view.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop, insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
            insets
        }
        val loader = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        workspace.settings.apply {
            javaScriptEnabled = true; domStorageEnabled = true
            allowFileAccess = false; allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            javaScriptCanOpenWindowsAutomatically = false; setSupportMultipleWindows(false)
        }
        CookieManager.getInstance().setAcceptThirdPartyCookies(workspace, false)
        workspace.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                return loader.shouldInterceptRequest(request.url) ?: if (request.url.host == "appassets.androidplatform.net")
                    WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), java.io.ByteArrayInputStream(byteArrayOf())) else null
            }
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (!request.isForMainFrame) return request.url.scheme != "https" && request.url.toString() != "about:blank"
                return request.url.toString() != entry
            }
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(workspace, "OrbitNative", setOf(origin)) { _, message, source, mainFrame, _ ->
                if (!mainFrame || source.toString().trimEnd('/') != origin || workspace.url != entry) return@addWebMessageListener
                val raw = message.data ?: return@addWebMessageListener
                if (raw.length > 8192) return@addWebMessageListener
                val command = runCatching { JSONObject(raw) }.getOrNull() ?: return@addWebMessageListener
                when (command.optString("action")) {
                    "open" -> openExternal(command.optString("url"))
                    "pickInstalledApps" -> pickInstalledApps()
                }
            }
        }
        workspace.loadUrl(entry)
    }
    private fun openExternal(raw: String) {
        if (raw.length !in 1..4096 || raw.any { it.isISOControl() || it == '\\' }) return
        val url = Uri.parse(raw)
        val scheme = url.scheme?.lowercase() ?: return
        if (scheme !in setOf("https", "http", "shortcuts", "obsidian", "linear", "figma", "spotify", "mailto", "tel")) return
        if (scheme in setOf("https", "http") && (url.host.isNullOrBlank() || url.userInfo != null)) return
        try { startActivity(Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE)) }
        catch (_: Exception) { Toast.makeText(this, "No app can open this link", Toast.LENGTH_SHORT).show() }
    }
    private fun pickInstalledApps() {
        if (picker?.isShowing == true || isFinishing) return
        val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        @Suppress("DEPRECATION")
        val apps = packageManager.queryIntentActivities(intent, 0).filter { it.activityInfo.packageName != packageName && it.activityInfo.exported }.sortedBy { it.loadLabel(packageManager).toString().lowercase() }
        val labels = apps.map { it.loadLabel(packageManager).toString() }.toTypedArray()
        picker = AlertDialog.Builder(this).setTitle("Installed apps").setItems(labels) { _, index ->
            val app = apps[index].activityInfo
            try { startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setClassName(app.packageName, app.name)) }
            catch (_: Exception) { Toast.makeText(this, "App no longer available", Toast.LENGTH_SHORT).show() }
        }.setNegativeButton("Cancel", null).show()
    }
    override fun onDestroy() { picker?.dismiss(); workspace.stopLoading(); workspace.destroy(); super.onDestroy() }
}
