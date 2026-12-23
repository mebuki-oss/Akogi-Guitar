package com.akogi.app

import android.app.ActivityManager
import android.app.usage.UsageStatsManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/** Lo que Android permite a los avisos de Akogi, y la pantalla de ajustes donde se cambia (src/lib/avisos.ts). */
@CapacitorPlugin(name = "Avisos")
class AvisosPlugin : Plugin() {

    @PluginMethod
    fun estado(call: PluginCall) {
        val desde9 = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
        call.resolve(
            JSObject()
                .put("bateriaLibre", context.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName))
                .put("restringida", desde9 && context.getSystemService(ActivityManager::class.java).isBackgroundRestricted)
                .put("grupo", if (desde9) context.getSystemService(UsageStatsManager::class.java).appStandbyBucket else 0)
                .put("telefono", "${Build.MANUFACTURER} ${Build.MODEL} · Android ${Build.VERSION.RELEASE}")
        )
    }

    @PluginMethod
    fun abrir(call: PluginCall) {
        val ficha = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
        val avisos = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        try {
            activity.startActivity(if (call.getString("pantalla") == "notificaciones") avisos else ficha)
        } catch (_: ActivityNotFoundException) {
            activity.startActivity(ficha)
        }
        call.resolve()
    }
}
