import { expect, test } from 'vitest'
import { partir } from '../lib/acordeTexto'
import { CUERDAS } from './afinacion'
import { cejillasPara, formaDe } from './formas'
import formas from './formas.json'

const notasDe = (acorde: string) => {
  const { trastes, trasteBase } = formaDe(acorde)!
  return trastes.flatMap((t, i) => (t < 0 ? [] : [(CUERDAS[i].midi + (t > 0 ? t + trasteBase - 1 : 0)) % 12]))
}

test.each([
  ['Em7', [4, 7, 11, 2]], ['Cadd9', [0, 4, 7, 2]], ['F#m7b5', [6, 9, 0, 4]], ['Bbmaj7', [10, 2, 5, 9]], ['Asus4', [9, 2, 4]], ['G#dim', [8, 11, 2]], ['E5', [4, 11]],
])('%s suena con sus notas', (acorde, notas) => {
  expect(notas).toEqual(expect.arrayContaining(notasDe(acorde)))
  expect(notasDe(acorde)).toContain(partir(acorde)!.raiz)
})

test.each(['D/F#', 'G/B', 'C/E', 'Am/G', 'Am7/G', 'LA/DO#'])('%s lleva en la cuerda más grave la nota del bajo', (acorde) => {
  expect(notasDe(acorde)[0]).toBe(partir(acorde)!.bajo)
})

test.each([
  ['Am', 'Amin'], ['Am', 'A-'], ['Cmaj7', 'CM7'], ['Cmaj7', 'CΔ7'], ['Bm7b5', 'Bø'], ['Bm7b5', 'Bm7(b5)'], ['Bdim7', 'B°7'], ['Caug', 'C+'], ['Dsus4', 'Dsus'],
  ['Cadd9', 'C2'], ['G7sus4', 'G7sus'], ['C69', 'C6/9'], ['Ammaj7', 'Am(maj7)'], ['Eaug7', 'E7#5'], ['Db', 'C#'], ['C', 'CM'], ['C', 'C/C'],
])('%s y %s son el mismo', (uno, otro) => {
  expect(formaDe(uno)).not.toBeNull()
  expect(formaDe(otro)).toEqual(formaDe(uno))
})

test.each(['x2', 'N.C.', 'C7b5b9', 'Bm/C'])('%s no tiene diagrama, y no se inventa otro', (acorde) => expect(formaDe(acorde)).toBeNull())

test('todas las formas caben en el diagrama', () => {
  for (const { trastes, dedos, cejillas } of formas.flatMap((f) => Object.values(f))) {
    expect(trastes).toHaveLength(6)
    expect(Math.max(...trastes)).toBeLessThanOrEqual(5)
    trastes.forEach((t: number, i: number) => expect(t > 0).toBe(dedos[i] > 0))
    for (const traste of cejillas) expect(trastes).toContain(traste)
  }
})

test('recomienda la cejilla que deja más acordes al aire', () => {
  const mejor = (acordes: string[]) => cejillasPara(acordes).find((c) => c.recomendada)!
  expect(mejor(['Ab', 'Eb', 'Fm', 'Db'])).toMatchObject({ cejilla: 1, faciles: 4 }) // se tocan como G, D, Em y C
  expect(mejor(['G', 'D', 'Em', 'C'])).toMatchObject({ cejilla: 0, faciles: 4 })
  expect(cejillasPara([]).some((c) => c.recomendada)).toBe(false)
})
