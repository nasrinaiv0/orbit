package com.orbit.launcher

import android.app.Activity
import android.app.AlertDialog
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ResolveInfo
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
    private val prefs = activity.getSharedPreferences("orbit_installed_apps_v1", Context.MODE_PRIVATE)
    private var dialog: AlertDialog? = null
    private val pm get() = activity.packageManager
    private data class Entry(val component: ComponentName, val label: String, val resolved: ResolveInfo?) {
        val key get() = component.flattenToString()
    }
    private fun dp(value: Int) = (value * activity.resources.displayMetrics.density + .5f).toInt()
    private fun pinned(): Set<String> = prefs.getStringSet("pinned", emptySet())?.toSet() ?: emptySet()
    private fun launchIntent() = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    @Suppress("DEPRECATION")
    private fun installed(): List<Entry> = pm.queryIntentActivities(launchIntent(), 0).mapNotNull { info ->
        val item = info.activityInfo ?: return@mapNotNull null
        if (item.packageName == activity.packageName || !item.exported || !item.enabled || !item.applicationInfo.enabled) return@mapNotNull null
        Entry(ComponentName(item.packageName, item.name), info.loadLabel(pm).toString().take(200), info)
    }.distinctBy { it.key }
    private fun entries(): List<Entry> {
        val available = installed()
        val keys = available.map { it.key }.toSet()
        val saved = pinned()
        val missing = (saved - keys).mapNotNull { ComponentName.unflattenFromString(it) }.map { Entry(it, it.packageName, null) }
        return (available + missing).sortedWith(compareByDescending<Entry> { it.key in saved }.thenBy { it.label.lowercase(java.util.Locale.ROOT) }.thenBy { it.key })
    }
    private fun toggle(entry: Entry): Boolean {
        val saved = pinned().toMutableSet()
        if (!saved.remove(entry.key)) {
            if (entry.resolved == null || saved.size >= 100) return false
            saved.add(entry.key)
        }
        // Small bounded write; confirm persistence before showing the new state.
        return prefs.edit().putStringSet("pinned", saved).commit()
    }
    private fun launch(entry: Entry) {
        // Re-query, not a persisted Intent or a caller-supplied component.
        if (installed().none { it.component == entry.component }) {
            Toast.makeText(activity, "App is no longer available", Toast.LENGTH_SHORT).show(); return
        }
        try {
            activity.startActivity(launchIntent().setComponent(entry.component))
            close()
        } catch (_: android.content.ActivityNotFoundException) {
            Toast.makeText(activity, "App is no longer available", Toast.LENGTH_SHORT).show()
        } catch (_: SecurityException) {
            Toast.makeText(activity, "Android blocked this app launch", Toast.LENGTH_SHORT).show()
        }
    }
    fun show() {
        if (dialog?.isShowing == true || activity.isFinishing || activity.isDestroyed) return
        val container = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(20),dp(4),dp(20),dp(8)) }
        val hint = TextView(activity).apply { text = "Pin apps for quick access. Apps open in Android."; textSize = 14f; setPadding(0,0,0,dp(8)) }
        val search = EditText(activity).apply { hint = "Search installed apps"; contentDescription = "Search installed apps"; isSingleLine = true; textSize = 16f }
        val list = ListView(activity).apply { dividerHeight = 0; setPadding(0,dp(4),0,dp(4)); clipToPadding = false }
        val empty = TextView(activity).apply { text = "No matching apps"; gravity = Gravity.CENTER; setPadding(0,dp(16),0,dp(16)) }
        container.addView(hint); container.addView(search)
        container.addView(empty)
        container.addView(list, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(320)))
        list.emptyView = empty
        val adapter = object : BaseAdapter() {
            private var source = entries()
            private var rows = source
            private var saved = pinned()
            fun update(query: String, reload: Boolean = false) {
                if (reload) { source = entries(); saved = pinned() }
                rows = source.filter { it.label.contains(query, true) || it.component.packageName.contains(query, true) }
                notifyDataSetChanged()
            }
            override fun getCount() = rows.size
            override fun getItem(position: Int) = rows[position]
            override fun getItemId(position: Int) = position.toLong()
            override fun getView(position: Int, convertView: View?, parent: ViewGroup?): View {
                val entry = getItem(position)
                val selected = entry.key in saved
                val row = LinearLayout(activity).apply { gravity = Gravity.CENTER_VERTICAL; minimumHeight = dp(64); setPadding(0,dp(4),0,dp(4)) }
                val icon = ImageView(activity).apply {
                    setImageDrawable(runCatching { entry.resolved?.loadIcon(pm) }.getOrNull() ?: activity.getDrawable(android.R.drawable.sym_def_app_icon))
                    importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
                }
                row.addView(icon, LinearLayout.LayoutParams(dp(40),dp(40)))
                val label = TextView(activity).apply {
                    text = entry.label + if (entry.resolved == null) " · Unavailable" else ""
                    textSize = 15f; maxLines = 2; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(10),0,dp(6),0)
                    contentDescription = "Open ${entry.label} (${entry.component.packageName})"
                    isEnabled = entry.resolved != null; isClickable = isEnabled; isFocusable = isEnabled
                    setOnClickListener { if (entry.resolved != null) launch(entry) }
                }
                row.addView(label, LinearLayout.LayoutParams(0,dp(54),1f))
                val pin = Button(activity).apply {
                    text = if (selected) "Remove" else "Pin"
                    isAllCaps = false; textSize = 13f; minWidth = dp(68)
                    contentDescription = "${if (selected) "Remove" else "Pin"} ${entry.label} (${entry.component.packageName})"
                    setOnClickListener {
                        if (!toggle(entry)) Toast.makeText(activity,"Unable to save shortcut (100 maximum)",Toast.LENGTH_SHORT).show()
                        update(search.text.toString(), true)
                    }
                }
                row.addView(pin, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT,dp(48)))
                return row
            }
        }
        list.adapter = adapter
        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { adapter.update(s?.toString().orEmpty()) }
            override fun afterTextChanged(s: Editable?) {}
        })
        dialog = AlertDialog.Builder(activity).setTitle("Installed apps").setView(container).setNegativeButton("Done", null).create().also {
            it.setOnDismissListener { dialog = null }; it.show()
            it.window?.setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN or android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        }
    }
    fun close() { dialog?.dismiss(); dialog = null }
}
