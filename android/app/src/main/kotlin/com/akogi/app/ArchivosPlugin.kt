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
import java.io.File
import java.io.IOException
import java.io.OutputStream

/**
 * Guarda un respaldo o una canción donde elija el usuario: la vista web de Android no descarga archivos (src/lib/archivos.ts).
 * El contenido espera en la caché: Android puede cerrar Akogi mientras se elige, y al volver ya no está la página que lo tenía.
 * No viaja con `elegir`, porque Capacitor conserva los datos de esa llamada y un respaldo grande cerraría la aplicación.
 */
@CapacitorPlugin(name = "Archivos")
class ArchivosPlugin : Plugin() {
    private val preparado get() = File(context.cacheDir, "por-guardar")

    @PluginMethod
    fun preparar(call: PluginCall) {
        try {
            preparado.writeText(call.getString("contenido")!!)
            call.resolve()
        } catch (e: IOException) {
            call.reject(e.message)
        }
    }

    @PluginMethod
    fun elegir(call: PluginCall) {
        val selector = Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(call.getString("tipo"))
            .putExtra(Intent.EXTRA_TITLE, call.getString("nombre"))
        try {
            startActivityForResult(call, selector, "alElegir")
        } catch (_: ActivityNotFoundException) {
            preparado.delete()
            call.reject("Este teléfono no tiene selector de archivos")
        }
    }

    @ActivityCallback
    private fun alElegir(call: PluginCall?, resultado: ActivityResult) {
        val destino = resultado.data?.data
        bridge.execute { // fuera del hilo principal: el destino puede ser una nube
            try {
                if (destino != null) abrirVacio(destino)!!.use { salida -> preparado.inputStream().use { it.copyTo(salida) } }
                call?.resolve(JSObject().put("elegido", destino != null))
            } catch (e: IOException) {
                call?.reject(e.message)
            } catch (e: RuntimeException) { // sin permiso o carpeta que ya no existe
                call?.reject(e.message)
            } finally {
                preparado.delete()
            }
        }
    }

    /** Si se reemplaza un respaldo más largo y no se vacía antes, queda detrás el final del viejo y no se puede restaurar. */
    private fun abrirVacio(archivo: Uri): OutputStream? {
        val archivos = context.contentResolver
        return try {
            archivos.openOutputStream(archivo, "rwt") // "w" no siempre vacía desde Android 10, y "wt" lo rechaza Google Drive
        } catch (_: Exception) {
            archivos.openOutputStream(archivo)
        }
    }
}
