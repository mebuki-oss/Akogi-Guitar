import { afterEach, describe, expect, test } from 'vitest'
import { A4_MAX, A4_MIN, cambiarAjuste } from '../lib/ajustesLocales'
import { cuerdaMasCercana, cuerdasElegidas, desviacion, estaAfinada, midiAFrecuencia } from './afinacion'
import type { IdAfinacion } from './afinaciones'

/** Frecuencias publicadas de cada cuerda con el la a 440 Hz, de la 6ª a la 1ª. No salen del código. */
const TABLA: Record<IdAfinacion, number[]> = {
  standard: [82.41, 110, 146.83, 196, 246.94, 329.63],
  dropD: [73.42, 110, 146.83, 196, 246.94, 329.63],
  ebStandard: [77.78, 103.83, 138.59, 185, 233.08, 311.13],
}
const AFINACIONES = Object.keys(TABLA) as IdAfinacion[]
const CALIBRACIONES = Array.from({ length: A4_MAX - A4_MIN + 1 }, (_, n) => A4_MIN + n)
/** Los centésimos de la tabla son, como mucho, 0,12 cents. */
const TOLERANCIA = 0.15
const subir = (hz: number, cents: number) => hz * 2 ** (cents / 1200)

afterEach(() => cambiarAjuste({ a4: 440, selectedTuning: 'standard' }))

describe.each(AFINACIONES)('%s', (id) => {
  test.each(CALIBRACIONES)('con el la a %i Hz, cada cuerda está donde dice la tabla', (a4) => {
    cambiarAjuste({ a4, selectedTuning: id })
    TABLA[id].forEach((hz, indice) => {
      const suena = (hz * a4) / 440
      const medida = cuerdaMasCercana(suena)
      expect(medida.indice).toBe(indice)
      expect(Math.abs(medida.cents)).toBeLessThan(TOLERANCIA)
      expect(Math.abs(desviacion(suena, indice))).toBeLessThan(TOLERANCIA)
    })
  })

  test('mide los cents en los dos sentidos, con su signo', () => {
    cambiarAjuste({ selectedTuning: id })
    TABLA[id].forEach((hz, indice) => {
      for (const cents of [-100, -50, -5, 5, 50, 100]) {
        expect(Math.abs(cuerdaMasCercana(subir(hz, cents)).cents - cents)).toBeLessThan(TOLERANCIA)
        expect(Math.abs(desviacion(subir(hz, cents), indice) - cents)).toBeLessThan(TOLERANCIA)
      }
    })
  })

  test('entre dos cuerdas elige la más cercana', () => {
    cambiarAjuste({ selectedTuning: id })
    for (let i = 0; i < 5; i++) {
      const medio = Math.sqrt(TABLA[id][i] * TABLA[id][i + 1])
      expect(cuerdaMasCercana(subir(medio, -3)).indice).toBe(i)
      expect(cuerdaMasCercana(subir(medio, 3)).indice).toBe(i + 1)
    }
  })
})

test('con una cuerda fijada mide contra ella, aunque otra esté más cerca', () => {
  expect(desviacion(110, 0)).toBeCloseTo(500, 5) // suena la 5ª con la 6ª fijada
  expect(desviacion(82.41, 1)).toBeCloseTo(-500, 0)
  expect(cuerdaMasCercana(110)).toEqual({ indice: 1, cents: expect.closeTo(0, 5) })
})

test('la misma cuerda no está afinada en otra afinación', () => {
  cambiarAjuste({ selectedTuning: 'dropD' })
  expect(cuerdaMasCercana(82.41)).toEqual({ indice: 0, cents: expect.closeTo(200, 0) })
  cambiarAjuste({ selectedTuning: 'ebStandard' })
  expect(cuerdaMasCercana(82.41)).toEqual({ indice: 0, cents: expect.closeTo(100, 0) })
})

test('afinada es a cinco cents o menos, por los dos lados', () => {
  expect([-5.1, -5, 0, 5, 5.1].map(estaAfinada)).toEqual([false, true, true, true, false])
  expect(estaAfinada(NaN)).toBe(false)
})

test('el la mide siempre lo calibrado, y una octava es el doble', () => {
  for (const a4 of CALIBRACIONES) {
    cambiarAjuste({ a4 })
    expect(midiAFrecuencia(69)).toBe(a4)
    expect(midiAFrecuencia(57)).toBeCloseTo(a4 / 2, 9)
  }
  expect(cuerdasElegidas()).toHaveLength(6)
})
