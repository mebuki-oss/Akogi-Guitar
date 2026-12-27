/** Copia de los datos locales en un archivo JSON. Nunca incluye la sesión de Google. */
import { preferenciaIdioma } from '../i18n'
import { ajustesLocales } from './ajustesLocales'
import { guardarArchivo } from './archivos'
import { canciones } from './cancionero'
import { marcarCambio } from './marca'
import { claveFecha, obtenerEstado, prepararRespaldo } from './practiceStore'
import { CLAVE_SESION } from './supabase'
import { buscarTema, temaActual } from './tema'

const PREFIJO = 'seis-cuerdas:'
const FORMATO = 1
const TAMANO_MAX = 10_000_000

export interface Respaldo {
  practica: { rutina: unknown[]; sesiones: unknown[]; nombre?: unknown }
  tema?: unknown
  idioma?: unknown
  ajustes?: unknown
  canciones?: unknown
}

export function exportarRespaldo() {
  const contenido = JSON.stringify({
    app: 'akogi',
    formato: FORMATO,
    fecha: new Date().toISOString(),
    practica: obtenerEstado().datos,
    tema: temaActual(),
    idioma: preferenciaIdioma(),
    ajustes: ajustesLocales(),
    canciones: canciones(),
  }, null, 2)
  return guardarArchivo(`akogi-${claveFecha()}.json`, contenido, 'application/json')
}

/** Lanza un error si el archivo no es un respaldo de Akogi; no cambia nada. */
export async function leerRespaldo(archivo: File): Promise<Respaldo> {
  if (archivo.size > TAMANO_MAX) throw new Error('Archivo demasiado grande')
  const d = JSON.parse(await archivo.text())
  if (d?.app !== 'akogi' || d.formato !== FORMATO || !Array.isArray(d.practica?.rutina) || !Array.isArray(d.practica.sesiones))
    throw new Error('No es un respaldo de Akogi')
  return d
}

/**
 * Reemplaza los datos locales. Cada almacén vuelve a validar lo suyo al leerlo.
 * O entra todo o no cambia nada: si no hay espacio, devuelve lo que había y lanza el error.
 */
export function restaurarRespaldo({ practica, tema, idioma, ajustes, canciones: lista }: Respaldo) {
  const nombre = typeof practica.nombre === 'string' ? practica.nombre.slice(0, 24) : undefined
  const nuevo: Record<string, string> = {
    practica: JSON.stringify({ ...prepararRespaldo(practica), nombre }),
    ajustes: JSON.stringify(ajustes ?? {}),
  }
  if (Array.isArray(lista)) nuevo.canciones = JSON.stringify(lista) // los respaldos antiguos no las traen: se quedan las que hay
  if (buscarTema(tema)) nuevo.tema = buscarTema(tema)!
  if (typeof idioma === 'string') nuevo.idioma = idioma

  const claves = Object.keys(nuevo).map((c) => PREFIJO + c)
  const antes = claves.map((c) => localStorage.getItem(c))
  try {
    for (const [c, valor] of Object.entries(nuevo)) localStorage.setItem(PREFIJO + c, valor)
  } catch (e) {
    claves.forEach((c) => localStorage.removeItem(c)) // primero se hace sitio: lo de antes ya cabía
    claves.forEach((c, i) => antes[i] !== null && localStorage.setItem(c, antes[i]))
    throw e
  }
  localStorage.removeItem(`${PREFIJO}cuenta`) // lo restaurado es de quien lo restaura
  window.dispatchEvent(new StorageEvent('storage', { key: null })) // todos los almacenes releen
  marcarCambio()
}

/** Borra todo lo de Akogi en este navegador. La copia de la nube no se toca. */
export function borrarDatosLocales() {
  Object.keys(localStorage)
    .filter((c) => c.startsWith(PREFIJO))
    .forEach((c) => localStorage.removeItem(c))
  location.reload()
}

/** Tras eliminar la cuenta no queda nada: ni la sesión ni la bienvenida ya vista. */
export function borrarTodoRastro() {
  Object.keys(localStorage)
    .filter((c) => c.startsWith('akogi_') || (CLAVE_SESION && c.startsWith(CLAVE_SESION)))
    .forEach((c) => localStorage.removeItem(c))
  borrarDatosLocales()
}
