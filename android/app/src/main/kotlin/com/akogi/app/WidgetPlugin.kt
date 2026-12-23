package com.akogi.app

import android.content.Context
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/** Guarda el resumen de src/lib/widgetBridge.ts y repinta los widgets al momento. */
@CapacitorPlugin(name = "Widget")
class WidgetPlugin : Plugin() {

    @PluginMethod
    fun actualizar(call: PluginCall) {
        context.getSharedPreferences(Resumen.DATOS, Context.MODE_PRIVATE)
            .edit().putString("resumen", call.getString("resumen")).apply()
        WidgetBase.actualizarTodos(context)
        call.resolve()
    }
}
