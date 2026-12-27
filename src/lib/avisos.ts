/** Notificaciones de Android: recordatorio diario, mensaje de ánimo, racha en peligro y resumen semanal. En la web solo se guarda la preferencia. */
import type { LocalNotificationSchema } from '@capacitor/local-notifications'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { useSyncExternalStore } from 'react'
import { suscribirIdioma, textosActuales } from '../i18n'
import { ajustesLocales, cambiarAjuste, suscribirAjustes } from './ajustesLocales'
import { aFecha, agruparPorDia, calcularRacha, claveFecha, diaPracticado, formatearMinutos, minutosDelDia, obtenerEstado, sumarDias, suscribir } from './practiceStore'

export const avisosDisponibles = Capacitor.getPlatform() === 'android'

export interface EstadoAndroid {
  /** Batería «Sin restricciones»: Android no cierra Akogi ni retrasa sus avisos. */
  bateriaLibre: boolean
  restringida: boolean
  grupo: number
  telefono: string
}
const Android = registerPlugin<{
  estado(): Promise<EstadoAndroid>
  abrir(o: { pantalla: 'notificaciones' | 'ficha' }): Promise<void>
}>('Avisos')
export const estadoAndroid = () => Android.estado()
/** «ficha» es la página de Akogi en los ajustes del teléfono, donde está la batería. */
export const abrirEnAndroid = (pantalla: 'notificaciones' | 'ficha') => void Android.abrir({ pantalla }).catch(() => {})

/** Devuelve el módulo, no el complemento: una promesa que resuelve en un complemento de Capacitor no termina nunca. */
export const cargarAvisos = () => import('@capacitor/local-notifications')

/* ---------- Tipos ---------- */

export const TIPOS = ['recordatorio', 'animo', 'racha', 'resumen'] as const
export type Tipo = (typeof TIPOS)[number]

/** Android fija la importancia y la vibración al crear el canal: para cambiarlas hace falta otro id. */
export const canalDe = (tipo: Tipo) => `akogi-${tipo}`
const CANAL_ANTIGUO = 'recordatorio'
/** Un aviso semanal por cada día (1 = domingo): así se puede callar solo el de hoy sin perder los demás. */
const DIAS = [1, 2, 3, 4, 5, 6, 7]
const RACHA = 20
const RESUMEN = 30
/** Más el día de la semana: los mensajes de los próximos siete días. */
const ANIMO = 40
/** Las semanas siguientes del recordatorio callado hoy: Android no repite un aviso con fecha. */
const SEMANAS = [1, 2, 3, 4, 5, 6, 7, 8]
const CALLADO = 50
const IDS = [...DIAS, RACHA, RESUMEN, ...DIAS.map((_, n) => ANIMO + n), ...SEMANAS.map((n) => CALLADO + n)]
const RACHA_MINIMA = 2
const HORA_RESUMEN = '18:00'

const aLas = (fecha: string, hora: string) => {
  const d = aFecha(fecha)
  const [h, m] = hora.split(':').map(Number)
  d.setHours(h, m)
  return d
}

function semanaActual() {
  const hoy = claveFecha()
  const lunes = sumarDias(hoy, -((aFecha(hoy).getDay() + 6) % 7))
  const porDia = agruparPorDia(obtenerEstado().datos.sesiones)
  const dias = DIAS.map((_, n) => porDia.get(sumarDias(lunes, n)))
  return {
    domingo: sumarDias(lunes, 6),
    dias: dias.filter((d) => diaPracticado(d)).length,
    minutos: dias.reduce((total, d) => total + minutosDelDia(d), 0),
  }
}

type Contenido = Omit<LocalNotificationSchema, 'id'>
/** largeBody permite desplegar la notificación y leer el texto entero. */
const componer = (tipo: Tipo, title: string, body: string): Contenido =>
  ({ channelId: canalDe(tipo), smallIcon: 'ic_recordatorio', iconColor: '#E2AA50', title, body, largeBody: body })

/** El mensaje lo elige la fecha: cambia cada día y no varía aunque se vuelva a programar. */
function animoPara(fecha: string): Contenido {
  const t = textosActuales()
  const { general, racha, practicado } = t.avisos.animo
  const { sesiones } = obtenerEstado().datos
  const hoy = claveFecha()
  const deHoy = agruparPorDia(sesiones).get(hoy)
  const dias = calcularRacha(sesiones, hoy)
  const elegir = (titulo: string, textos: string[]) => componer('animo', titulo, textos[(Date.parse(fecha) / 86_400_000) % textos.length])
  if (fecha === hoy && diaPracticado(deHoy)) return elegir(practicado.titulo(formatearMinutos(minutosDelDia(deHoy), t)), practicado.textos)
  // Mañana la racha solo sigue viva si hoy se practicó; más allá no se puede saber.
  const viva = fecha === hoy || (fecha === sumarDias(hoy, 1) && diaPracticado(deHoy))
  return viva && dias >= RACHA_MINIMA ? elegir(racha.titulo(dias), racha.textos) : elegir(general.titulo, general.textos)
}

/** Todos los mensajes de ánimo, para revisarlos en el panel de desarrollo. */
export function mensajesAnimo(): Contenido[] {
  const t = textosActuales()
  const { general, racha, practicado } = t.avisos.animo
  return [
    ...general.textos.map((texto) => componer('animo', general.titulo, texto)),
    ...racha.textos.map((texto) => componer('animo', racha.titulo(5), texto)),
    ...practicado.textos.map((texto) => componer('animo', practicado.titulo(formatearMinutos(20, t)), texto)),
  ]
}

/** Título, texto, canal e icono de cada tipo, con los datos de ahora. */
export function contenido(tipo: Tipo): Contenido {
  const t = textosActuales()
  if (tipo === 'animo') return animoPara(claveFecha())
  if (tipo === 'recordatorio') return componer(tipo, t.avisos.recordatorio.titulo, t.avisos.recordatorio.texto)
  if (tipo === 'racha') {
    const racha = calcularRacha(obtenerEstado().datos.sesiones, claveFecha())
    return componer(tipo, t.avisos.racha.titulo(racha), t.avisos.racha.texto)
  }
  const { dias, minutos } = semanaActual()
  return componer(tipo, t.avisos.resumen.titulo, t.avisos.resumen.texto(dias, formatearMinutos(minutos, t)))
}

export async function crearCanales() {
  const { ajustes } = textosActuales()
  const { LocalNotifications } = await cargarAvisos()
  const nombres = { recordatorio: ajustes.recordatorio, animo: ajustes.avisoAnimo, racha: ajustes.avisoRacha, resumen: ajustes.avisoResumen }
  for (const tipo of TIPOS) {
    const importante = tipo !== 'resumen' // el resumen no salta sobre la pantalla ni vibra
    await LocalNotifications.createChannel({ id: canalDe(tipo), name: nombres[tipo], importance: importante ? 4 : 3, vibration: importante })
  }
  await LocalNotifications.deleteChannel({ id: CANAL_ANTIGUO })
}

/** Horas programadas del mensaje de ánimo: así nunca hay dos el mismo día, aunque se cambie la hora después de salir. */
const CLAVE_ANIMO = 'seis-cuerdas:animo'
function animosDeHoyYaSalidos(): number[] {
  try {
    const horas: unknown[] = JSON.parse(localStorage.getItem(CLAVE_ANIMO) ?? '[]')
    return horas.filter((h): h is number => typeof h === 'number' && h <= Date.now() && claveFecha(new Date(h)) === claveFecha())
  } catch {
    return []
  }
}
function anotarAnimos(lista: LocalNotificationSchema[]) {
  const proximos = lista.flatMap((n) => (n.id >= ANIMO && n.schedule?.at ? n.schedule.at.getTime() : []))
  try {
    localStorage.setItem(CLAVE_ANIMO, JSON.stringify([...animosDeHoyYaSalidos(), ...proximos]))
  } catch { /* sin almacenamiento */ }
}

/** Todo lo que debe quedar programado según los ajustes y la práctica de hoy. */
function pendientes(exacta: boolean): LocalNotificationSchema[] {
  const { recordatorio, horaRecordatorio, diasRecordatorio, avisoAnimo, horaAnimo, avisoRacha, horaRacha, avisoResumen } = ajustesLocales()
  const { sesiones } = obtenerEstado().datos
  const hoy = claveFecha()
  const practicado = diaPracticado(agruparPorDia(sesiones).get(hoy))
  const lista: LocalNotificationSchema[] = []

  if (recordatorio) {
    const [hour, minute] = horaRecordatorio.split(':').map(Number)
    // Hoy ya practicó y aún no ha sonado: el de este día se salta hoy y vuelve la semana que viene.
    const callar = practicado && aLas(hoy, horaRecordatorio).getTime() > Date.now()
    for (const weekday of diasRecordatorio) {
      const aviso = { ...contenido('recordatorio'), isExactNotification: exacta }
      if (callar && weekday === aFecha(hoy).getDay() + 1)
        for (const n of SEMANAS) lista.push({ ...aviso, id: CALLADO + n, schedule: { at: aLas(sumarDias(hoy, 7 * n), horaRecordatorio), allowWhileIdle: true } })
      else lista.push({ ...aviso, id: weekday, schedule: { on: { weekday, hour, minute, second: 0 }, allowWhileIdle: true } })
    }
  }
  // Una fecha pasada sonaría al instante: esos avisos no se programan.
  const programarUna = (aviso: Contenido, id: number, at: Date, isExactNotification: boolean) => {
    if (at.getTime() > Date.now()) lista.push({ ...aviso, id, isExactNotification, schedule: { at, allowWhileIdle: true } })
  }
  if (avisoAnimo)
    // Siete días por delante: quien lleva una semana sin abrir Akogi deja de recibirlos.
    for (let n = animosDeHoyYaSalidos().length ? 1 : 0; n < 7; n++) {
      const fecha = sumarDias(hoy, n)
      programarUna(animoPara(fecha), ANIMO + aFecha(fecha).getDay(), aLas(fecha, horaAnimo), exacta)
    }
  if (avisoRacha && calcularRacha(sesiones, hoy) >= RACHA_MINIMA)
    programarUna(contenido('racha'), RACHA, aLas(practicado ? sumarDias(hoy, 1) : hoy, horaRacha), exacta)
  const semana = semanaActual()
  if (avisoResumen && semana.dias) programarUna(contenido('resumen'), RESUMEN, aLas(semana.domingo, HORA_RESUMEN), false)
  return lista
}

/* ---------- Estado ---------- */

/** Lo que Android impide; mientras no se sepa, nada. */
const SIN_PROBLEMAS = { bloqueado: false, inexacta: false, bateria: false }
let problemas = SIN_PROBLEMAS
let anterior = ''
let cola = Promise.resolve()
const oyentes = new Set<() => void>()
const publicar = (nuevos: typeof SIN_PROBLEMAS) => {
  if (JSON.stringify(nuevos) === JSON.stringify(problemas)) return
  problemas = nuevos
  oyentes.forEach((f) => f())
}
export const useProblemasAvisos = () =>
  useSyncExternalStore((f) => { oyentes.add(f); return () => void oyentes.delete(f) }, () => problemas)

async function programar() {
  const ajustes = ajustesLocales()
  if (!ajustes.avisos && anterior === 'apagado') return
  const { LocalNotifications } = await cargarAvisos()
  const cancelar = async (ids: number[]) => {
    if (ids.length) await LocalNotifications.cancel({ notifications: ids.map((id) => ({ id })) }) // una lista vacía da error
  }
  if (!ajustes.avisos) {
    await cancelar(IDS)
    anotarAnimos([])
    publicar(SIN_PROBLEMAS)
    anterior = 'apagado'
    return
  }

  const permitido = (await LocalNotifications.checkPermissions()).display === 'granted'
  const exacta = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted'
  const { bateriaLibre } = await estadoAndroid()
  if (permitido) await crearCanales()
  const activos = { recordatorio: ajustes.recordatorio, animo: ajustes.avisoAnimo, racha: ajustes.avisoRacha, resumen: ajustes.avisoResumen }
  const { channels } = await LocalNotifications.listChannels()
  const canalApagado = TIPOS.some((tipo) => activos[tipo] && channels.some((c) => c.id === canalDe(tipo) && Number(c.importance) === 0))
  publicar({ bloqueado: !permitido || canalApagado, inexacta: !exacta, bateria: !bateriaLibre })
  if (!permitido) return

  const lista = pendientes(exacta)
  const firma = JSON.stringify(lista)
  if (firma === anterior) return
  await cancelar(IDS.filter((id) => !lista.some((n) => n.id === id)))
  if (lista.length) await LocalNotifications.schedule({ notifications: lista })
  anotarAnimos(lista)
  anterior = firma
}

const actualizar = () => {
  cola = cola.then(programar).catch(() => {}) // se reintenta con el próximo cambio o al volver
}

/* ---------- Acciones ---------- */

/** Al activarlos se pide el permiso; si se niega, la preferencia queda y se explica cómo permitirlos. */
export async function cambiarAvisos(avisos: boolean) {
  if (avisos && avisosDisponibles) await cargarAvisos().then(({ LocalNotifications }) => LocalNotifications.requestPermissions()).catch(() => {})
  cambiarAjuste({ avisos })
}

/** Primero la ventana de Android; si ya no la muestra o lo apagado es un tipo, sus ajustes. */
export async function permitirAvisos() {
  const { LocalNotifications } = await cargarAvisos()
  const permitido = async (p: Promise<{ display: string }>) => (await p).display === 'granted'
  if ((await permitido(LocalNotifications.checkPermissions())) || !(await permitido(LocalNotifications.requestPermissions())))
    abrirEnAndroid('notificaciones')
  actualizar()
}

export const permitirHoraExacta = () =>
  cargarAvisos().then(({ LocalNotifications }) => LocalNotifications.changeExactNotificationSetting()).then(actualizar, () => {})

export function vigilarAvisos() {
  if (!avisosDisponibles) return
  actualizar()
  suscribir(actualizar)
  suscribirAjustes(actualizar)
  suscribirIdioma(actualizar)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && actualizar())
}
