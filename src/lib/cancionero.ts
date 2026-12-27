/**
 * Las canciones del usuario. Se guardan en este dispositivo y van en el respaldo, pero no se copian a la nube.
 * Se conserva el texto como llegó: si algo se lee mal, no se ha perdido nada.
 */
import { useSyncExternalStore } from 'react'
import { BPM_MAX, BPM_MIN, compasDe, COMPASES } from '../datos/compases'
import { moverTono } from './acordeTexto'
import { guardarArchivo } from './archivos'
import { aChordPro, acordesDe, aTexto, CEJILLA_MAX, leerCancion, RASGUEO_MAX, tonoReal, transportarCancion } from './cancion'
import { estadoCompra } from './compras'

export interface CancionNueva { titulo: string; artista: string; texto: string }
export interface Guardada extends CancionNueva {
  id: string
  momento: number
  /** Semitonos que se ha subido o bajado. */
  transporte: number
  /** Null mientras se use la que trae la canción. */
  cejilla: number | null
  /** Del avance automático, de 1 a 20. */
  velocidad: number
  /** Como la cejilla: null mientras valga lo que trae la canción. */
  bpm: number | null
  compas: string | null
  rasgueo: string | null
  /** Compases que dura cada acorde: las canciones no lo dicen. */
  duracion: number
  /** La letra avanza según el BPM, y no con la velocidad fija. */
  alRitmo: boolean
}

const CLAVE = 'seis-cuerdas:canciones'
export const CANCIONES_GRATIS = 3
export const TEXTO_MAX = 100_000
export const VELOCIDAD_MAX = 20
export const DURACIONES = [0.5, 1, 2]
/** Con el que suena el metrónomo si la canción no dice ninguno. */
const BPM = 96
const INICIO = { transporte: 0, cejilla: null, velocidad: 6, bpm: null, compas: null, rasgueo: null, duracion: 1, alRitmo: false }
const oyentes = new Set<() => void>()

const entero = (v: unknown, min: number, max: number, defecto: number) =>
  typeof v === 'number' && Number.isInteger(v) ? Math.min(max, Math.max(min, v)) : defecto

function validar(v: unknown): Guardada | null {
  const c = v as Partial<Guardada> | null
  if (typeof c?.id !== 'string' || typeof c.titulo !== 'string' || typeof c.texto !== 'string') return null
  return {
    id: c.id,
    momento: typeof c.momento === 'number' ? c.momento : 0,
    titulo: c.titulo,
    artista: typeof c.artista === 'string' ? c.artista : '',
    texto: c.texto,
    transporte: entero(c.transporte, -11, 11, 0),
    cejilla: c.cejilla == null ? null : entero(c.cejilla, 0, CEJILLA_MAX, 0),
    velocidad: entero(c.velocidad, 1, VELOCIDAD_MAX, INICIO.velocidad),
    bpm: c.bpm == null ? null : entero(c.bpm, BPM_MIN, BPM_MAX, BPM),
    compas: COMPASES.some((o) => o.nombre === c.compas) ? c.compas! : null,
    rasgueo: typeof c.rasgueo === 'string' && /^[DUx -]*$/.test(c.rasgueo) ? c.rasgueo.slice(0, RASGUEO_MAX) : null,
    duracion: DURACIONES.includes(c.duracion!) ? c.duracion! : INICIO.duracion,
    alRitmo: c.alRitmo === true,
  }
}

function leer(): Guardada[] {
  try {
    const lista: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? '[]')
    return Array.isArray(lista) ? lista.flatMap((v) => validar(v) ?? []) : []
  } catch {
    return []
  }
}

let estado = leer()
const avisar = () => oyentes.forEach((f) => f())
window.addEventListener('storage', (e) => {
  if (e.key !== CLAVE && e.key !== null) return
  estado = leer()
  avisar()
})

/** Lanza un error si no hay espacio, y entonces no cambia nada. */
function guardar(lista: Guardada[]) {
  localStorage.setItem(CLAVE, JSON.stringify(lista))
  estado = lista
  avisar()
}

export const canciones = () => estado
export const useCanciones = () =>
  useSyncExternalStore((f) => {
    oyentes.add(f)
    return () => void oyentes.delete(f)
  }, canciones)

/** Cuántas se pueden añadir todavía. */
export const huecos = () => (estadoCompra().completo ? Infinity : Math.max(0, CANCIONES_GRATIS - estado.length))

// randomUUID no existe fuera de HTTPS o localhost.
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

/** Añade las que quepan y las devuelve. */
export function anadirCanciones(nuevas: CancionNueva[]): Guardada[] {
  const entran = nuevas.slice(0, huecos()).map((c) => ({ ...c, id: nuevoId(), momento: Date.now(), ...INICIO }))
  if (entran.length) guardar([...estado, ...entran])
  return entran
}
const con = (id: string, cambio: Partial<Guardada>) => estado.map((c) => (c.id === id ? { ...c, ...cambio } : c))
export const cambiarCancion = (id: string, cambio: CancionNueva) => guardar(con(id, cambio))
/** Lo que se toca mientras se practica. Sin espacio, vale para esta visita. */
export function ajustarCancion(id: string, cambio: Partial<Omit<Guardada, keyof CancionNueva | 'id' | 'momento'>>) {
  const lista = con(id, cambio)
  try {
    guardar(lista)
  } catch {
    estado = lista
    avisar()
  }
}
export const borrarCancion = (id: string) => guardar(estado.filter((c) => c.id !== id))

/* ---------- Importar ---------- */

const PESO_MAX = 1_000_000

/** Los archivos antiguos no vienen en UTF-8 y perderían los acentos. */
function descifrar(bytes: ArrayBuffer) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

/** «Artista - Título.cho» */
function datosDelNombre(nombre: string) {
  const partes = nombre.replace(/\.[^.]*$/, '').replace(/_/g, ' ').split(/\s+-\s+/)
  return partes.length > 1 ? { artista: partes[0].trim(), titulo: partes.slice(1).join(' - ').trim() } : { artista: '', titulo: partes[0].trim() }
}

/** Un archivo ChordPro puede traer varias canciones. Vacío si no es texto. */
async function leerArchivo(archivo: File): Promise<CancionNueva[]> {
  if (archivo.size > PESO_MAX) return []
  const texto = descifrar(await archivo.arrayBuffer())
  if (texto.includes('\0')) return []
  const partes = texto.split(/^[ \t]*\{(?:new_song|ns)\b[^}\n]*\}[ \t]*$/m).filter((p) => p.trim() && p.length <= TEXTO_MAX)
  const nombre = datosDelNombre(archivo.name)
  return partes.map((parte) => {
    const { titulo, artista } = leerCancion(parte)
    return { titulo: titulo || nombre.titulo, artista: artista || (titulo ? '' : nombre.artista), texto: parte.trim() }
  })
}

export async function importarArchivos(archivos: File[]) {
  const leidos = await Promise.all(archivos.map((a) => leerArchivo(a).catch(() => [])))
  const nuevas = leidos.flat()
  const anadidas = anadirCanciones(nuevas)
  return { anadidas, sinHueco: nuevas.length - anadidas.length, ilegibles: leidos.filter((l) => !l.length).length }
}

/* ---------- Tocar y exportar ---------- */

/** La canción como se toca ahora: con el transporte, la cejilla y el ritmo elegidos. */
export function montar({ titulo, artista, texto, transporte, cejilla: elegida, bpm, compas, rasgueo, duracion }: Guardada) {
  const original = leerCancion(texto)
  const cejilla = elegida ?? original.cejilla
  const real = tonoReal(original)
  const cancion = {
    ...transportarCancion(original, original.cejilla + transporte - cejilla),
    titulo, artista, cejilla, bpm: bpm ?? original.bpm, compas: compas ?? original.compas, rasgueo: rasgueo ?? original.rasgueo,
  }
  const elCompas = compasDe(cancion.compas)
  return {
    cancion,
    cejilla,
    bpm: cancion.bpm || BPM,
    compas: elCompas,
    /** Pulsos que dura cada acorde. Tres no se pueden partir por la mitad. */
    pulsos: elCompas.acentos.length * (elCompas.acentos.length % 2 ? Math.max(1, duracion) : duracion),
    /** En el que suena, para cantar. */
    tono: real && moverTono(real, transporte),
    /** Los que se tocan, con la cejilla puesta. */
    acordes: acordesDe(cancion),
    /** Los que suenan: de ellos sale la cejilla recomendada. */
    suenan: acordesDe(transportarCancion(original, original.cejilla + transporte)),
  }
}

export function exportarCancion(guardada: Guardada, formato: 'cho' | 'txt') {
  const { cancion } = montar(guardada)
  const nombre = [cancion.artista, cancion.titulo].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|\n]+/g, ' ').slice(0, 100)
  return formato === 'cho'
    ? guardarArchivo(`${nombre}.cho`, aChordPro(cancion), 'application/octet-stream') // con text/plain, Android le añadiría .txt
    : guardarArchivo(`${nombre}.txt`, aTexto(cancion), 'text/plain')
}
