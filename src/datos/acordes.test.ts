import { expect, test } from 'vitest'
import { posicionesDe, RAICES, TIPOS, type Tipo } from './acordes'
import { CUERDAS } from './afinacion'

const INTERVALOS: Record<Tipo, number[]> = { major: [0, 4, 7], minor: [0, 3, 7], 7: [0, 4, 7, 10] }

const acordes = RAICES.flatMap((nombre, raiz) => TIPOS.map(({ valor, sufijo }) => ({ nombre: nombre + sufijo, raiz, tipo: valor })))

test.each(acordes)('$nombre: todas las posiciones suenan a ese acorde y se pueden pisar', ({ raiz, tipo }) => {
  const posiciones = posicionesDe(raiz, tipo)
  expect(posiciones.length).toBeGreaterThan(0)
  for (const { trastes, dedos, trasteBase } of posiciones) {
    expect(trastes).toHaveLength(6)
    expect(dedos).toHaveLength(6)
    // La misma cuenta que hace `rasguear` para sonar.
    const notas = trastes.flatMap((t, i) => (t < 0 ? [] : [(CUERDAS[i].midi + (t > 0 ? t + trasteBase - 1 : 0) - raiz) % 12]))
    // La quinta puede faltar; la raíz, la tercera y la séptima son lo que distingue al acorde.
    expect(INTERVALOS[tipo]).toEqual(expect.arrayContaining(notas))
    expect(notas).toEqual(expect.arrayContaining(INTERVALOS[tipo].filter((n) => n !== 7)))
    trastes.forEach((t, i) => expect(t > 0, `cuerda ${6 - i}`).toBe(dedos[i] > 0))
  }
})

test('son 36, sin repetir', () => {
  expect(acordes).toHaveLength(36)
  expect(new Set(acordes.map((a) => a.nombre)).size).toBe(36)
})

test.each(acordes)('$nombre: los dedos se pueden poner', ({ raiz, tipo }) => {
  for (const { trastes, dedos, cejillas, trasteBase } of posicionesDe(raiz, tipo)) {
    expect(Number.isInteger(trasteBase) && trasteBase >= 1 && trasteBase <= 15).toBe(true)
    for (const t of trastes) expect(Number.isInteger(t) && t >= -1 && t <= 5).toBe(true)
    for (const d of dedos) expect([0, 1, 2, 3, 4]).toContain(d)
    for (const dedo of [1, 2, 3, 4]) {
      const suyos = trastes.filter((_, i) => dedos[i] === dedo)
      expect(new Set(suyos).size, `dedo ${dedo} en dos trastes`).toBeLessThanOrEqual(1)
      if (suyos.length > 1) expect(cejillas, `dedo ${dedo} en varias cuerdas sin cejilla`).toContain(suyos[0])
    }
    // Un dedo de número mayor nunca va en un traste más bajo que otro de número menor.
    const porDedo = [1, 2, 3, 4].map((d) => trastes[dedos.indexOf(d)]).filter((t) => t !== undefined)
    expect(porDedo).toEqual([...porDedo].sort((a, b) => a - b))
  }
})
