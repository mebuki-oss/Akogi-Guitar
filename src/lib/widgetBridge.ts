/** Envía a los widgets de Android un resumen de la práctica. En la web no hace nada. */
import { Capacitor, registerPlugin } from '@capacitor/core'
import { idiomaActual, suscribirIdioma, textosActuales } from '../i18n'
import { aFecha, agruparPorDia, calcularRacha, claveFecha, diaPracticado, minutosDelDia, nivelDePractica, obtenerEstado, sumarDias, suscribir } from './practiceStore'
import { suscribirTema, temaActual } from './tema'

const Widget = registerPlugin<{ actualizar(datos: { resumen: string }): Promise<void> }>('Widget')
/** El mapa muestra unas 12 semanas, y hasta 20 si se ensancha. */
const SEMANAS = 20
let anterior = ''

function enviar() {
  const { sesiones, meta } = obtenerEstado().datos
  const lang = idiomaActual()
  const hoy = claveFecha()
  const porDia = agruparPorDia(sesiones)
  const minutos = (fecha: string) => minutosDelDia(porDia.get(fecha))
  const inicial = new Intl.DateTimeFormat(lang, { weekday: 'narrow' })
  const mes = new Intl.DateTimeFormat(lang, { month: 'short' })
  const start = sumarDias(hoy, -((aFecha(hoy).getDay() + 6) % 7) - 7 * (SEMANAS - 1))
  const levels = []
  for (let f = start; f <= hoy; f = sumarDias(f, 1)) levels.push(nivelDePractica(minutos(f)))

  // Lleva fechas para que el widget cambie de día aunque Akogi no se abra.
  const resumen = JSON.stringify({
    date: hoy,
    streak: calcularRacha(sesiones, hoy),
    minutesToday: Math.floor(minutos(hoy)),
    dailyGoal: meta,
    practicedToday: diaPracticado(porDia.get(hoy)),
    last7Days: [6, 5, 4, 3, 2, 1, 0].map((n) => {
      const date = sumarDias(hoy, -n)
      return { date, label: inicial.format(aFecha(date)), practiced: diaPracticado(porDia.get(date)) }
    }),
    heatmap: {
      start,
      levels: levels.join(''),
      months: Array.from({ length: 12 }, (_, m) => mes.format(new Date(2026, m, 1))),
      days: textosActuales().practica.diasSemana,
    },
    theme: temaActual(),
    lang,
  })
  if (resumen === anterior) return
  anterior = resumen
  Widget.actualizar({ resumen }).catch(() => { anterior = '' })
}

export function vigilarWidget() {
  if (Capacitor.getPlatform() !== 'android') return
  enviar()
  suscribir(enviar)
  suscribirTema(enviar)
  suscribirIdioma(enviar)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && enviar())
}
