/** Qué notificaciones deben quedar programadas, a qué hora y con qué mensaje. Sin efectos: recibe datos y devuelve datos (avisos.ts las lleva a Android). */
import type { AjustesLocales } from './ajustesLocales'
import { hechosHoy } from './entrenador'
import { aFecha, agruparPorDia, calcularRacha, claveFecha, diaPracticado, minutosDelDia, sumarDias, type Intento, type Sesion } from './practiceStore'

export const TIPOS = ['recordatorio', 'racha', 'vuelta', 'resumen'] as const
/** Cada tipo tiene su canal de Android y su interruptor en Ajustes. */
export type Tipo = (typeof TIPOS)[number]
export const MENSAJES = [...TIPOS, 'pausa'] as const
/** Cada uno tiene su lista de textos. La pausa es la despedida del canal de vuelta. */
export type Mensaje = (typeof MENSAJES)[number]

/** Android identifica cada aviso con un entero de 32 bits. Son fijos: volver a programar sustituye al anterior. */
const RECORDATORIO = 1001 // más los días que faltan, de 0 a 6
const DIAS = [0, 1, 2, 3, 4, 5, 6]
const RACHA = 2001
const VUELTA: { id: number; dias: number; mensaje: Mensaje }[] = [
  { id: 3001, dias: 1, mensaje: 'vuelta' },
  { id: 3003, dias: 3, mensaje: 'vuelta' },
  { id: 3007, dias: 7, mensaje: 'pausa' }, // el último: hasta que se vuelva a abrir Akogi no hay más
]
const RESUMEN = 4001
export const IDS = [...DIAS.map((n) => RECORDATORIO + n), RACHA, ...VUELTA.map((v) => v.id), RESUMEN]

const MINUTO = 60_000
/** Android solo deja pasar un aviso cada 9 minutos con el teléfono en reposo. */
const ENTRE_AVISOS = 10 * MINUTO
/** De 22:00 a 8:00 solo suena el recordatorio, y solo si el usuario le puso esa hora. */
const FIN_SILENCIO = '08:00'
const SILENCIO = '22:00'
/** Hasta aquí llegan las horas que elige Akogi: deja sitio para separar otro aviso antes de las 22:00. */
export const ULTIMA_HORA = '21:45'
const HORA_RESUMEN = '18:00'
const HORA_VUELTA = '12:00'
/** Si el recordatorio de ese día cae cerca del mediodía. */
const OTRA_HORA_VUELTA = '17:00'
const CERCA = 180 * MINUTO
const TRAS_PRACTICAR = 23.5 * 60 * MINUTO

const aLas = (fecha: string, hora: string) => {
  const d = aFecha(fecha)
  const [h, m] = hora.split(':').map(Number)
  d.setHours(h, m)
  return d.getTime()
}
const acercarAlDia = (fecha: string, at: number) => Math.min(Math.max(at, aLas(fecha, FIN_SILENCIO)), aLas(fecha, ULTIMA_HORA))
const deNoche = (at: number) => {
  const fecha = claveFecha(new Date(at))
  return at < aLas(fecha, FIN_SILENCIO) || at >= aLas(fecha, SILENCIO)
}

type PorDia = Map<string, Sesion[]>

/**
 * 23 horas y media después de la primera práctica del día anterior.
 * Si ese día no hubo, vale la hora de la última vez que se practicó; si no hay ninguna, la hora fija.
 */
function horaInteligente(fecha: string, porDia: PorDia, horaFija: string) {
  const anterior = sumarDias(fecha, -1)
  const ultimo = [...porDia.keys()].filter((dia) => dia <= anterior && diaPracticado(porDia.get(dia))).sort().at(-1)
  if (!ultimo) return acercarAlDia(fecha, aLas(fecha, horaFija))
  const at = new Date(Math.min(...porDia.get(ultimo)!.map((s) => s.inicio ?? s.momento)) + TRAS_PRACTICAR)
  // En días de calendario, para que el cambio de hora no la mueva.
  at.setDate(at.getDate() + Math.round((Date.parse(anterior) - Date.parse(ultimo)) / 86_400_000))
  return acercarAlDia(fecha, at.getTime())
}

/** La semana de lunes a domingo en la que cae ese día. */
export function semanaDe(sesiones: Sesion[], hoy: string) {
  const lunes = sumarDias(hoy, -((aFecha(hoy).getDay() + 6) % 7))
  const porDia = agruparPorDia(sesiones)
  const dias = DIAS.map((n) => porDia.get(sumarDias(lunes, n)))
  return {
    domingo: sumarDias(lunes, 6),
    dias: dias.filter((d) => diaPracticado(d)).length,
    minutos: dias.reduce((total, d) => total + minutosDelDia(d), 0),
  }
}

/** Mensajes ya mostrados de cada tipo, del más antiguo al más reciente. */
export type Vistas = Partial<Record<Mensaje, string[]>>
export const anotarVista = (vistas: Vistas, mensaje: Mensaje, plantilla: string): Vistas =>
  ({ ...vistas, [mensaje]: [...(vistas[mensaje] ?? []).filter((v) => v !== plantilla), plantilla] })

/** La primera que no se ha visto; si ya salieron todas, la que hace más que no sale. */
export const siguientePlantilla = (plantillas: string[], vistas: string[] = []) =>
  plantillas.find((p) => !vistas.includes(p)) ?? vistas.find((v) => plantillas.includes(v))!

export type AjustesPlan = Pick<AjustesLocales,
  'recordatorio' | 'modoRecordatorio' | 'horaRecordatorio' | 'diasRecordatorio' | 'avisoRacha' | 'horaRacha' | 'avisoVuelta' | 'avisoResumen'>
export interface Programado {
  id: number
  tipo: Tipo
  mensaje: Mensaje
  /** Por ejemplo, «racha-2»: el tercer texto de la lista, en cualquier idioma. */
  plantilla: string
  at: number
}
interface Datos {
  ahora: number
  ajustes: AjustesPlan
  sesiones: Sesion[]
  intentos: Intento[]
  vistas: Vistas
  /** Cuántos textos tiene cada mensaje. */
  plantillas: Record<Mensaje, number>
}

export function planificar({ ahora, ajustes, sesiones, intentos, vistas, plantillas }: Datos): Programado[] {
  const hoy = claveFecha(new Date(ahora))
  const porDia = agruparPorDia(sesiones)
  // Un minuto anotado, una tarea de la rutina o un ejercicio del entrenador: con cualquiera, hoy ya no se insiste.
  const practicado = diaPracticado(porDia.get(hoy)) || hechosHoy(intentos, hoy).size > 0
  /** El primer día que puede quedarse sin práctica. La racha y la vuelta cuentan desde él, por si no se vuelve a abrir Akogi. */
  const pendiente = practicado ? sumarDias(hoy, 1) : hoy
  const lista: Omit<Programado, 'plantilla'>[] = []

  /** Lo pone a su hora o en el hueco libre más cercano. Lo que ya pasó no se programa: sonaría al instante. */
  const colocar = (id: number, tipo: Tipo, mensaje: Mensaje, hora: number) => {
    if (hora <= ahora) return
    const at = [0, 1, -1, 2, -2, 3, -3]
      .map((salto) => hora + salto * ENTRE_AVISOS)
      .find((t) => t > ahora && !deNoche(t) && lista.every((p) => Math.abs(p.at - t) >= ENTRE_AVISOS))
    if (at) lista.push({ id, tipo, mensaje, at })
  }

  // El recordatorio va primero: su hora manda, y los demás se apartan.
  if (ajustes.recordatorio)
    for (const n of practicado ? DIAS.slice(1) : DIAS) {
      const fecha = sumarDias(hoy, n)
      if (!ajustes.diasRecordatorio.includes(aFecha(fecha).getDay() + 1)) continue
      const at = ajustes.modoRecordatorio === 'inteligente' ? horaInteligente(fecha, porDia, ajustes.horaRecordatorio) : aLas(fecha, ajustes.horaRecordatorio)
      if (at > ahora) lista.push({ id: RECORDATORIO + n, tipo: 'recordatorio', mensaje: 'recordatorio', at })
    }

  if (ajustes.avisoRacha && calcularRacha(sesiones, pendiente) >= 1) colocar(RACHA, 'racha', 'racha', aLas(pendiente, ajustes.horaRacha))

  const semana = semanaDe(sesiones, hoy)
  if (ajustes.avisoResumen && semana.dias) colocar(RESUMEN, 'resumen', 'resumen', aLas(semana.domingo, HORA_RESUMEN))

  if (ajustes.avisoVuelta)
    for (const { id, dias, mensaje } of VUELTA) {
      const fecha = sumarDias(pendiente, dias)
      const mediodia = aLas(fecha, HORA_VUELTA)
      const libre = lista.every((p) => Math.abs(p.at - mediodia) >= CERCA)
      colocar(id, 'vuelta', mensaje, libre ? mediodia : aLas(fecha, OTRA_HORA_VUELTA))
    }

  // En el orden en que van a sonar, cada mensaje cuenta como visto para el siguiente.
  let previstas = vistas
  return lista.sort((a, b) => a.at - b.at).map((p) => {
    const plantilla = siguientePlantilla(Array.from({ length: plantillas[p.mensaje] }, (_, n) => `${p.mensaje}-${n}`), previstas[p.mensaje])
    previstas = anotarVista(previstas, p.mensaje, plantilla)
    return { ...p, plantilla }
  })
}
