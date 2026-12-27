import { expect, test } from 'vitest'
import { crearRevision, SEGUIDAS } from './cuerdasAfinadas'

/** Hace sonar una cuerda durante unas lecturas y dice si con ella quedó afinada la guitarra. */
const tocar = (revisar: ReturnType<typeof crearRevision>, cuerda: number, cents: number, lecturas = SEGUIDAS) =>
  Array.from({ length: lecturas }, () => revisar(cuerda, cents)).includes(true)

test('avisa una vez, al quedar la sexta cuerda', () => {
  const revisar = crearRevision()
  expect([0, 1, 2, 3, 4].map((i) => tocar(revisar, i, 2))).toEqual([false, false, false, false, false])
  expect(tocar(revisar, 5, -3)).toBe(true)
  expect(tocar(revisar, 5, -3, 40)).toBe(false)
  expect(tocar(revisar, 0, 1)).toBe(false)
})

test('pasar por el punto justo al girar la clavija no cuenta', () => {
  const revisar = crearRevision()
  for (const i of [0, 1, 2, 3, 4]) tocar(revisar, i, 0)
  expect(tocar(revisar, 5, 0, SEGUIDAS - 1)).toBe(false)
  expect(tocar(revisar, 5, 12, 1)).toBe(false)
  expect(tocar(revisar, 5, 0, SEGUIDAS - 1)).toBe(false)
  expect(tocar(revisar, 5, 0, 1)).toBe(true)
})

test('si una cuerda ya afinada se va, hay que volver a afinarla', () => {
  const revisar = crearRevision()
  for (const i of [0, 1, 2, 3, 4]) tocar(revisar, i, 0)
  tocar(revisar, 0, -20)
  expect(tocar(revisar, 5, 0)).toBe(false)
  expect(tocar(revisar, 0, 0)).toBe(true)
})

test('el ataque de la púa, unas lecturas altas, no estropea una cuerda afinada', () => {
  const revisar = crearRevision()
  for (const i of [0, 1, 2, 3, 4]) tocar(revisar, i, 0)
  tocar(revisar, 0, 14, 3)
  expect(tocar(revisar, 5, 0)).toBe(true)
})
