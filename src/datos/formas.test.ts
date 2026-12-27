import { expect, test } from 'vitest'
import { mover, partir } from '../lib/acordeTexto'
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

test('con cada cejilla se cuentan bien los acordes al aire, y la recomendada es la más baja de las mejores', () => {
  const AL_AIRE = ['C', 'D', 'E', 'G', 'A', 'Am', 'Dm', 'Em', 'Cm', 'Gm'] // con alguna cuerda al aire y sin cejilla del dedo
  for (let raiz = 0; raiz < 12; raiz++) {
    // I, V, vi y IV de cada tono mayor.
    const suenan = ['C', 'G', 'Am', 'F'].map((a) => mover(a, raiz, { raiz, menor: false }))
    const opciones = cejillasPara(suenan)
    expect(opciones.map((o) => o.cejilla)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    for (const { cejilla, faciles } of opciones)
      expect(faciles, `${suenan} con cejilla ${cejilla}`).toBe(suenan.filter((a) => AL_AIRE.includes(mover(a, -cejilla, { raiz: 0, menor: false }))).length)
    const mejor = Math.max(...opciones.map((o) => o.faciles))
    expect(opciones.filter((o) => o.recomendada)).toEqual([opciones.find((o) => o.faciles === mejor)])
  }
})

test('un acorde sin ninguna cuerda al aire no cuenta como abierto, aunque no lleve cejilla', () => {
  for (const acorde of ['Eb', 'C#m', 'Ebm', 'C#7', 'Eb7']) {
    expect(formaDe(acorde)!.trastes).not.toContain(0)
    expect(cejillasPara([acorde])[0].faciles, acorde).toBe(0)
  }
  // Eb y Cm: con la cejilla en el 3 se tocan como C y Am.
  expect(cejillasPara(['Eb', 'Cm']).find((c) => c.recomendada)).toMatchObject({ cejilla: 3, faciles: 2 })
})
