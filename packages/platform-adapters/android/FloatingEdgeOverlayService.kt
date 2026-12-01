package com.orbit.launcher.overlay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import com.orbit.launcher.bridge.AndroidOverlayBridge

/**
 * Real Android Floating Right-Side Edge Launcher Service.
 *
 * When the user is using ANY app on their Android device, this service renders a
 * sleek edge handle on the right side of the screen (TYPE_APPLICATION_OVERLAY).
 * Tapping the handle expands a floating side menu over the active app listing
 * every real installed launchable application on the device.
 */
class FloatingEdgeOverlayService : Service() {

    private lateinit var windowManager: WindowManager
    private lateinit var bridge: AndroidOverlayBridge
    private var edgeHandleView: View? = null
    private var sideMenuView: View? = null

    override fun onCreate() {
        super.onCreate()
        if (!Settings.canDrawOverlays(this)) {
            stopSelf()
            return
        }
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        bridge = AndroidOverlayBridge(this)
        startForegroundNotification()
        attachRightEdgeHandle()
    }

    private fun startForegroundNotification() {
        val channelId = "orbit_edge_overlay"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "Orbit Floating Side Launcher",
                NotificationManager.IMPORTANCE_MIN
            )
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
            val notification = Notification.Builder(this, channelId)
                .setContentTitle("Orbit Side Launcher Active")
                .setContentText("Tap the right edge handle to open your apps.")
                .setSmallIcon(android.R.drawable.ic_menu_more)
                .build()
            startForeground(1001, notification)
        }
    }

    private fun overlayType(): Int =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        else
            @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE

    private fun attachRightEdgeHandle() {
        val dp = resources.displayMetrics.density
        val handle = View(this).apply {
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#5514161B"))
                cornerRadii = floatArrayOf(14 * dp, 14 * dp, 0f, 0f, 0f, 0f, 14 * dp, 14 * dp)
                setStroke((1 * dp).toInt(), Color.parseColor("#663B82F6"))
            }
            setOnClickListener { openFloatingSideMenu() }
        }

        val params = WindowManager.LayoutParams(
            (22 * dp).toInt(),
            (112 * dp).toInt(),
            overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.END or Gravity.CENTER_VERTICAL
        }

        edgeHandleView = handle
        windowManager.addView(handle, params)
    }

    private fun openFloatingSideMenu() {
        if (sideMenuView != null) return
        val dp = resources.displayMetrics.density
        val pm = packageManager
        val installedApps = bridge.queryLaunchableApps()

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding((14 * dp).toInt(), (14 * dp).toInt(), (14 * dp).toInt(), (14 * dp).toInt())
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#6614161B"))
                cornerRadius = 26 * dp
                setStroke((1.5f * dp).toInt(), Color.parseColor("#44FFFFFF"))
            }
        }

        val header = TextView(this).apply {
            text = "All Applications (${installedApps.size})  ·  Tap to Minimize  ·  Long-press to Exit"
            setTextColor(Color.WHITE)
            textSize = 14f
            setPadding(0, 0, 0, (10 * dp).toInt())
            setOnClickListener { closeFloatingSideMenu() }
            setOnLongClickListener { stopSelf(); true }
        }
        container.addView(header)

        val listCol = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        for (app in installedApps) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding((8 * dp).toInt(), (8 * dp).toInt(), (8 * dp).toInt(), (8 * dp).toInt())
                setOnClickListener {
                    closeFloatingSideMenu()
                    bridge.launchApp(app.packageName)
                }
            }
            val iconView = ImageView(this).apply {
                layoutParams = LinearLayout.LayoutParams((32 * dp).toInt(), (32 * dp).toInt()).apply {
                    marginEnd = (10 * dp).toInt()
                }
                try {
                    setImageDrawable(pm.getApplicationIcon(app.packageName))
                } catch (_: Exception) {}
            }
            val labelView = TextView(this).apply {
                text = app.label
                setTextColor(Color.parseColor("#F4F5F7"))
                textSize = 13.5f
            }
            row.addView(iconView)
            row.addView(labelView)
            listCol.addView(row)
        }

        val scroll = ScrollView(this).apply { addView(listCol) }
        container.addView(scroll)

        val params = WindowManager.LayoutParams(
            (280 * dp).toInt(),
            (520 * dp).toInt(),
            overlayType(),
            WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH or WindowManager.LayoutParams.FLAG_BLUR_BEHIND,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.END or Gravity.CENTER_VERTICAL
            x = (12 * dp).toInt()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                blurBehindRadius = 48
            }
        }

        sideMenuView = container
        edgeHandleView?.visibility = View.GONE
        windowManager.addView(container, params)
    }

    private fun closeFloatingSideMenu() {
        sideMenuView?.let { windowManager.removeView(it) }
        sideMenuView = null
        edgeHandleView?.visibility = View.VISIBLE
    }

    override fun onDestroy() {
        super.onDestroy()
        sideMenuView?.let { windowManager.removeView(it) }
        edgeHandleView?.let { windowManager.removeView(it) }
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
