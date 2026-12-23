package com.akogi.app

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.view.View
import android.widget.RemoteViews
import java.time.DayOfWeek
import java.time.temporal.TemporalAdjusters

/** Widget 4×2: el mapa de práctica de Perfil, la racha y la púa asomada por el lado. */
class AkogiHeatmapWidget : WidgetBase(328, 164) {
    override fun vista(context: Context, r: Resumen) =
        RemoteViews(context.packageName, R.layout.akogi_heatmap_widget).apply {
            pintarRacha(this, r, Pose.ASOMADA)
            setInt(R.id.widget_tarjeta, "setColorFilter", r.paleta.fondo)
            setTextViewText(R.id.widget_racha, r.racha.toString())
            setViewVisibility(R.id.widget_lateral, View.VISIBLE)
            setViewPadding(R.id.widget_mapa, 0, 0, (LATERAL * context.resources.displayMetrics.density).toInt(), 0)
            setImageViewBitmap(R.id.widget_mapa, dibujar(r))
        }

    override fun descripcion(r: Resumen) = "${r.texto(R.string.widget_nombre_mapa)}: ${super.descripcion(r)}"

    /** Medidas en dp. El mapa va en una imagen: 98 vistas serían demasiadas para un widget. */
    private fun dibujar(r: Resumen): Bitmap {
        val p = r.paleta
        val niveles = intArrayOf(
            p.color(R.attr.akogiSuperficie2), p.color(R.attr.akogiNivel1), p.color(R.attr.akogiNivel2),
            p.color(R.attr.akogiNivel3), p.acento
        )
        val paso = (ALTO - MESES - LEYENDA) / 7
        val lado = paso * 0.82f
        val x0 = INICIALES + (ANCHO - INICIALES - SEMANAS * paso) / 2
        val derecha = x0 + SEMANAS * paso - (paso - lado)

        val imagen = Bitmap.createBitmap((ANCHO * NITIDEZ).toInt(), (ALTO * NITIDEZ).toInt(), Bitmap.Config.ARGB_8888)
        val lienzo = Canvas(imagen).apply { scale(NITIDEZ, NITIDEZ) }
        val relleno = Paint(Paint.ANTI_ALIAS_FLAG)
        val letra = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = p.texto; textSize = 10f }
        fun celda(x: Float, y: Float, lado: Float, pincel: Paint) =
            lienzo.drawRoundRect(x, y, x + lado, y + lado, lado * 0.28f, lado * 0.28f, pincel)

        val inicio = r.hoy.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusWeeks(SEMANAS - 1L)
        for (i in 0 until SEMANAS * 7) {
            val fecha = inicio.plusDays(i.toLong())
            if (fecha > r.hoy) break
            val x = x0 + i / 7 * paso
            val y = MESES + i % 7 * paso
            relleno.color = niveles[r.nivel(fecha)]
            celda(x, y, lado, relleno)
            if (fecha == r.hoy)
                celda(x, y, lado, Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    style = Paint.Style.STROKE; strokeWidth = 1.5f; color = p.texto
                })
        }

        val lunes = List(SEMANAS) { inicio.plusWeeks(it.toLong()) }
        val meses = lunes.indices.filter { it == 0 || lunes[it].month != lunes[it - 1].month }.toMutableList()
        if (meses.size > 1 && meses[1] < 3) meses.removeAt(0) // no cabe junto al siguiente
        for (s in meses) {
            val mes = r.mes(lunes[s])
            lienzo.drawText(mes, minOf(x0 + s * paso, derecha - letra.measureText(mes)), MESES - 5, letra)
        }
        for (d in 0..6) lienzo.drawText(r.inicialMapa(d), x0 - INICIALES, MESES + d * paso + lado / 2 + 3.5f, letra)

        // Leyenda, de derecha a izquierda
        val base = MESES + 7 * paso + 11
        letra.textSize = 9f
        val mas = r.texto(R.string.widget_mas)
        var x = derecha - letra.measureText(mas)
        lienzo.drawText(mas, x, base, letra)
        x -= 3
        for (color in niveles.reversed()) {
            x -= 9
            relleno.color = color
            celda(x, base - 7.5f, 7.5f, relleno)
        }
        val menos = r.texto(R.string.widget_menos)
        lienzo.drawText(menos, x - 4 - letra.measureText(menos), base, letra)
        return imagen
    }

    private companion object {
        /** La columna de la púa: 72 dp desde el borde, menos el margen de 12. */
        const val LATERAL = 60f
        /** El lienzo sin los márgenes ni la columna. */
        const val ANCHO = 244f
        const val ALTO = 140f
        const val NITIDEZ = 4f
        const val INICIALES = 15f
        const val MESES = 15f
        const val LEYENDA = 14f
        const val SEMANAS = 14
    }
}
