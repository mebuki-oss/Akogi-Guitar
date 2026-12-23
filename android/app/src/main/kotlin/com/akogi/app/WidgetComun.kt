package com.akogi.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.RectF
import android.os.Build
import android.os.Bundle
import android.util.DisplayMetrics
import android.util.TypedValue
import android.view.ContextThemeWrapper
import android.view.View
import android.widget.FrameLayout
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import java.time.LocalDate
import java.time.LocalTime
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlin.math.roundToInt
import kotlin.math.sqrt
import kotlin.random.Random
import org.json.JSONArray
import org.json.JSONObject

/** Cómo va el día: decide la frase y la cara de la púa. */
enum class Momento(val frase: Int, val mascota: Int) {
    DORMIDA(0, R.drawable.mascot_sleep), // su frase sale de widget_dormida
    CALMA(R.string.widget_calma, R.drawable.mascot_calm),
    LOGRADO(R.string.widget_logrado, R.drawable.mascot_celebrate),
    URGENTE(R.string.widget_urgente, R.drawable.mascot_urgent)
}

/**
 * Postura de la púa, distinta en cada widget. Las capas (drawable/pose_*.xml) llevan brazos, piernas y guitarra.
 * Medidas en las unidades del dibujo: la púa ocupa 200 de ancho; la ventana es lo que se ve tras girarla.
 */
enum class Pose(val detras: Int, val delante: Int, val giro: Float, val ventana: RectF, val saluda: Boolean = false) {
    SALUDO(R.drawable.pose_saludo, 0, -7f, RectF(-12f, 8f, 190f, 130f), true),
    ESPERA(R.drawable.pose_espera, 0, 0f, RectF(-8f, 14f, 208f, 204f)),
    SALTO(R.drawable.pose_salto, 0, 7f, RectF(-10f, 6f, 210f, 204f)),
    GUITARRA(R.drawable.pose_guitarra_piernas, R.drawable.pose_guitarra, -5f, RectF(2f, 10f, 214f, 208f)),
    ASOMADA(R.drawable.pose_asomada, 0, -14f, RectF(-10f, 12f, 152f, 184f), true)
}

class Dia(val inicial: String, val practicado: Boolean, val hoy: Boolean)

/** Último resumen de src/lib/widgetBridge.ts, puesto al día: puede ser de ayer o de hace semanas. */
class Resumen(context: Context) {
    private val json = JSONObject(
        context.getSharedPreferences(DATOS, Context.MODE_PRIVATE).getString("resumen", null) ?: "{}"
    )
    private val mapa = json.optJSONObject("heatmap") ?: JSONObject()
    private val semana = (json.optJSONArray("last7Days") ?: JSONArray()).let { a ->
        List(a.length()) { a.getJSONObject(it) }.associateBy { LocalDate.parse(it.getString("date")) }
    }
    private val deHoy = json.optString("date") == LocalDate.now().toString()

    val hoy: LocalDate = LocalDate.now()
    val minutos = if (deHoy) json.optInt("minutesToday") else 0
    val meta = json.optInt("dailyGoal", 15)
    val practicadoHoy = deHoy && json.optBoolean("practicedToday")
    /** Sin practicar ni hoy ni ayer, la racha ya se perdió. */
    val racha = if (practicado(hoy) || practicado(hoy.minusDays(1))) json.optInt("streak") else 0
    val momento = when {
        practicadoHoy -> Momento.LOGRADO
        racha == 0 -> Momento.DORMIDA
        LocalTime.now().hour >= HORA_URGENTE -> Momento.URGENTE
        else -> Momento.CALMA
    }
    val paleta = Paleta(context, json.optString("theme"))

    /** Textos en el idioma elegido en Akogi, que puede no ser el del teléfono. */
    private val textos = json.optString("lang").let { lang ->
        if (lang.isEmpty()) context
        else context.createConfigurationContext(
            Configuration(context.resources.configuration).apply { setLocale(Locale.forLanguageTag(lang)) }
        )
    }
    fun texto(id: Int, vararg datos: Any): String = textos.getString(id, *datos)
    /** Con espacio de no separación: si falta sitio, el número no se queda sin «días». */
    val dias: String = textos.resources.getQuantityString(R.plurals.widget_dias, racha, racha).replace(' ', '\u00A0')

    /** Dormida, una frase al azar que cambia cada hora; así no salta cada vez que se repinta. */
    val frase: String =
        if (momento == Momento.DORMIDA)
            textos.resources.getStringArray(R.array.widget_dormida)
                .random(Random(hoy.toEpochDay() * 24 + LocalTime.now().hour))
        else texto(momento.frase)

    private fun practicado(fecha: LocalDate) = semana[fecha]?.optBoolean("practiced") == true

    fun ultimosDias(n: Int) = (n - 1 downTo 0).map { hoy.minusDays(it.toLong()) }.map { fecha ->
        val inicial = semana.entries.find { it.key.dayOfWeek == fecha.dayOfWeek }?.value?.optString("label")
        Dia(inicial.orEmpty(), practicado(fecha), fecha == hoy)
    }

    /** Intensidad de 0 a 4; lo que quede fuera del resumen es 0. */
    fun nivel(fecha: LocalDate): Int {
        val inicio = mapa.optString("start").ifEmpty { return 0 }
        val i = ChronoUnit.DAYS.between(LocalDate.parse(inicio), fecha).toInt()
        return mapa.optString("levels").getOrNull(i)?.digitToInt() ?: 0
    }
    fun mes(fecha: LocalDate) = mapa.optJSONArray("months")?.optString(fecha.monthValue - 1).orEmpty()
    /** Solo algunos días llevan inicial, como en Perfil. 0 es lunes. */
    fun inicialMapa(dia: Int) = mapa.optJSONArray("days")?.optString(dia).orEmpty()

    companion object {
        const val DATOS = "akogi_widget"
        private const val HORA_URGENTE = 18
    }
}

/** Colores del tema activo (res/values/widget_temas.xml). */
class Paleta(context: Context, tema: String) {
    private val vestido = ContextThemeWrapper(
        context,
        when (tema) {
            "aizome" -> R.style.Akogi_Aizome
            "koke" -> R.style.Akogi_Koke
            "ume" -> R.style.Akogi_Ume
            "washi" -> R.style.Akogi_Washi
            else -> R.style.Akogi_Hinoki
        }
    )
    fun color(atributo: Int): Int =
        TypedValue().also { vestido.theme.resolveAttribute(atributo, it, true) }.data

    val fondo = color(R.attr.akogiFondo)
    val texto = color(R.attr.akogiTexto)
    val acento = color(R.attr.akogiAcento)

    /** El inicio no puede leer los colores del tema, así que el dibujo se le entrega ya pintado. */
    fun pintar(mascota: Int, pose: Pose, ancho: Int, brazos: Boolean): Bitmap {
        val v = pose.ventana
        val e = ancho / v.width()
        val imagen = Bitmap.createBitmap(ancho, (v.height() * e).toInt(), Bitmap.Config.ARGB_8888)
        val lienzo = Canvas(imagen).apply {
            translate(-v.left * e, -v.top * e)
            rotate(pose.giro, 100 * e, 99 * e)
        }
        fun capa(dibujo: Int, x: Int, y: Int, ancho: Int) {
            if (dibujo == 0) return
            val d = ContextCompat.getDrawable(vestido, dibujo)!!
            val alto = ancho * d.intrinsicHeight / d.intrinsicWidth
            d.setBounds((x * e).toInt(), (y * e).toInt(), ((x + ancho) * e).toInt(), ((y + alto) * e).toInt())
            d.draw(lienzo)
        }
        if (brazos) capa(pose.detras, -40, -20, 280) // dormida no saluda
        capa(mascota, 0, 14, 200)
        capa(pose.delante, -40, -20, 280)
        return imagen
    }
}

/**
 * Lo común a los widgets: leer el resumen, dibujar cada uno y abrir Akogi al tocarlo.
 *
 * Cada widget se compone siempre sobre el mismo lienzo ([ancho] × [alto] dp) y se entrega como imagen. El inicio
 * solo la agranda o la encoge, así que la forma y el contenido no dependen de la pantalla ni del tamaño de letra.
 */
abstract class WidgetBase(private val ancho: Int, private val alto: Int) : AppWidgetProvider() {

    protected abstract fun vista(context: Context, r: Resumen): RemoteViews

    /** Lo que lee TalkBack: en una imagen no hay textos. */
    protected open fun descripcion(r: Resumen) =
        "${r.dias} ${r.texto(R.string.widget_de_racha)}. ${r.texto(R.string.widget_minutos, r.minutos, r.meta)}. ${r.frase}"

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        if (ids.isEmpty()) return
        val fijo = contextoFijo(context)
        val r = Resumen(fijo)
        val abrir = PendingIntent.getActivity(
            context, 0,
            Intent(context, MainActivity::class.java)
                .setAction(Intent.ACTION_MAIN)
                .addCategory(Intent.CATEGORY_LAUNCHER)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        for (id in ids) {
            val escala = escala(manager.getAppWidgetOptions(id), context.resources.displayMetrics.density)
            val lienzo = RemoteViews(context.packageName, R.layout.widget_lienzo)
            lienzo.setImageViewBitmap(R.id.widget_lienzo, dibujar(fijo, vista(fijo, r), escala))
            lienzo.setContentDescription(R.id.widget_lienzo, descripcion(r))
            lienzo.setOnClickPendingIntent(android.R.id.background, abrir)
            manager.updateAppWidget(id, lienzo)
        }
    }

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, opciones: Bundle) =
        onUpdate(context, manager, intArrayOf(id))

    /** Misma densidad y tamaño de letra en todos los teléfonos. */
    private fun contextoFijo(context: Context) = context.createConfigurationContext(
        Configuration(context.resources.configuration).apply {
            densityDpi = DisplayMetrics.DENSITY_XXHIGH
            fontScale = 1f
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) fontWeightAdjustment = 0
        }
    )

    /** Píxeles por dp del lienzo para que llene su hueco sin perder nitidez. */
    private fun escala(hueco: Bundle, densidad: Float): Float {
        fun cabe(claveAncho: String, claveAlto: String) =
            minOf(hueco.getInt(claveAncho) / ancho.toFloat(), hueco.getInt(claveAlto) / alto.toFloat())
        val vertical = cabe(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)
        val apaisado = cabe(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT)
        val llena = maxOf(vertical, apaisado).takeIf { it > 0 } ?: 1f
        // Android rechaza el widget si la imagen ocupa demasiado.
        return minOf(llena * densidad, sqrt(PIXELES_MAX / (ancho * alto)))
    }

    private fun dibujar(fijo: Context, vista: RemoteViews, escala: Float): Bitmap {
        val densidad = fijo.resources.displayMetrics.density
        val w = (ancho * densidad).roundToInt()
        val h = (alto * densidad).roundToInt()
        val tarjeta = vista.apply(fijo, FrameLayout(fijo))
        tarjeta.measure(
            View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY)
        )
        tarjeta.layout(0, 0, w, h)
        val imagen =
            Bitmap.createBitmap((ancho * escala).roundToInt(), (alto * escala).roundToInt(), Bitmap.Config.ARGB_8888)
        tarjeta.draw(Canvas(imagen).apply { scale(imagen.width / w.toFloat(), imagen.height / h.toFloat()) })
        return imagen
    }

    /** Tarjeta, llama, frase y mascota de los widgets de racha. Lo que no esté en el diseño de uno se ignora. */
    protected fun pintarRacha(vista: RemoteViews, r: Resumen, pose: Pose) {
        val p = r.paleta
        val llama = when (r.momento) {
            Momento.LOGRADO -> p.acento
            Momento.URGENTE -> p.color(R.attr.akogiAcento2)
            Momento.CALMA, Momento.DORMIDA -> p.color(R.attr.akogiTextoSuave)
        }
        // El fondo siempre es del tema: mezclado con el acento, el azul o el morado acababan en marrón.
        val despierta = r.momento == Momento.LOGRADO || r.momento == Momento.URGENTE
        val fondo = if (despierta) p.color(R.attr.akogiSuperficie2) else p.fondo
        vista.setInt(R.id.widget_tarjeta, "setColorFilter", fondo)
        vista.setInt(R.id.widget_llama, "setColorFilter", llama)
        vista.setTextColor(R.id.widget_racha, p.texto)
        vista.setTextViewText(R.id.widget_frase, r.frase)
        vista.setTextColor(R.id.widget_frase, p.texto)
        vista.setImageViewBitmap(R.id.widget_mascota, p.pintar(r.momento.mascota, pose, 440, r.momento != Momento.DORMIDA || !pose.saluda))
    }

    companion object {
        private const val PIXELES_MAX = 1_000_000f

        fun actualizarTodos(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            for (w in listOf(AkogiWidget(), AkogiStreakSmallWidget(), AkogiStreakWideWidget(), AkogiHeatmapWidget()))
                w.onUpdate(context, manager, manager.getAppWidgetIds(ComponentName(context, w.javaClass)))
        }
    }
}
