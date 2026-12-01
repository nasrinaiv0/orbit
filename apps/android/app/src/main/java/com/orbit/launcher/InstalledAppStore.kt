package com.orbit.launcher

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ResolveInfo

/** Single device-local source of truth for the workspace and overlay. */
internal class InstalledAppStore(private val context: Context) {
    private val prefs = context.getSharedPreferences("orbit_installed_apps_v1", Context.MODE_PRIVATE)
    private val pm get() = context.packageManager
    data class Entry(val component: ComponentName, val label: String, val resolved: ResolveInfo?) {
        val key get() = component.flattenToString()
    }
    fun pinned(): Set<String> = prefs.getStringSet("pinned", emptySet())?.toSet() ?: emptySet()
    private fun launchIntent() = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    @Suppress("DEPRECATION")
    private fun installed(): List<Entry> = pm.queryIntentActivities(launchIntent(), 0).mapNotNull { info ->
        val item = info.activityInfo ?: return@mapNotNull null
        if (item.packageName == context.packageName || !item.exported || !item.enabled || !item.applicationInfo.enabled) return@mapNotNull null
        Entry(ComponentName(item.packageName, item.name), info.loadLabel(pm).toString().take(200), info)
    }.distinctBy { it.key }
    fun entries(): List<Entry> {
        val available = installed()
        val keys = available.map { it.key }.toSet()
        val saved = pinned()
        val missing = (saved - keys).mapNotNull { ComponentName.unflattenFromString(it) }.map { Entry(it, it.packageName, null) }
        return (available + missing).sortedWith(compareByDescending<Entry> { it.key in saved }.thenBy { it.label.lowercase(java.util.Locale.ROOT) }.thenBy { it.key })
    }
    fun pinnedEntries(): List<Entry> { val saved = pinned(); return entries().filter { it.key in saved } }
    fun toggle(entry: Entry): Boolean {
        val saved = pinned().toMutableSet()
        if (!saved.remove(entry.key)) {
            if (entry.resolved == null || saved.size >= 100 || installed().none { it.component == entry.component }) return false
            saved.add(entry.key)
        }
        return prefs.edit().putStringSet("pinned", saved).commit()
    }
    fun launch(entry: Entry, requirePinned: Boolean = false): Boolean {
        if (requirePinned && entry.key !in pinned()) return false
        if (installed().none { it.component == entry.component }) return false
        return try {
            context.startActivity(launchIntent().setComponent(entry.component).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            true
        } catch (_: android.content.ActivityNotFoundException) { false }
          catch (_: SecurityException) { false }
    }
}
