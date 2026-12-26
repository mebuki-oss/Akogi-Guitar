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
