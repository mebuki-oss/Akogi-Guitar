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
