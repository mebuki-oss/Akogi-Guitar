import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { COMPASES } from '../datos/compases'
import { montarHook } from './montarHook'
import { useMetronomo } from './useMetronomo'

const sonido = vi.hoisted(() => ({
  iniciarAudio: vi.fn(async () => {}),
  iniciarPulso: vi.fn(),
  pararPulso: vi.fn(),
  fijarBpm: vi.fn(),
  sonarClic: vi.fn(),
}))
vi.mock('../audio/carga', () => ({ cargarSonido: async () => sonido, sonido: () => sonido }))

beforeEach(() => void vi.clearAllMocks())
afterEach(() => void vi.useRealTimers())

test('el tempo se queda entre 30 y 240', () => {
  const { actual } = montarHook(useMetronomo)
  act(() => actual().cambiarBpm(5))
  expect(actual().bpm).toBe(30)
  act(() => actual().cambiarBpm((previo) => previo + 1000))
  expect(actual().bpm).toBe(240)
  expect(sonido.fijarBpm).toHaveBeenLastCalledWith(240)
})

test('acentúa según el compás y pinta cada pulso hasta que se detiene', async () => {
  const { actual } = montarHook(useMetronomo)
  act(() => actual().cambiarCompas(COMPASES.find((c) => c.nombre === '6/8')!))
  await act(() => actual().alternar())
  const alSonar = sonido.iniciarPulso.mock.calls[0][0]
  const pintar = Array.from({ length: 7 }, (_, i) => alSonar(i))
  expect(sonido.sonarClic.mock.calls.map(([acento]) => acento)).toEqual(['fuerte', 'debil', 'debil', 'medio', 'debil', 'debil', 'fuerte'])
  act(pintar[3])
  expect(actual()).toMatchObject({ activo: true, pulso: 3 })
  await act(() => actual().alternar())
  expect(actual()).toMatchObject({ activo: false, pulso: null })
  expect(sonido.pararPulso).toHaveBeenCalled()
})

test('detenido antes de que arranque el audio, no llega a sonar', async () => {
  let listo = () => {}
  sonido.iniciarAudio.mockReturnValueOnce(new Promise((r) => (listo = r)))
  const { actual } = montarHook(useMetronomo)
  await act(async () => void actual().alternar())
  await act(() => actual().alternar())
  await act(async () => listo())
  expect(sonido.iniciarPulso).not.toHaveBeenCalled()
  expect(actual().activo).toBe(false)
})

test('si el audio no arranca, queda apagado', async () => {
  sonido.iniciarAudio.mockRejectedValueOnce(new Error('sin audio'))
  const { actual } = montarHook(useMetronomo)
  await act(() => actual().alternar())
  expect(actual().activo).toBe(false)
})

test('saca el tempo de los toques y empieza de nuevo tras una pausa', () => {
  vi.useFakeTimers()
  const { actual } = montarHook(useMetronomo)
  const tocar = (espera: number) => {
    vi.advanceTimersByTime(espera)
    act(() => actual().marcarToque())
  }
  for (const espera of [0, 500, 500, 500]) tocar(espera)
  expect(actual().bpm).toBe(120)
  for (const espera of [3000, 1000, 1000]) tocar(espera)
  expect(actual().bpm).toBe(60)
})

test('al salir de la pantalla deja de sonar', async () => {
  const { actual, desmontar } = montarHook(useMetronomo)
  await act(() => actual().alternar())
  sonido.pararPulso.mockClear()
  desmontar()
  expect(sonido.pararPulso).toHaveBeenCalled()
})

const F = 'fuerte', M = 'medio', D = 'debil'
test.each([
  ['2/4', [F, D]],
  ['3/4', [F, D, D]],
  ['4/4', [F, D, D, D]],
  ['6/8', [F, D, D, M, D, D]],
])('%s: el acento vuelve al primer pulso en cada uno de cuatro compases', async (nombre, acentos) => {
  const { actual } = montarHook(useMetronomo)
  act(() => actual().cambiarCompas(COMPASES.find((c) => c.nombre === nombre)!))
  await act(() => actual().alternar())
  const alSonar = sonido.iniciarPulso.mock.calls[0][0]
  const vistos = Array.from({ length: acentos.length * 4 }, (_, i) => {
    act(alSonar(i))
    return actual().pulso
  })
  expect(sonido.sonarClic.mock.calls.map(([a]) => a)).toEqual([...acentos, ...acentos, ...acentos, ...acentos])
  expect(vistos).toEqual([0, 1, 2, 3].flatMap(() => acentos.map((_, i) => i)))
})

test('al cambiar de compás mientras suena, el siguiente pulso es el primero del nuevo', async () => {
  const { actual } = montarHook(useMetronomo)
  await act(() => actual().alternar())
  const alSonar = sonido.iniciarPulso.mock.calls[0][0]
  for (let i = 0; i < 2; i++) act(alSonar(i))
  act(() => actual().cambiarCompas(COMPASES.find((c) => c.nombre === '3/4')!))
  sonido.sonarClic.mockClear()
  for (let i = 0; i < 4; i++) act(alSonar(i))
  expect(sonido.sonarClic.mock.calls.map(([a]) => a)).toEqual([F, D, D, F])
  expect(sonido.iniciarPulso).toHaveBeenCalledTimes(1) // no se corta ni se reinicia el sonido
})

test('el tempo elegido antes de empezar es el que suena, y cambiarlo sonando no lo reinicia', async () => {
  const { actual } = montarHook(useMetronomo)
  act(() => actual().cambiarBpm(73))
  await act(() => actual().alternar())
  expect(sonido.fijarBpm).toHaveBeenLastCalledWith(73)
  act(() => actual().cambiarBpm(150))
  expect(sonido.fijarBpm).toHaveBeenLastCalledWith(150)
  expect(sonido.iniciarPulso).toHaveBeenCalledTimes(1)
})

test('los toques desiguales se promedian, y solo cuentan los seis últimos', () => {
  vi.useFakeTimers()
  const { actual } = montarHook(useMetronomo)
  const tocar = (...esperas: number[]) => esperas.forEach((ms) => {
    vi.advanceTimersByTime(ms)
    act(() => actual().marcarToque())
  })
  tocar(0, 480, 520, 490, 510)
  expect(actual().bpm).toBe(120)
  tocar(750, 750, 750, 750, 750) // los cinco últimos intervalos son ya todos de 750 ms
  expect(actual().bpm).toBe(80)
})

test('un solo toque no cambia el tempo, y los toques muy rápidos o lentos no se salen de los límites', () => {
  vi.useFakeTimers()
  const { actual } = montarHook(useMetronomo)
  act(() => actual().marcarToque())
  expect(actual().bpm).toBe(96)
  act(() => actual().marcarToque()) // dos dedos a la vez: cero milisegundos
  expect(actual().bpm).toBe(240)
  vi.advanceTimersByTime(3000)
  act(() => actual().marcarToque())
  expect(actual().bpm).toBe(240)
  vi.advanceTimersByTime(2150)
  act(() => actual().marcarToque())
  expect(actual().bpm).toBe(30)
})
