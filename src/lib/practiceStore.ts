import { esCambio } from '../datos/cambios'
import type { Textos } from '../i18n'
import { avisarProgreso, marcarCambio } from './marca'
import { DE_PRUEBA, RUTINA_INICIAL, type Progreso } from './progreso'

/**
 * Datos de práctica: se guardan en el localStorage de este navegador.
 * Con una cuenta se copian además en la nube (sync.ts).
 * Las fechas son claves locales AAAA-MM-DD, para que el día cambie a medianoche.
 */
export const CATEGORIAS = ['Metrónomo', 'Afinador', 'Acordes', 'Canción', 'Otro'] as const
export type Categoria = (typeof CATEGORIAS)[number]

export interface Tarea {
  id: string
  texto: string
  minutos: number
}
export interface Sesion {
  id: string
  fecha: string
  momento: number
  /** Cuándo empezó el uso automático de ese día; `momento` es la última vez que se anotó. */
  inicio?: number
  categoria: Categoria
  minutos: number
  nota: string
  origen: 'manual' | 'rutina' | 'auto'
  tareaId?: string
}
/** Cómo salió un ejercicio del entrenador. «fuera» marca el momento en que se quitó ese cambio. */
export type Nota = 'bien' | 'regular' | 'mal' | 'fuera'
/** Un minuto con el entrenador de cambios. El momento lo identifica; `par` es un cambio o una progresión de datos/cambios.ts. */
export interface Intento {
  momento: number
  par: string
  bpm: number
  nota: Nota
  /** Lo que sube el tempo si salió bien, cuando se eligió que suba solo. */
  salto?: number
}
export interface DatosPractica {
  version: number
  nombre: string
  meta: number
  registroAutomatico: boolean
  rutina: Tarea[]
  /** Momento del último cambio de la rutina; 0 si no se sabe. */
  rutinaActualizada: number
  sesiones: Sesion[]
  /** Sesiones borradas, para que no vuelvan desde otro dispositivo. */
  borradas: string[]
  intentos: Intento[]
}
export interface EstadoPractica {
  datos: DatosPractica
  /** El navegador no dejó guardar; los cambios se perderán al cerrar. */
  sinGuardar: boolean
}

const CLAVE = 'seis-cuerdas:practica'
const NOMBRE = 'Guitarrista'
const VERSION = 2
export const METAS = [10, 15, 30, 45, 60]
export const MINUTOS_MAX = 600

const inicial = (): DatosPractica => ({
  version: VERSION,
  nombre: NOMBRE,
  meta: 15,
  registroAutomatico: true,
  rutina: RUTINA_INICIAL,
  rutinaActualizada: 0,
  sesiones: [],
  borradas: [],
  intentos: [],
})

/* ---------- Fechas ---------- */

export const claveFecha = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const aFecha = (clave: string) => {
  const [a, m, d] = clave.split('-').map(Number)
  return new Date(a, m - 1, d)
}

export const sumarDias = (clave: string, dias: number) => {
  const d = aFecha(clave)
  d.setDate(d.getDate() + dias)
  return claveFecha(d)
}

/* ---------- Lectura y escritura ---------- */

/** Textos de la rutina inicial en la versión 1. */
const TEXTOS_V1: Record<string, string> = {
  cambios: '5 min de cambio de acordes',
  metronomo: '5 min de metrónomo',
  cancion: 'Practicar una canción',
}
const renovarTarea = (t: Tarea): Tarea =>
  t.texto === TEXTOS_V1[t.id] ? { ...t, texto: RUTINA_INICIAL.find((n) => n.id === t.id)!.texto } : t

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const minutosValidos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0

const esTarea = (v: unknown): v is Tarea =>
  esObjeto(v) && typeof v.id === 'string' && typeof v.texto === 'string' && minutosValidos(v.minutos)

const esSesion = (v: unknown): v is Sesion =>
  esObjeto(v) &&
  typeof v.id === 'string' &&
  (__PANEL__ || !v.id.startsWith(DE_PRUEBA)) && // la versión final no hereda los días de prueba
  /^\d{4}-\d{2}-\d{2}$/.test(String(v.fecha)) &&
  typeof v.momento === 'number' &&
  CATEGORIAS.includes(v.categoria as Categoria) &&
  minutosValidos(v.minutos) &&
  typeof v.nota === 'string' &&
  (v.inicio === undefined || minutosValidos(v.inicio))

const NOTAS: unknown[] = ['bien', 'regular', 'mal', 'fuera'] satisfies Nota[]
const esIntento = (v: unknown): v is Intento =>
  esObjeto(v) && typeof v.momento === 'number' && minutosValidos(v.bpm) && NOTAS.includes(v.nota) && esCambio(v.par) &&
  (v.salto === undefined || minutosValidos(v.salto))

const extras = (d: Record<string, unknown>) => ({
  rutinaActualizada: minutosValidos(d.rutinaActualizada) ? d.rutinaActualizada : 0,
  borradas: Array.isArray(d.borradas) ? d.borradas.filter((id) => typeof id === 'string') : [],
  intentos: Array.isArray(d.intentos) ? d.intentos.filter(esIntento) : [],
})

/** Progreso que llega de la nube; null si todavía no hay. */
export const leerProgreso = (v: unknown): Progreso | null =>
  esObjeto(v) && Array.isArray(v.rutina) && Array.isArray(v.sesiones)
    ? { ...extras(v), rutina: v.rutina.filter(esTarea), sesiones: v.sesiones.filter(esSesion) }
    : null

function leer(): DatosPractica {
  const base = inicial()
  let texto: string | null = null
  try {
    texto = localStorage.getItem(CLAVE)
    if (!texto) return base
    const d: unknown = JSON.parse(texto)
    if (!esObjeto(d)) throw new Error('Formato desconocido')
    // En la versión 1 el registro automático venía apagado; ahora viene encendido.
    const antigua = d.version !== VERSION
    const rutina = Array.isArray(d.rutina) ? d.rutina.filter(esTarea) : base.rutina
    return {
      version: VERSION,
      nombre: typeof d.nombre === 'string' && d.nombre ? d.nombre : base.nombre,
      meta: minutosValidos(d.meta) ? d.meta : base.meta,
      registroAutomatico: antigua || d.registroAutomatico === true,
      rutina: antigua ? rutina.map(renovarTarea) : rutina,
      sesiones: Array.isArray(d.sesiones) ? d.sesiones.filter(esSesion) : [],
      ...extras(d),
    }
  } catch {
    // Conserva una copia de lo ilegible antes de empezar de cero.
    try {
      if (texto) localStorage.setItem(`${CLAVE}:copia`, texto)
    } catch { /* sin almacenamiento */ }
    return base
  }
}

let estado: EstadoPractica = { datos: leer(), sinGuardar: false }
const oyentes = new Set<() => void>()
const avisar = () => oyentes.forEach((f) => f())

window.addEventListener('storage', (e) => {
  if (e.key !== CLAVE && e.key !== null) return
  estado = { datos: leer(), sinGuardar: false }
  avisar()
})

function cambiar(cambio: (d: DatosPractica) => Partial<DatosPractica>) {
  const datos = { ...estado.datos, ...cambio(estado.datos) }
  let sinGuardar = false
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos))
  } catch {
    sinGuardar = true
  }
  estado = { datos, sinGuardar }
  avisar()
}

export const obtenerEstado = () => estado
export const suscribir = (f: () => void) => {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}

/* ---------- Acciones ---------- */

// randomUUID no existe fuera de HTTPS o localhost.
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
const ajustar = (minutos: number) => Math.min(MINUTOS_MAX, Math.max(1, Math.round(minutos) || 1))

/** Cambios del usuario en sus sesiones o su rutina: se avisa para copiarlos en la nube. */
const practicar = (cambio: (d: DatosPractica) => Partial<DatosPractica>) => {
  cambiar(cambio)
  avisarProgreso()
}

export const aplicarProgreso = (p: Progreso) => cambiar(() => p)

type Preferencias = Pick<DatosPractica, 'nombre' | 'meta' | 'registroAutomatico'>
const preferir = (p: Partial<Preferencias>) => {
  cambiar(() => p)
  marcarCambio()
}
export const cambiarNombre = (nombre: string) => preferir({ nombre: nombre.trim() || NOMBRE })
export const cambiarMeta = (meta: number) => preferir({ meta })
export const cambiarRegistroAutomatico = (registroAutomatico: boolean) => preferir({ registroAutomatico })

/** Preferencias que llegan de la nube; lo que no sea válido se queda como estaba. */
export const aplicarPreferencias = (p: Record<keyof Preferencias, unknown>) =>
  cambiar((d) => ({
    nombre: typeof p.nombre === 'string' && p.nombre ? p.nombre : d.nombre,
    meta: minutosValidos(p.meta) ? p.meta : d.meta,
    registroAutomatico: typeof p.registroAutomatico === 'boolean' ? p.registroAutomatico : d.registroAutomatico,
  }))

const crearSesion = (s: Omit<Sesion, 'id' | 'fecha' | 'momento'>): Sesion => ({
  ...s,
  id: nuevoId(),
  fecha: claveFecha(),
  momento: Date.now(),
})

/** Devuelve el id, para poder deshacer el registro. */
export function registrarSesion(categoria: Categoria, minutos: number, nota = '') {
  const sesion = crearSesion({ categoria, minutos: ajustar(minutos), nota: nota.trim(), origen: 'manual' })
  practicar((d) => ({ sesiones: [...d.sesiones, sesion] }))
  return sesion.id
}

const sinSesiones = (d: DatosPractica, sobra: (s: Sesion) => boolean) => ({
  sesiones: d.sesiones.filter((s) => !sobra(s)),
  borradas: [...d.borradas, ...d.sesiones.filter(sobra).map((s) => s.id)],
})

export const borrarSesion = (id: string) => practicar((d) => sinSesiones(d, (s) => s.id === id))

const USO_MINIMO = 10_000
const USO_MAXIMO = 180 * 60_000

function anotarUso(categoria: Categoria, desde: number, hasta: number) {
  if (hasta - desde < USO_MINIMO) return
  const fecha = claveFecha(new Date(desde))
  const minutos = (hasta - desde) / 60_000
  practicar(({ sesiones }) => {
    const previa = sesiones.find((s) => s.origen === 'auto' && s.fecha === fecha && s.categoria === categoria)
    return {
      sesiones: previa
        ? sesiones.map((s) => (s === previa ? { ...s, minutos: s.minutos + minutos, momento: hasta } : s))
        : [...sesiones, { ...crearSesion({ categoria, minutos, nota: '', origen: 'auto' }), fecha, momento: hasta, inicio: desde }],
    }
  })
}

/**
 * Registro discreto para el metrónomo, el afinador u otras herramientas, entre dos momentos.
 * Respeta la preferencia del usuario y acumula el uso del día en una sola sesión; lo que cruza la medianoche se reparte.
 */
export function registrarUso(categoria: Categoria, desde: number, hasta: number) {
  if (!estado.datos.registroAutomatico) return
  const fin = Math.min(hasta, desde + USO_MAXIMO)
  const medianoche = aFecha(claveFecha(new Date(fin))).getTime()
  if (desde < medianoche) anotarUso(categoria, desde, medianoche - 1)
  anotarUso(categoria, Math.max(desde, medianoche), fin)
}

/** Reconoce la categoría en los cuatro idiomas de la interfaz. */
const categoriaDeTarea = (texto: string): Categoria => {
  if (/metr[oóô]nom|メトロノーム/i.test(texto)) return 'Metrónomo'
  if (/afina|\btun(e|ing)\b|チューニング/i.test(texto)) return 'Afinador'
  if (/acorde|\bchords?\b|コード/i.test(texto)) return 'Acordes'
  if (/canci[oó]n|can[cç][aã]o|\bsongs?\b|曲/i.test(texto)) return 'Canción'
  return 'Otro'
}

export const anadirTarea = (texto: string, minutos: number) =>
  practicar((d) => ({
    rutina: [...d.rutina, { id: nuevoId(), texto: texto.trim(), minutos: ajustar(minutos) }],
    rutinaActualizada: Date.now(),
  }))

export const borrarTarea = (id: string) =>
  practicar((d) => ({ rutina: d.rutina.filter((t) => t.id !== id), rutinaActualizada: Date.now() }))

const sesionDeTarea = (tarea: Tarea, minutos: number) =>
  crearSesion({ categoria: categoriaDeTarea(tarea.texto), minutos, nota: tarea.texto, origen: 'rutina', tareaId: tarea.id })

/** Marcar una tarea crea su sesión de hoy; desmarcarla la retira. */
export function alternarTarea(tarea: Tarea) {
  const hoy = claveFecha()
  const esSuya = (s: Sesion) => s.tareaId === tarea.id && s.fecha === hoy
  practicar((d) => (d.sesiones.some(esSuya) ? sinSesiones(d, esSuya) : { sesiones: [...d.sesiones, sesionDeTarea(tarea, tarea.minutos)] }))
}

/** La marca al terminar de practicarla con una herramienta. Cuenta lo que se practicó, no lo que dura la tarea. */
export function marcarTarea(id: string, minutos: number) {
  const tarea = estado.datos.rutina.find((t) => t.id === id)
  if (!tarea || tareasHechas(estado.datos.sesiones, claveFecha()).has(id)) return
  practicar((d) => ({ sesiones: [...d.sesiones, sesionDeTarea(tarea, ajustar(minutos))] }))
}

/** Con «fuera», el entrenador deja de proponer ese cambio. */
export const anotarIntento = (par: string, bpm: number, nota: Nota, salto?: number) =>
  practicar((d) => ({ intentos: [...d.intentos, { momento: Date.now(), par, bpm, nota, ...(salto && { salto }) }] }))

/** Prepara un respaldo para que la nube no lo deshaga: lo que trae cuenta como lo más reciente. */
export function prepararRespaldo(practica: { sesiones: unknown[] }) {
  const borradas = new Set(estado.datos.borradas)
  return {
    ...practica,
    // Una sesión borrada que vuelve con el respaldo necesita otro id: el suyo sigue marcado como borrado.
    sesiones: practica.sesiones.map((s) => (esSesion(s) && borradas.has(s.id) ? { ...s, id: nuevoId() } : s)),
    borradas: [...borradas],
    rutinaActualizada: Date.now(),
  }
}

/* ---------- Cálculos ---------- */

/** Las tareas se reinician solas: solo cuentan las sesiones de la fecha dada. */
export const tareasHechas = (sesiones: Sesion[], fecha: string) =>
  new Set(sesiones.filter((s) => s.fecha === fecha && s.tareaId).map((s) => s.tareaId))

export function agruparPorDia(sesiones: Sesion[]) {
  const dias = new Map<string, Sesion[]>()
  for (const s of sesiones) {
    const lista = dias.get(s.fecha)
    if (lista) lista.push(s)
    else dias.set(s.fecha, [s])
  }
  return dias
}

/**
 * Minutos de un día. Si una tarea marcada y el registro automático cubren la
 * misma categoría, cuenta solo el mayor: es la misma práctica anotada dos veces.
 */
export function minutosDelDia(sesiones: Sesion[] = []) {
  const suma = (origen: Sesion['origen'], categoria: Categoria) =>
    sesiones.reduce((t, s) => (s.origen === origen && s.categoria === categoria ? t + s.minutos : t), 0)
  return CATEGORIAS.reduce((t, c) => t + suma('manual', c) + Math.max(suma('rutina', c), suma('auto', c)), 0)
}

/** Intensidad de un día en el mapa de práctica, de 0 a 4. */
export const nivelDePractica = (min: number) => (min <= 0 ? 0 : min < 10 ? 1 : min < 20 ? 2 : min < 40 ? 3 : 4)

/** Un día cuenta como practicado a partir de un minuto: abrir el afinador un momento no basta. */
export const diaPracticado = (sesiones?: Sesion[]) => minutosDelDia(sesiones) >= 1

/** Días seguidos con práctica. Si hoy aún no hay, la racha de ayer sigue viva. */
export function calcularRacha(sesiones: Sesion[], hoy: string) {
  const dias = agruparPorDia(sesiones)
  let dia = diaPracticado(dias.get(hoy)) ? hoy : sumarDias(hoy, -1)
  let racha = 0
  while (diaPracticado(dias.get(dia))) {
    racha++
    dia = sumarDias(dia, -1)
  }
  return racha
}

export function formatearMinutos(minutos: number, t: Textos) {
  if (minutos > 0 && minutos < 1) return t.menosDeUnMinuto
  const total = Math.round(minutos)
  return t.duracion(Math.floor(total / 60), total % 60)
}
