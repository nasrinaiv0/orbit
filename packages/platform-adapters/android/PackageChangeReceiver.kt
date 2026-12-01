package com.orbit.launcher.overlay

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Automatically detects newly downloaded or uninstalled applications on the Android device
 * and notifies FloatingEdgeOverlayService to refresh the real app list.
 */
class PackageChangeReceiver(private val onPackagesChanged: () -> Unit) : BroadcastReceiver() {
    override fun onReceive(context: Context?, intent: Intent?) {
        when (intent?.action) {
            Intent.ACTION_PACKAGE_ADDED,
            Intent.ACTION_PACKAGE_REMOVED,
            Intent.ACTION_PACKAGE_REPLACED -> onPackagesChanged()
        }
    }
}
