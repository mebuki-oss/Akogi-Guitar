import { ajustesLocales } from '../lib/ajustesLocales'

/** De la 6ª cuerda (grave) a la 1ª (aguda). */
export const CUERDAS = [
  { nota: 'E2', numero: 6, midi: 40, grosor: 5 },
  { nota: 'A2', numero: 5, midi: 45, grosor: 4.2 },
  { nota: 'D3', numero: 4, midi: 50, grosor: 3.4 },
  { nota: 'G3', numero: 3, midi: 55, grosor: 2.6 },
  { nota: 'B3', numero: 2, midi: 59, grosor: 2 },
  { nota: 'E4', numero: 1, midi: 64, grosor: 1.5 },
]

export const midiAFrecuencia = (midi: number) => ajustesLocales().a4 * 2 ** ((midi - 69) / 12)

export const MARGEN_AFINADO = 5

/** Cuerda más cercana a la frecuencia y su desviación en cents. */
export function cuerdaMasCercana(frecuencia: number) {
  const midi = 69 + 12 * Math.log2(frecuencia / ajustesLocales().a4)
  let indice = 0
  CUERDAS.forEach((c, i) => {
    if (Math.abs(c.midi - midi) < Math.abs(CUERDAS[indice].midi - midi)) indice = i
  })
  return { indice, cents: (midi - CUERDAS[indice].midi) * 100 }
}

export const estaAfinada = (cents: number) => Math.abs(cents) <= MARGEN_AFINADO

/** Desviación en cents respecto a una cuerda concreta. */
export const desviacion = (frecuencia: number, indice: number) =>
  1200 * Math.log2(frecuencia / midiAFrecuencia(CUERDAS[indice].midi))
