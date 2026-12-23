package com.akogi.app

import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.IOException

/**
 * Guarda el respaldo donde elija el usuario: la vista web de Android no descarga archivos (src/lib/respaldo.ts).
 * Va en dos pasos porque Capacitor conserva los datos de la llamada mientras se elige, y un respaldo grande cerraría la aplicación.
 */
@CapacitorPlugin(name = "Archivos")
class ArchivosPlugin : Plugin() {
    private var destino: Uri? = null

    @PluginMethod
    fun elegir(call: PluginCall) {
        val selector = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, call.getString("nombre"))
        try {
            startActivityForResult(call, selector, "alElegir")
        } catch (_: ActivityNotFoundException) {
            call.reject("Este teléfono no tiene selector de archivos")
        }
    }

    @ActivityCallback
    private fun alElegir(call: PluginCall?, resultado: ActivityResult) {
        destino = resultado.data?.data
        call?.resolve(JSObject().put("elegido", destino != null))
    }

    @PluginMethod
    fun escribir(call: PluginCall) {
        try {
            context.contentResolver.openOutputStream(destino!!)!!.use { it.write(call.getString("contenido")!!.toByteArray()) }
            call.resolve()
        } catch (e: IOException) {
            call.reject(e.message)
        } catch (e: RuntimeException) { // sin permiso, sin destino o carpeta que ya no existe
            call.reject(e.message)
        }
    }
}
