package com.orbit.launcher

import android.app.AppOpsManager
import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.BaseAdapter
import android.view.ViewGroup
import android.widget.TextView
import android.widget.Toast
import kotlin.math.abs

/** User-started, non-sticky native overlay. No screen capture, polling, wake lock or network. */
class EdgeLauncherService : Service() {
    companion object {
        @Volatile internal var active = false
            private set
        private const val CHANNEL = "orbit_edge"
        private const val STOP = "com.orbit.launcher.STOP_EDGE"
    }
    private val store by lazy { InstalledAppStore(this) }
    private val windowContext by lazy {
        if (Build.VERSION.SDK_INT >= 30) {
            val display = getSystemService(android.hardware.display.DisplayManager::class.java).getDisplay(android.view.Display.DEFAULT_DISPLAY)
            createDisplayContext(display).createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, null)
        } else this
    }
    private val wm by lazy { windowContext.getSystemService(WindowManager::class.java) }
    private val ops by lazy { getSystemService(AppOpsManager::class.java) }
    private var handle: Button? = null
    private var panel: View? = null
    private var offset = 0
    private var registered = false
    private var watching = false
    private val opListener = AppOpsManager.OnOpChangedListener { _, _ ->
        android.os.Handler(mainLooper).post { if (!Settings.canDrawOverlays(this)) stopSelf() }
    }
    private val displayReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            when (intent?.action) {
                Intent.ACTION_SCREEN_OFF -> clearWindows()
                Intent.ACTION_USER_PRESENT -> if (eligible()) attachHandle() else if (!Settings.canDrawOverlays(this@EdgeLauncherService)) stopSelf()
            }
        }
    }
    private fun dp(n: Int) = (n * resources.displayMetrics.density + .5f).toInt()
    private fun eligible() = Settings.canDrawOverlays(this) && getSystemService(PowerManager::class.java).isInteractive && !getSystemService(KeyguardManager::class.java).isKeyguardLocked
    override fun onBind(intent: Intent?): IBinder? = null
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == STOP || !Settings.canDrawOverlays(this) || !getSystemService(NotificationManager::class.java).areNotificationsEnabled()) { stopSelf(); return START_NOT_STICKY }
        if (active) return START_NOT_STICKY
        try {
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(NotificationChannel(CHANNEL, "Orbit floating edge", NotificationManager.IMPORTANCE_LOW))
            val stop = PendingIntent.getService(this, 1, Intent(this, EdgeLauncherService::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val open = PendingIntent.getActivity(this, 2, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val notification = Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.orbit_icon).setContentTitle("Orbit floating edge active")
                .setContentText("Open pinned apps or stop the launcher").setContentIntent(open).setOngoing(true)
                .addAction(Notification.Action.Builder(android.R.drawable.ic_menu_close_clear_cancel, "Stop", stop).build()).build()
            startForeground(71, notification)
            active = true
            val filter = IntentFilter().apply { addAction(Intent.ACTION_SCREEN_OFF); addAction(Intent.ACTION_USER_PRESENT) }
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(displayReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
            else { @Suppress("DEPRECATION") registerReceiver(displayReceiver, filter) }
            registered = true
            ops.startWatchingMode(AppOpsManager.OPSTR_SYSTEM_ALERT_WINDOW, packageName, opListener); watching = true
            if (eligible()) attachHandle()
        } catch (_: RuntimeException) { stopSelf() }
        return START_NOT_STICKY
    }
    @Suppress("DEPRECATION")
    private fun bounds(): Pair<Int, Int> = if (Build.VERSION.SDK_INT >= 30) wm.currentWindowMetrics.bounds.let { it.width() to it.height() }
        else android.util.DisplayMetrics().also { wm.defaultDisplay.getMetrics(it) }.let { it.widthPixels to it.heightPixels }
    private fun clamp(y: Int): Int {
        val limit = ((bounds().second - dp(160)) / 2).coerceAtLeast(0)
        return y.coerceIn(-limit, limit)
    }
    private fun surface(color: Int, radius: Int) = GradientDrawable().apply { setColor(color); cornerRadius = dp(radius).toFloat() }
    private fun params(w: Int, h: Int, focus: Boolean, title: String) = WindowManager.LayoutParams(w,h,WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
        if (focus) WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH else WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
        PixelFormat.TRANSLUCENT).apply { gravity = Gravity.END or Gravity.CENTER_VERTICAL; setTitle(title); y = clamp(offset) }
    private fun attachHandle() {
        if (!eligible() || handle != null || panel != null) return
        val layout = params(dp(48),dp(96),false,"OrbitEdgeHandle")
        offset = layout.y
        val button = object : Button(windowContext) {
            override fun performClick(): Boolean = super.performClick()
        }.apply {
            text = "‹"; textSize = 30f; isAllCaps = false; contentDescription = "Orbit floating edge"; setTextColor(Color.WHITE)
            setPadding(0,0,0,0); background = surface(Color.rgb(38,66,111),18)
            setOnClickListener { openPanel() }
        }
        val slop = ViewConfiguration.get(this).scaledTouchSlop
        var down = 0f; var initial = 0; var moved = false; var activePointer = MotionEvent.INVALID_POINTER_ID
        var scheduled = false
        var dragLimit = 0
        val update = Runnable {
            scheduled = false
            if (handle === button && layout.y != offset) {
                layout.y = offset
                runCatching { wm.updateViewLayout(button, layout) }.onFailure { stopSelf() }
            }
        }
        fun flush() { button.removeCallbacks(update); update.run() }
        fun schedule() { if (!scheduled) { scheduled = true; button.postOnAnimation(update) } }
        button.setOnTouchListener { view, event ->
            when(event.actionMasked) {
                MotionEvent.ACTION_DOWN -> { activePointer = event.getPointerId(0); down = event.rawY; initial = offset; moved = false; dragLimit = ((bounds().second - dp(160)) / 2).coerceAtLeast(0); true }
                MotionEvent.ACTION_MOVE -> {
                    if (event.pointerCount == 1 && event.getPointerId(0) == activePointer) {
                        val delta = event.rawY - down
                        if (abs(delta) > slop) moved = true
                        if (moved) { offset = (initial + delta.toInt()).coerceIn(-dragLimit, dragLimit); schedule() }
                    }; true
                }
                MotionEvent.ACTION_POINTER_DOWN -> { moved = true; activePointer = MotionEvent.INVALID_POINTER_ID; offset = clamp(initial); flush(); true }
                MotionEvent.ACTION_UP -> { flush(); if (!moved && activePointer != MotionEvent.INVALID_POINTER_ID) view.performClick(); activePointer = MotionEvent.INVALID_POINTER_ID; true }
                MotionEvent.ACTION_CANCEL -> { offset = clamp(initial); flush(); activePointer = MotionEvent.INVALID_POINTER_ID; true }
                else -> true
            }
        }
        try { wm.addView(button,layout); handle = button } catch (_: RuntimeException) { stopSelf() }
    }
    private fun openPanel() {
        if (!eligible() || panel != null) return
        remove(handle); handle = null
        val width = minOf(dp(320), (bounds().first - dp(16)).coerceAtLeast(dp(120)))
        val body = object : LinearLayout(windowContext) {
            override fun dispatchKeyEvent(event: android.view.KeyEvent): Boolean {
                if (event.keyCode == android.view.KeyEvent.KEYCODE_BACK && event.action == android.view.KeyEvent.ACTION_UP) { closePanel(); return true }
                return super.dispatchKeyEvent(event)
            }
        }.apply { orientation = LinearLayout.VERTICAL; setPadding(dp(12),dp(12),dp(12),dp(12)); background = surface(Color.rgb(24,29,40),20) }
        val header = LinearLayout(windowContext).apply { gravity = Gravity.CENTER_VERTICAL }
        header.addView(TextView(windowContext).apply { text = "Pinned apps"; textSize = 18f; setTextColor(Color.WHITE) },LinearLayout.LayoutParams(0,dp(48),1f))
        header.addView(Button(windowContext).apply { text = "Close"; isAllCaps = false; contentDescription = "Close floating edge"; setOnClickListener { closePanel() } })
        body.addView(header)
        val pins = store.pinnedEntries()
        if (pins.isEmpty()) body.addView(TextView(windowContext).apply {
            text = "Pin apps in Orbit first."; setTextColor(Color.WHITE); setPadding(0,dp(12),0,dp(12))
        }) else {
            val list = ListView(windowContext).apply {
                dividerHeight = 0
                adapter = object : BaseAdapter() {
                    override fun getCount() = pins.size
                    override fun getItem(position: Int) = pins[position]
                    override fun getItemId(position: Int) = position.toLong()
                    override fun getView(position: Int, convertView: View?, parent: ViewGroup?): View {
                        val entry = getItem(position)
                        return ((convertView as? Button) ?: Button(windowContext).apply {
                            isAllCaps = false; textSize = 15f; gravity = Gravity.CENTER_VERTICAL or Gravity.START
                            minimumHeight = dp(56); maxLines = 2; compoundDrawablePadding = dp(12)
                            setPadding(dp(12),dp(6),dp(12),dp(6))
                        }).apply {
                            text = entry.label + if (entry.resolved == null) " · Unavailable" else ""
                            contentDescription = "Launch pinned ${entry.label} (${entry.component.packageName})"
                            isEnabled = entry.resolved != null
                            val icon = runCatching { entry.resolved?.loadIcon(packageManager) }.getOrNull()
                            icon?.setBounds(0,0,dp(32),dp(32)); setCompoundDrawablesRelative(icon,null,null,null)
                            setOnClickListener {
                                if (eligible() && store.launch(entry, requirePinned = true)) closePanel()
                                else { Toast.makeText(this@EdgeLauncherService,"App unavailable or launch blocked",Toast.LENGTH_SHORT).show(); closePanel() }
                            }
                        }
                    }
                }
            }
            body.addView(list, LinearLayout.LayoutParams(-1,minOf(dp(320),(bounds().second-dp(240)).coerceAtLeast(dp(80)),dp(56)*pins.size)))
        }
        body.addView(Button(windowContext).apply { text = "Stop floating edge"; isAllCaps = false; setOnClickListener { stopSelf() } })
        body.setOnTouchListener { _, event -> if (event.actionMasked == MotionEvent.ACTION_OUTSIDE) { closePanel(); true } else false }
        try {
            wm.addView(body,params(width,-2,true,"OrbitEdgePanel").apply { y = 0 }); panel = body
            if (android.animation.ValueAnimator.areAnimatorsEnabled()) { body.alpha = 0f; body.animate().alpha(1f).setDuration(120).start() }
        } catch (_: RuntimeException) { stopSelf() }
    }
    private fun remove(view: View?) { if (view != null) { view.animate().cancel(); runCatching { wm.removeViewImmediate(view) } } }
    private fun closePanel() { remove(panel); panel = null; if (eligible()) attachHandle() }
    private fun clearWindows() { remove(panel); panel = null; remove(handle); handle = null }
    override fun onConfigurationChanged(newConfig: Configuration) { super.onConfigurationChanged(newConfig); clearWindows(); if (eligible()) attachHandle() }
    override fun onDestroy() {
        active = false; clearWindows()
        if (watching) runCatching { ops.stopWatchingMode(opListener) }
        if (registered) runCatching { unregisterReceiver(displayReceiver) }
        stopForeground(STOP_FOREGROUND_REMOVE); super.onDestroy()
    }
}
