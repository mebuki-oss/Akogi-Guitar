import { expect, test } from 'vitest'
import type { Sesion } from './practiceStore'
import { fusionar, mismoProgreso, posteriorA, RUTINA_INICIAL, type Progreso } from './progreso'

const sesion = (id: string, cambio: Partial<Sesion> = {}): Sesion => ({
  id, fecha: '2026-03-10', momento: 1, categoria: 'Acordes', minutos: 10, nota: '', origen: 'manual', ...cambio,
})
const progreso = (cambio: Partial<Progreso>): Progreso => ({
  sesiones: [], rutina: RUTINA_INICIAL, rutinaActualizada: 1, borradas: [], intentos: [], ...cambio,
})
const ids = (lista: { id: string }[]) => lista.map(({ id }) => id)
const escalas = { id: 'escalas', texto: 'Escalas', minutos: 5 }

test('junta los dos dispositivos sin repetir, sea cual sea el primero', () => {
  const uno = progreso({ sesiones: [sesion('a'), sesion('b', { momento: 2 })] })
  const otro = progreso({ sesiones: [sesion('b', { momento: 2 }), sesion('c', { momento: 3 })] })
  expect(ids(fusionar(uno, otro).sesiones)).toEqual(['a', 'b', 'c'])
  expect(mismoProgreso(fusionar(uno, otro), fusionar(otro, uno))).toBe(true)
})

test('lo borrado en un dispositivo no vuelve desde el otro', () => {
  const con = progreso({ sesiones: [sesion('a'), sesion('b')] })
  const sin = progreso({ sesiones: [sesion('b')], borradas: ['a'] })
  for (const junto of [fusionar(con, sin), fusionar(sin, con)]) expect(junto).toMatchObject({ sesiones: [{ id: 'b' }], borradas: ['a'] })
})

test('del uso automático del día vale el más avanzado', () => {
  const antes = progreso({ sesiones: [sesion('auto', { origen: 'auto', minutos: 4 })] })
  const despues = progreso({ sesiones: [sesion('auto', { origen: 'auto', minutos: 9 })] })
  for (const junto of [fusionar(antes, despues), fusionar(despues, antes)]) expect(junto.sesiones).toMatchObject([{ minutos: 9 }])
})

test('la misma tarea marcada el mismo día en dos dispositivos cuenta una vez', () => {
  const movil = progreso({ sesiones: [sesion('a', { tareaId: 'cambios' })] })
  const tableta = progreso({
    sesiones: [sesion('b', { tareaId: 'cambios', momento: 2 }), sesion('c', { tareaId: 'cambios', fecha: '2026-03-11', momento: 3 })],
  })
  expect(ids(fusionar(movil, tableta).sesiones)).toEqual(['a', 'c'])
})

test('vale la rutina cambiada más tarde; si la propia no tiene fecha, sus tareas se añaden', () => {
  const reciente = progreso({ rutina: [escalas], rutinaActualizada: 5 })
  const anterior = progreso({ rutinaActualizada: 3 })
  expect(ids(fusionar(reciente, anterior).rutina)).toEqual(['escalas'])
  expect(ids(fusionar(anterior, reciente).rutina)).toEqual(['escalas'])
  const sinFecha = progreso({ rutina: [...RUTINA_INICIAL, { ...escalas, id: 'propia' }], rutinaActualizada: 0 })
  expect(ids(fusionar(sinFecha, reciente).rutina)).toEqual(['escalas', 'propia'])
})

test('con otra cuenta solo pasa lo posterior a la última copia de la anterior', () => {
  const deAna = progreso({ sesiones: [sesion('a', { momento: 5 }), sesion('b', { momento: 15 })], rutina: [escalas], rutinaActualizada: 5 })
  expect(posteriorA(deAna, 10)).toEqual({ sesiones: [sesion('b', { momento: 15 })], rutina: RUTINA_INICIAL, rutinaActualizada: 0, borradas: [], intentos: [] })
})

test('los intentos del entrenador se juntan sin repetir, y con otra cuenta solo pasan los nuevos', () => {
  const intento = (momento: number, par = 'C-G') => ({ momento, par, bpm: 60, nota: 'bien' as const })
  const movil = progreso({ intentos: [intento(1), intento(20)] })
  const tableta = progreso({ intentos: [intento(1), intento(5, 'C-Am')] })
  for (const junto of [fusionar(movil, tableta), fusionar(tableta, movil)])
    expect(junto.intentos).toEqual([intento(1), intento(5, 'C-Am'), intento(20)])
  expect(mismoProgreso(movil, tableta)).toBe(false)
  expect(posteriorA(movil, 10).intentos).toEqual([intento(20)])
})
