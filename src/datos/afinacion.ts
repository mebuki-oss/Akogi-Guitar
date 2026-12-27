import { ajustesLocales } from '../lib/ajustesLocales'
import { AFINACIONES } from './afinaciones'

export { CUERDAS } from './afinaciones'

/** Las cuerdas de la afinación elegida en el afinador. */
export const cuerdasElegidas = () => AFINACIONES[ajustesLocales().selectedTuning]

export const midiAFrecuencia = (midi: number) => ajustesLocales().a4 * 2 ** ((midi - 69) / 12)

export const MARGEN_AFINADO = 5

/** Cuerda más cercana a la frecuencia, en la afinación elegida, y su desviación en cents. */
export function cuerdaMasCercana(frecuencia: number) {
  const cuerdas = cuerdasElegidas()
  const midi = 69 + 12 * Math.log2(frecuencia / ajustesLocales().a4)
  let indice = 0
  cuerdas.forEach((c, i) => {
    if (Math.abs(c.midi - midi) < Math.abs(cuerdas[indice].midi - midi)) indice = i
  })
  return { indice, cents: (midi - cuerdas[indice].midi) * 100 }
}

export const estaAfinada = (cents: number) => Math.abs(cents) <= MARGEN_AFINADO

/** Desviación en cents respecto a una cuerda concreta. */
export const desviacion = (frecuencia: number, indice: number) =>
  1200 * Math.log2(frecuencia / midiAFrecuencia(cuerdasElegidas()[indice].midi))
