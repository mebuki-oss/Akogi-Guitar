/** Copia de los datos locales en un archivo JSON. Nunca incluye la sesión de Google. */
import { Capacitor, registerPlugin } from '@capacitor/core'
import { preferenciaIdioma } from '../i18n'
import { ajustesLocales } from './ajustesLocales'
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
}

const Archivos = registerPlugin<{
  elegir(o: { nombre: string }): Promise<{ elegido: boolean }>
  escribir(o: { contenido: string }): Promise<void>
}>('Archivos')

/** En Android se elige dónde guardarlo y devuelve si se guardó; en la web lo descarga el navegador, que ya avisa. */
export async function exportarRespaldo(): Promise<boolean> {
  const nombre = `akogi-${claveFecha()}.json`
  const contenido = JSON.stringify({
    app: 'akogi',
    formato: FORMATO,
    fecha: new Date().toISOString(),
    practica: obtenerEstado().datos,
    tema: temaActual(),
    idioma: preferenciaIdioma(),
    ajustes: ajustesLocales(),
  }, null, 2)

  if (Capacitor.getPlatform() === 'android') {
    if (!(await Archivos.elegir({ nombre })).elegido) return false
    await Archivos.escribir({ contenido })
    return true
  }
  const url = URL.createObjectURL(new Blob([contenido], { type: 'application/json' }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return false
}

/** Lanza un error si el archivo no es un respaldo de Akogi; no cambia nada. */
export async function leerRespaldo(archivo: File): Promise<Respaldo> {
  if (archivo.size > TAMANO_MAX) throw new Error('Archivo demasiado grande')
  const d = JSON.parse(await archivo.text())
  if (d?.app !== 'akogi' || d.formato !== FORMATO || !Array.isArray(d.practica?.rutina) || !Array.isArray(d.practica.sesiones))
    throw new Error('No es un respaldo de Akogi')
  return d
}

/** Reemplaza los datos locales. Cada almacén vuelve a validar lo suyo al leerlo. */
export function restaurarRespaldo({ practica, tema, idioma, ajustes }: Respaldo) {
  const nombre = typeof practica.nombre === 'string' ? practica.nombre.slice(0, 24) : undefined
  // Lo más grande va primero: si no cabe, falla antes de tocar lo demás.
  localStorage.setItem(`${PREFIJO}practica`, JSON.stringify({ ...prepararRespaldo(practica), nombre }))
  localStorage.setItem(`${PREFIJO}ajustes`, JSON.stringify(ajustes ?? {}))
  if (buscarTema(tema)) localStorage.setItem(`${PREFIJO}tema`, buscarTema(tema)!)
  if (typeof idioma === 'string') localStorage.setItem(`${PREFIJO}idioma`, idioma)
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
