import { expect, test } from 'vitest'
import { mover, partir, tonoDe } from './acordeTexto'

test.each([
  ['C', 0, '', null], ['F#m7', 6, 'm7', null], ['Bb', 10, '', null], ['B♭maj7', 10, 'maj7', null], ['D/F#', 2, '', 6],
  ['Bm7b5', 11, 'm7b5', null], ['C6/9', 0, '6/9', null], ['A7(b9)', 9, '7(b9)', null], ['Fadd9', 5, 'add9', null], ['Gsus4', 7, 'sus4', null],
  ['LAm', 9, 'm', null], ['Sol#', 8, '', null], ['Fa', 5, '', null], ['RE/FA#', 2, '', 6], ['E5', 4, '5', null], ['Cdim7', 0, 'dim7', null],
] as const)('%s es un acorde', (texto, raiz, sufijo, bajo) => {
  expect(partir(texto)).toMatchObject({ raiz, sufijo, bajo })
})

test.each(['Hola', 'Emma', 'Dame', 'Add', 'Verse 1', 'x2', '|', '', 'H', 'Eno', 'Bad', 'Solo', 'La la'])('«%s» no es un acorde', (texto) => {
  expect(partir(texto)).toBeNull()
})

test('mueve el acorde y su bajo, y los nombra según el tono al que va', () => {
  expect(['G', 'D/F#', 'Em7'].map((a) => mover(a, 1, { raiz: 8, menor: false }))).toEqual(['Ab', 'Eb/G', 'Fm7'])
  expect(['G', 'D/F#', 'Em7'].map((a) => mover(a, 2, { raiz: 9, menor: false }))).toEqual(['A', 'E/G#', 'F#m7'])
  expect(mover('C', -1, { raiz: 11, menor: false })).toBe('B')
})

test('sin mover conserva cómo se escribió, pero el solfeo pasa a cifrado', () => {
  const tono = { raiz: 0, menor: false }
  expect(['A#', 'Bb', 'LAm', 'Do♯/Mi'].map((a) => mover(a, 0, tono))).toEqual(['A#', 'Bb', 'Am', 'C#/E'])
  expect(mover('A#', 12, tono)).toBe('A#')
  expect(mover('N.C.', 3, tono)).toBe('N.C.')
})

test.each([
  [['G', 'D', 'Em', 'C'], 7, false],
  [['Em', 'C', 'G', 'D', 'Em'], 4, true],
  [['Am', 'F', 'C', 'G', 'Am'], 9, true],
  [['Dm', 'G7', 'C', 'Am', 'Dm', 'G7', 'C'], 0, false],
  [['D', 'A', 'Bm', 'G'], 2, false],
] as const)('deduce el tono de %j', (acordes, raiz, menor) => {
  expect(tonoDe([...acordes])).toEqual({ raiz, menor })
})

test('sin acordes no hay tono', () => expect(tonoDe([])).toBeNull())
