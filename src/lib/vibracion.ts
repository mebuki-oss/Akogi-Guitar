import type { Acento } from '../datos/compases'
import { ajustesLocales } from './ajustesLocales'

/** Los navegadores de escritorio tienen la función pero no el motor: se exige pantalla táctil. */
export const vibracionDisponible = 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches

const DURACION: Record<Acento, number> = { fuerte: 45, medio: 30, debil: 18 }

export function vibrar(acento: Acento) {
  if (vibracionDisponible && ajustesLocales().vibracion) navigator.vibrate(DURACION[acento])
}
