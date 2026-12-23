/** Ajustes propios de este dispositivo: viven en localStorage y no se copian a la nube. */
import { useSyncExternalStore } from 'react'

export interface AjustesLocales {
  /** Nombre principal de las notas: C D E o Do Re Mi. */
  notacion: 'cifrado' | 'solfeo'
  /** Frecuencia del la de referencia, en Hz. */
  a4: number
  pantallaEncendida: boolean
  vibracion: boolean
}

const CLAVE = 'seis-cuerdas:ajustes'
export const A4_MIN = 432
export const A4_MAX = 444
const INICIAL: AjustesLocales = { notacion: 'cifrado', a4: 440, pantallaEncendida: false, vibracion: false }
const oyentes = new Set<() => void>()

function leer(): AjustesLocales {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) ?? '{}')
    return {
      notacion: d.notacion === 'solfeo' ? 'solfeo' : 'cifrado',
      a4: Number.isInteger(d.a4) && d.a4 >= A4_MIN && d.a4 <= A4_MAX ? d.a4 : INICIAL.a4,
      pantallaEncendida: d.pantallaEncendida === true,
      vibracion: d.vibracion === true,
    }
  } catch {
    return INICIAL
  }
}

let estado = leer()
const avisar = () => oyentes.forEach((f) => f())

window.addEventListener('storage', (e) => {
  if (e.key !== CLAVE && e.key !== null) return
  estado = leer()
  avisar()
})

export function cambiarAjuste(cambio: Partial<AjustesLocales>) {
  estado = { ...estado, ...cambio }
  try {
    localStorage.setItem(CLAVE, JSON.stringify(estado))
  } catch { /* sin almacenamiento: vale para esta visita */ }
  avisar()
}

export const ajustesLocales = () => estado
export const suscribirAjustes = (f: () => void) => {
  oyentes.add(f)
  return () => void oyentes.delete(f)
}
export const useAjustesLocales = () => useSyncExternalStore(suscribirAjustes, ajustesLocales)
