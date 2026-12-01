package com.orbit.launcher

import android.app.Activity
import android.app.AlertDialog
import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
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
    private val catalog by lazy { InstalledAppCatalog(this) }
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
    internal fun showEdgeSettings() {
        val running = EdgeLauncherService.active
        val dialog = AlertDialog.Builder(this).setTitle("Floating edge launcher")
            .setMessage("Show a small, movable Orbit handle above other apps. It opens only your pinned installed apps, never reads other screens, and can be stopped at any time. Android may hide it on protected screens.")
            .setNegativeButton("Cancel", null)
        if (running) dialog.setPositiveButton("Stop floating edge") { _, _ -> stopService(Intent(this, EdgeLauncherService::class.java)) }
        else dialog.setPositiveButton("Enable floating edge") { _, _ ->
            when {
                !Settings.canDrawOverlays(this) -> {
                    Toast.makeText(this, "Allow display over other apps, then return and enable again", Toast.LENGTH_LONG).show()
                    runCatching { startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName"))) }
                        .onFailure { Toast.makeText(this, "Open Android overlay settings manually", Toast.LENGTH_LONG).show() }
                }
                Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED -> {
                    requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 41)
                    Toast.makeText(this, "Allow notifications for the visible stop control, then enable again", Toast.LENGTH_LONG).show()
                }
                !getSystemService(android.app.NotificationManager::class.java).areNotificationsEnabled() -> {
                    Toast.makeText(this, "Enable Orbit notifications before starting the floating edge", Toast.LENGTH_LONG).show()
                    runCatching { startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)) }
                }
                else -> runCatching { startForegroundService(Intent(this, EdgeLauncherService::class.java)) }
                    .onFailure { Toast.makeText(this, "Floating edge unavailable", Toast.LENGTH_SHORT).show() }
            }
        }
        dialog.show().apply {
            getButton(AlertDialog.BUTTON_POSITIVE).apply { isAllCaps = false; contentDescription = if (running) "Stop floating edge" else "Enable floating edge" }
            getButton(AlertDialog.BUTTON_NEGATIVE).isAllCaps = false
        }
    }
    private fun pickInstalledApps() { catalog.show() }
    override fun onDestroy() { catalog.close(); workspace.stopLoading(); workspace.destroy(); super.onDestroy() }
}
