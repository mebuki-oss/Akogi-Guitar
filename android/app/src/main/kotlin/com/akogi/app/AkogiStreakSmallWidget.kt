package com.akogi.app

import android.content.Context
import android.widget.RemoteViews

/** Widget 2×2: racha, frase del momento y la púa de cuerpo entero. */
class AkogiStreakSmallWidget : WidgetBase(164, 168) {
    override fun vista(context: Context, r: Resumen) =
        RemoteViews(context.packageName, R.layout.akogi_streak_small_widget).apply {
            pintarRacha(this, r, if (r.momento == Momento.LOGRADO) Pose.SALTO else Pose.ESPERA)
            setTextViewText(R.id.widget_racha, r.racha.toString())
        }
}
