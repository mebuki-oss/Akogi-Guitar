/** Idiomas de la interfaz. La elección vive en localStorage; nada más depende de ella. */
import { useSyncExternalStore } from 'react'
import { en } from './en'
import { es, type Textos } from './es'
import { ja } from './ja'
import { pt } from './pt'

export type { Textos }
const TEXTOS = { es, en, pt, ja }
export type Idioma = keyof typeof TEXTOS
export type Preferencia = Idioma | 'auto'

/** Cada idioma se ofrece con su propio nombre. */
export const IDIOMAS: { id: Idioma; nombre: string }[] = [
  { id: 'es', nombre: 'Español' },
  { id: 'en', nombre: 'English' },
  { id: 'pt', nombre: 'Português' },
  { id: 'ja', nombre: '日本語' },
]

const CLAVE = 'seis-cuerdas:idioma'
const oyentes = new Set<() => void>()

const buscar = (id: unknown) => IDIOMAS.find((i) => i.id === id)?.id
/** El primer idioma del navegador que Akogi tenga; si no hay ninguno, inglés. */
export const idiomaDelDispositivo = (): Idioma =>
  navigator.languages.map((l) => buscar(l.toLowerCase().split('-')[0])).find(Boolean) ?? 'en'

function leer(): Preferencia {
  try {
    return buscar(localStorage.getItem(CLAVE)) ?? 'auto'
  } catch {
    return 'auto'
  }
}

const crear = (preferencia: Preferencia) => {
  const idioma = preferencia === 'auto' ? idiomaDelDispositivo() : preferencia
  return { preferencia, idioma, t: TEXTOS[idioma] }
}

let estado = crear(leer())
document.documentElement.lang = estado.idioma

function aplicar(preferencia: Preferencia) {
  estado = crear(preferencia)
  document.documentElement.lang = estado.idioma
  oyentes.forEach((f) => f())
}

export function cambiarIdioma(preferencia: Preferencia) {
  try {
    localStorage.setItem(CLAVE, preferencia)
  } catch { /* sin almacenamiento: vale para esta visita */ }
  aplicar(preferencia)
}

window.addEventListener('languagechange', () => estado.preferencia === 'auto' && aplicar('auto'))
window.addEventListener('storage', (e) => {
  if (e.key === CLAVE || e.key === null) aplicar(leer())
})

const suscribir = (f: () => void) => {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}

export const preferenciaIdioma = () => estado.preferencia
/** Textos del idioma activo, fuera de los componentes. */
export const textosActuales = () => estado.t
export const idiomaActual = () => estado.idioma
export const suscribirIdioma = suscribir

/** `t` contiene los textos del idioma activo: `t.metronomo.iniciar`. */
export const useTranslation = () => useSyncExternalStore(suscribir, () => estado)

/* ---------- Datos que se guardan en español y se traducen al mostrarlos ---------- */

/** Las tareas iniciales se traducen; las que escribió el usuario se quedan como están. */
export const textoTarea = (t: Textos, texto: string) =>
  Object.hasOwn(t.practica.tareasIniciales, texto)
    ? t.practica.tareasIniciales[texto as keyof Textos['practica']['tareasIniciales']]
    : texto

export const nombreVisible = (t: Textos, nombre: string) =>
  nombre === es.practica.nombreInicial ? t.practica.nombreInicial : nombre
