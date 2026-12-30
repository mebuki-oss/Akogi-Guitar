import { marcarCambio } from './marca'

export const TEMAS = ['hinoki', 'aizome', 'koke', 'ume', 'washi'] as const
export type Tema = (typeof TEMAS)[number]

const CLAVE = 'seis-cuerdas:tema' // index.html la lee también antes de pintar

/** Temas anteriores que pueden seguir guardados aquí o en la nube. index.html repite esta lista. */
const ANTERIORES: Record<string, Tema> = { burdeos: 'hinoki', medianoche: 'aizome', bosque: 'koke', claro: 'washi' }
export const buscarTema = (id: unknown): Tema | undefined =>
  TEMAS.find((t) => t === id) ?? ANTERIORES[String(id)]

const oyentes = new Set<() => void>()

const leer = (): Tema => {
  try {
    return buscarTema(localStorage.getItem(CLAVE)) ?? 'hinoki'
  } catch {
    return 'hinoki'
  }
}

let actual = leer()

function pintar() {
  document.documentElement.dataset.theme = actual
  const fondo = getComputedStyle(document.documentElement).getPropertyValue('--estuche').trim()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fondo)
  oyentes.forEach((f) => f())
}
pintar()

window.addEventListener('storage', (e) => {
  if (e.key !== CLAVE && e.key !== null) return
  actual = leer()
  pintar()
})

/** `propio` es false cuando el tema llega de la nube. */
export function cambiarTema(tema: Tema, propio = true) {
  if (tema === actual) return
  actual = tema
  try {
    localStorage.setItem(CLAVE, tema)
  } catch { /* sin almacenamiento: vale para esta visita */ }
  if (propio) marcarCambio()
  // El fundido es entre dos fotos de la pantalla (temas.css). Animar el color de cada pieza la congelaba un instante.
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(pintar).ready.catch(() => {}) // se corta si llega otro cambio o la pantalla se apaga
  else pintar()
}

export const temaActual = () => actual
export const suscribirTema = (f: () => void) => {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}
