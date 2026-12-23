package com.akogi.app

import android.content.Context
import android.widget.RemoteViews

/** Widget 4×2: racha, últimos cinco días y la púa con su guitarra. */
class AkogiStreakWideWidget : WidgetBase(328, 164) {
    override fun vista(context: Context, r: Resumen) =
        RemoteViews(context.packageName, R.layout.akogi_streak_wide_widget).apply {
            pintarRacha(this, r, Pose.GUITARRA)
            setTextViewText(R.id.widget_racha, r.dias)
            removeAllViews(R.id.widget_dias)
            for (dia in r.ultimosDias(5)) addView(R.id.widget_dias, columna(context, r.paleta, dia))
        }

    private fun columna(context: Context, p: Paleta, dia: Dia) =
        RemoteViews(context.packageName, R.layout.widget_dia).apply {
            val (forma, color) = when {
                dia.practicado -> R.drawable.widget_dia_hecho to p.acento
                dia.hoy -> R.drawable.widget_dia_hoy to p.acento
                else -> R.drawable.widget_dia_vacio to p.color(R.attr.akogiBorde)
            }
            setImageViewResource(R.id.dia_forma, forma)
            setInt(R.id.dia_forma, "setColorFilter", color)
            setTextViewText(R.id.dia_inicial, dia.inicial)
            setTextColor(R.id.dia_inicial, if (dia.practicado) p.fondo else p.texto)
            setInt(R.id.dia_hecho, "setColorFilter", p.fondo)
            setInt(R.id.dia_hecho, "setImageAlpha", if (dia.practicado) 255 else 0)
        }
}
