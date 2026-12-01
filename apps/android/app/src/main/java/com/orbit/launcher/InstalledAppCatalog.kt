package com.orbit.launcher

import android.app.Activity
import android.app.AlertDialog
import android.text.Editable
import android.text.TextWatcher
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ListView
import android.widget.TextView
import android.widget.Toast

/** Device-local catalog; no app inventory crosses the WebView or network boundary. */
internal class InstalledAppCatalog(private val activity: Activity) {
    private val store = InstalledAppStore(activity)
    private var dialog: AlertDialog? = null
    private val pm get() = activity.packageManager
    private fun dp(value: Int) = (value * activity.resources.displayMetrics.density + .5f).toInt()
    private fun launch(entry: InstalledAppStore.Entry) {
        if (store.launch(entry)) close()
        else Toast.makeText(activity, "App unavailable or launch blocked", Toast.LENGTH_SHORT).show()
    }
    private data class RowViews(val icon: ImageView, val label: TextView, val pin: Button)
    fun show() {
        if (dialog?.isShowing == true || activity.isFinishing || activity.isDestroyed) return
        val container = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20),dp(4),dp(20),dp(8)) }
        val guidance = TextView(activity).apply { text = "Pin apps for quick access. Apps open in Android."; textSize = 14f; setPadding(0,0,0,dp(8)) }
        val search = EditText(activity).apply { this.hint = "Search installed apps"; contentDescription = "Search installed apps"; isSingleLine = true; textSize = 16f }
        val list = ListView(activity).apply { dividerHeight = 0; setPadding(0,dp(4),0,dp(4)); clipToPadding = false }
        val empty = TextView(activity).apply { text = "No matching apps"; gravity = Gravity.CENTER; setPadding(0,dp(16),0,dp(16)) }
        container.addView(guidance); container.addView(search)
        container.addView(empty)
        container.addView(list, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(320)))
        list.emptyView = empty
        fun resizeList(count: Int) {
            val maxHeight = minOf(dp(320), (activity.resources.displayMetrics.heightPixels / 2).coerceAtLeast(dp(64)))
            val rowHeight = (dp(64) * activity.resources.configuration.fontScale.coerceAtLeast(1f)).toInt()
            val target = minOf(maxHeight, rowHeight * count.coerceIn(1, 5) + dp(8))
            if (list.layoutParams.height != target) { list.layoutParams.height = target; list.requestLayout() }
        }
        val adapter = object : BaseAdapter() {
            private var source = store.entries()
            private var rows = source
            private var saved = store.pinned()
            fun update(query: String, reload: Boolean = false) {
                if (reload) { source = store.entries(); saved = store.pinned() }
                rows = source.filter { it.label.contains(query, true) || it.component.packageName.contains(query, true) }
                notifyDataSetChanged(); resizeList(rows.size)
            }
            override fun getCount() = rows.size
            override fun getItem(position: Int) = rows[position]
            override fun getItemId(position: Int) = position.toLong()
            override fun getView(position: Int, convertView: View?, parent: ViewGroup?): View {
                val entry = getItem(position)
                val selected = entry.key in saved
                val row = (convertView as? LinearLayout) ?: LinearLayout(activity).apply {
                    gravity = Gravity.CENTER_VERTICAL; minimumHeight = dp(64); setPadding(0,dp(4),0,dp(4))
                    val icon = ImageView(activity).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }
                    addView(icon, LinearLayout.LayoutParams(dp(40),dp(40)))
                    val label = TextView(activity).apply {
                        textSize = 15f; maxLines = 3; minimumHeight = dp(54); gravity = Gravity.CENTER_VERTICAL; setPadding(dp(10),dp(4),dp(6),dp(4))
                    }
                    addView(label, LinearLayout.LayoutParams(0,ViewGroup.LayoutParams.WRAP_CONTENT,1f))
                    val pin = Button(activity).apply { isAllCaps = false; textSize = 13f; minWidth = dp(68) }
                    addView(pin, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT,dp(48)))
                    tag = RowViews(icon, label, pin)
                }
                val views = row.tag as RowViews
                views.icon.setImageDrawable(runCatching { entry.resolved?.loadIcon(pm) }.getOrNull() ?: activity.getDrawable(android.R.drawable.sym_def_app_icon))
                views.label.apply {
                    text = entry.label + if (entry.resolved == null) " · Unavailable" else ""
                    contentDescription = "Open ${entry.label} (${entry.component.packageName})"
                    isEnabled = entry.resolved != null; isClickable = isEnabled; isFocusable = isEnabled
                    setOnClickListener { if (entry.resolved != null) launch(entry) }
                }
                views.pin.apply {
                    text = if (selected) "Remove" else "Pin"
                    contentDescription = "${if (selected) "Remove" else "Pin"} ${entry.label} (${entry.component.packageName})"
                    setOnClickListener {
                        if (!store.toggle(entry)) Toast.makeText(activity,"Unable to save shortcut (100 maximum)",Toast.LENGTH_SHORT).show()
                        update(search.text.toString(), true)
                    }
                }
                return row
            }
        }
        list.adapter = adapter; resizeList(adapter.getCount())
        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { adapter.update(s?.toString().orEmpty()) }
            override fun afterTextChanged(s: Editable?) {}
        })
        dialog = AlertDialog.Builder(activity).setTitle("Installed apps").setView(container).setNeutralButton("Floating edge") { _, _ -> (activity as? MainActivity)?.showEdgeSettings() }.setNegativeButton("Done", null).create().also {
            it.setOnDismissListener { dialog = null }; it.show()
            it.getButton(AlertDialog.BUTTON_NEUTRAL).apply { isAllCaps = false; contentDescription = "Floating edge" }
            it.getButton(AlertDialog.BUTTON_NEGATIVE).isAllCaps = false
            it.window?.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN or android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        }
    }
    fun close() { dialog?.dismiss(); dialog = null }
}
