package com.akogi.app

import android.content.Context
import android.widget.RemoteViews

/** Widget 3×1: racha y minutos de hoy, con la púa asomada por abajo. */
class AkogiWidget : WidgetBase(308, 84) {
    override fun vista(context: Context, r: Resumen) =
        RemoteViews(context.packageName, R.layout.akogi_widget).apply {
            val p = r.paleta
            pintarRacha(this, r, Pose.SALUDO)
            setTextViewText(R.id.widget_racha, r.dias)
            setTextViewText(R.id.widget_de_racha, r.texto(R.string.widget_de_racha))
            setTextColor(R.id.widget_de_racha, p.texto)
            setTextViewText(R.id.widget_minutos, r.texto(R.string.widget_minutos, r.minutos, r.meta))
            setTextColor(R.id.widget_minutos, p.texto)
            setInt(R.id.widget_barra_fondo, "setColorFilter", p.color(R.attr.akogiBorde))
            setInt(R.id.widget_barra, "setColorFilter", p.acento)
            setInt(R.id.widget_barra, "setImageLevel", 10000 * r.minutos.coerceAtMost(r.meta) / r.meta.coerceAtLeast(1))
        }
}
