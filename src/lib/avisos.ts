/** Notificaciones de Android: qué dicen, por qué canal llegan y cuándo se vuelven a programar. En la web solo se guarda la preferencia. */
import type { LocalNotificationSchema } from '@capacitor/local-notifications'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { useSyncExternalStore } from 'react'
import { idiomaActual, suscribirIdioma, textosActuales } from '../i18n'
import { ajustesLocales, cambiarAjuste, suscribirAjustes } from './ajustesLocales'
import { onboardingAbierto, suscribirOnboarding } from './onboarding'
import { anotarVista, IDS, MENSAJES, planificar, semanaDe, TIPOS, type Mensaje, type Programado, type Tipo, type Vistas } from './planAvisos'
import { calcularRacha, claveFecha, formatearMinutos, obtenerEstado, suscribir } from './practiceStore'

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

/* ---------- Canales ---------- */

/** Android fija la importancia y la vibración al crear el canal: para cambiarlas hace falta otro id. */
const CANALES: Record<Tipo, { id: string; importance: 2 | 3 | 5 }> = {
  recordatorio: { id: 'akogi_routine', importance: 5 },
  racha: { id: 'akogi_streak', importance: 5 },
  vuelta: { id: 'akogi_comeback', importance: 3 }, // suena, pero no salta sobre la pantalla
  resumen: { id: 'akogi_weekly', importance: 2 }, // ni suena ni vibra
}
export const canalDe = (tipo: Tipo) => CANALES[tipo].id
/** Hasta la 4.3. */
const CANALES_ANTIGUOS = ['recordatorio', 'akogi-recordatorio', 'akogi-animo', 'akogi-racha', 'akogi-resumen']
const IDS_ANTIGUOS = [1, 2, 3, 4, 5, 6, 7, 20, 30, 40, 41, 42, 43, 44, 45, 46, 51, 52, 53, 54, 55, 56, 57, 58]

/** Con qué idioma se crearon: al cambiarlo, Android les cambia el nombre. */
let canalesEn = ''
export async function crearCanales() {
  const idioma = idiomaActual()
  if (canalesEn === idioma) return
  const { ajustes } = textosActuales()
  const { LocalNotifications } = await cargarAvisos()
  const nombres = { recordatorio: ajustes.recordatorio, racha: ajustes.avisoRacha, vuelta: ajustes.avisoVuelta, resumen: ajustes.avisoResumen }
  for (const tipo of TIPOS) await LocalNotifications.createChannel({ ...CANALES[tipo], name: nombres[tipo], vibration: CANALES[tipo].importance === 5 })
  if (!canalesEn) for (const id of CANALES_ANTIGUOS) await LocalNotifications.deleteChannel({ id })
  canalesEn = idioma
}

/* ---------- Mensajes ---------- */

const cuantos = () => {
  const { avisos } = textosActuales()
  return Object.fromEntries(MENSAJES.map((m) => [m, avisos[m].length])) as Record<Mensaje, number>
}

type Contenido = Omit<LocalNotificationSchema, 'id'>
/** Título, texto, canal, icono y pestaña que abre cada mensaje, con los datos de ahora. */
export function contenido(mensaje: Mensaje, n: number): Contenido {
  const t = textosActuales()
  const { sesiones } = obtenerEstado().datos
  const semana = semanaDe(sesiones, claveFecha())
  const { titulo, texto } =
    mensaje === 'racha' ? t.avisos.racha[n](calcularRacha(sesiones, claveFecha()))
    : mensaje === 'resumen' ? t.avisos.resumen[n](semana.dias, formatearMinutos(semana.minutos, t))
    : t.avisos[mensaje][n]
  return {
    channelId: canalDe(mensaje === 'pausa' ? 'vuelta' : mensaje),
    smallIcon: 'ic_recordatorio',
    iconColor: '#E2AA50',
    title: titulo,
    body: texto,
    largeBody: texto, // permite desplegarla y leer el texto entero
    extra: { targetTab: mensaje === 'resumen' ? 'perfil' : 'rutina' }, // lo lee useAvisoTocado.ts
    isExactNotification: false, // Android elige el momento y gasta menos batería
  }
}
/** Todos, para revisarlos en el panel de desarrollo. */
export const todosLosMensajes = () => {
  const total = cuantos()
  return MENSAJES.flatMap((mensaje) => Array.from({ length: total[mensaje] }, (_, n) => ({ mensaje, n })))
}

const CLAVE_MENSAJES = 'seis-cuerdas:mensajes'
/** Los mensajes ya vistos. Uno programado solo cuenta cuando pasa su hora: los que se callan no se gastan. */
function leerVistas(): Vistas {
  let d
  try {
    d = JSON.parse(localStorage.getItem(CLAVE_MENSAJES) ?? '{}')
  } catch { /* ilegible: se empieza de nuevo */ }
  let vistas: Vistas = {}
  for (const m of MENSAJES) {
    const lista: unknown = d?.lastTemplateIds?.[m]
    if (Array.isArray(lista)) vistas[m] = lista.filter((v) => typeof v === 'string')
  }
  const programadas: Programado[] = Array.isArray(d?.programadas) ? d.programadas : []
  for (const p of programadas)
    if (MENSAJES.includes(p?.mensaje) && typeof p.plantilla === 'string' && p.at <= Date.now()) vistas = anotarVista(vistas, p.mensaje, p.plantilla)
  return vistas
}
function guardarVistas(lastTemplateIds: Vistas, lista: Programado[]) {
  try {
    if (!lista.length && localStorage.getItem(CLAVE_MENSAJES) === null) return
    const programadas = lista.map(({ mensaje, plantilla, at }) => ({ mensaje, plantilla, at }))
    localStorage.setItem(CLAVE_MENSAJES, JSON.stringify({ lastTemplateIds, programadas }))
  } catch { /* sin almacenamiento */ }
}

/* ---------- Estado ---------- */

/** Lo que Android impide; mientras no se sepa, nada. */
const SIN_PROBLEMAS = { bloqueado: false, bateria: false }
let problemas = SIN_PROBLEMAS
let anterior = ''
/** Cuándo suena cada aviso que ya está en Android, por su id. */
let puestos = new Map<number, number>()
let pedido = false
let cola = Promise.resolve()
const oyentes = new Set<() => void>()
const publicar = (nuevos: typeof SIN_PROBLEMAS) => {
  if (JSON.stringify(nuevos) === JSON.stringify(problemas)) return
  problemas = nuevos
  oyentes.forEach((f) => f())
}
export const useProblemasAvisos = () =>
  useSyncExternalStore((f) => { oyentes.add(f); return () => void oyentes.delete(f) }, () => problemas)

/** Deja en Android justo lo que toca según los ajustes y la práctica de hoy. */
async function programar() {
  // En la bienvenida aún no hay de qué avisar, y lo que se guardase haría creer que ya usaba Akogi.
  if (onboardingAbierto()) return crearCanales()
  const ajustes = ajustesLocales()
  const { sesiones, intentos } = obtenerEstado().datos
  const { LocalNotifications } = await cargarAvisos()
  const vistas = leerVistas()
  const lista = ajustes.avisos ? planificar({ ahora: Date.now(), ajustes, sesiones, intentos, vistas, plantillas: cuantos() }) : []
  const notifications: LocalNotificationSchema[] = lista.map(({ id, mensaje, plantilla, at }) =>
    ({ ...contenido(mensaje, Number(plantilla.split('-')[1])), id, schedule: { at: new Date(at), allowWhileIdle: true } }))
  const firma = JSON.stringify(notifications)

  // Lo primero, callar lo que sobra o cambia de hora: quien acaba de practicar puede cerrar Akogi enseguida.
  if (firma !== anterior) {
    anterior = ''
    const sobran = [...IDS, ...IDS_ANTIGUOS].filter((id) => !lista.some((p) => p.id === id && p.at === puestos.get(id)))
    await LocalNotifications.cancel({ notifications: sobran.map((id) => ({ id })) })
    sobran.forEach((id) => puestos.delete(id))
    guardarVistas(vistas, [])
  }
  await crearCanales()
  if (!ajustes.avisos) {
    publicar(SIN_PROBLEMAS)
    anterior = firma
    return
  }

  const { display } = await LocalNotifications.checkPermissions()
  const permitido = display === 'granted'
  // Android 13 y posteriores: como vienen encendidas, el permiso se pide solo. «prompt» es que nunca se ha contestado.
  if (display === 'prompt' && !pedido && document.visibilityState === 'visible') {
    pedido = true
    void LocalNotifications.requestPermissions().then(actualizar, () => {}) // sin esperarlo: la ventana no detiene la cola
  }
  const { bateriaLibre } = await estadoAndroid()
  const activos: Record<Tipo, boolean> = { recordatorio: ajustes.recordatorio, racha: ajustes.avisoRacha, vuelta: ajustes.avisoVuelta, resumen: ajustes.avisoResumen }
  const { channels } = await LocalNotifications.listChannels()
  const canalApagado = TIPOS.some((tipo) => activos[tipo] && channels.some((c) => c.id === canalDe(tipo) && Number(c.importance) === 0))
  publicar({ bloqueado: !permitido || canalApagado, bateria: !bateriaLibre })
  if (!permitido || firma === anterior) return

  if (lista.length) await LocalNotifications.schedule({ notifications })
  puestos = new Map(lista.map((p) => [p.id, p.at]))
  guardarVistas(vistas, lista)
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

export function vigilarAvisos() {
  if (!avisosDisponibles) return
  actualizar()
  suscribir(actualizar)
  suscribirAjustes(actualizar)
  suscribirIdioma(actualizar)
  suscribirOnboarding(actualizar)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && actualizar())
}
