import { act } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { montarHook } from './montarHook'
import { useEjercicio } from './useEjercicio'

const sonido = vi.hoisted(() => ({
  iniciarAudio: vi.fn(async () => {}),
  iniciarPulso: vi.fn(),
  pararPulso: vi.fn(),
  fijarBpm: vi.fn(),
  sonarClic: vi.fn(),
}))
const soltar = vi.hoisted(() => vi.fn())
vi.mock('../audio/carga', () => ({ cargarSonido: async () => sonido, sonido: () => sonido }))
vi.mock('../lib/pantalla', () => ({ retenerPantalla: () => soltar }))

const alAcabar = vi.fn()
const alFallar = vi.fn()
beforeEach(() => void vi.clearAllMocks())

const montar = (bpm = 60) => montarHook(() => useEjercicio({ bpm, alAcabar, alFallar }))
/** Hace sonar y pinta los pulsos siguientes, como el reloj de audio. */
const pulsar = (veces: number) => {
  const alSonar = sonido.iniciarPulso.mock.lastCall![0]
  for (let i = 0; i < veces; i++) act(alSonar(i))
}

test('cuenta cuatro y cambia de acorde cada cuatro pulsos', async () => {
  const { actual } = montar()
  await act(() => actual().empezar())
  expect(sonido.fijarBpm).toHaveBeenCalledWith(60)
  pulsar(1)
  expect(actual().estado).toEqual({ fase: 'cuenta', pulso: 0, compas: 0, acorde: 0 })
  pulsar(4)
  expect(actual().estado).toEqual({ fase: 'tocando', pulso: 0, compas: 0, acorde: 0 })
  pulsar(4)
  expect(actual().estado).toEqual({ fase: 'tocando', pulso: 0, compas: 1, acorde: 1 })
  pulsar(7)
  expect(actual().estado).toEqual({ fase: 'tocando', pulso: 3, compas: 2, acorde: 0 })
  expect(sonido.sonarClic.mock.calls.slice(0, 9).map(([acento]) => acento)).toEqual([
    'medio', 'medio', 'medio', 'medio', 'fuerte', 'debil', 'debil', 'debil', 'fuerte',
  ])
})

test('a 60 son 16 compases: al completarlos avisa una vez, calla y suelta la pantalla', async () => {
  const { actual } = montar()
  await act(() => actual().empezar())
  pulsar(4 + 16 * 4)
  expect(alAcabar).not.toHaveBeenCalled()
  pulsar(1)
  expect(alAcabar).toHaveBeenCalledOnce()
  expect(actual().estado).toEqual({ fase: 'quieto' })
  expect(sonido.sonarClic).toHaveBeenCalledTimes(4 + 16 * 4)
  expect(sonido.pararPulso).toHaveBeenCalled()
  expect(soltar).toHaveBeenCalledOnce()
  pulsar(1) // un pulso que ya estaba en camino
  expect(alAcabar).toHaveBeenCalledOnce()
})

test('detenido a mitad no cuenta como hecho, y se puede volver a empezar', async () => {
  const { actual } = montar()
  await act(() => actual().empezar())
  pulsar(10)
  act(() => actual().parar())
  expect(actual().estado).toEqual({ fase: 'quieto' })
  expect(alAcabar).not.toHaveBeenCalled()
  await act(() => actual().empezar())
  pulsar(1)
  expect(actual().estado).toMatchObject({ fase: 'cuenta', pulso: 0 })
})

test('un doble toque no lo pone en marcha dos veces', async () => {
  const { actual } = montar()
  await act(async () => void (await Promise.all([actual().empezar(), actual().empezar()])))
  expect(sonido.iniciarPulso).toHaveBeenCalledOnce()
})

test('al pasar a otra aplicación se detiene', async () => {
  const { actual } = montar()
  await act(() => actual().empezar())
  pulsar(6)
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  vi.restoreAllMocks()
  expect(actual().estado).toEqual({ fase: 'quieto' })
  expect(alAcabar).not.toHaveBeenCalled()
})

test('detenido antes de que arranque el audio, no llega a sonar', async () => {
  let listo = () => {}
  sonido.iniciarAudio.mockReturnValueOnce(new Promise((r) => (listo = r)))
  const { actual } = montar()
  await act(async () => void actual().empezar())
  expect(actual().estado).toEqual({ fase: 'arrancando' })
  act(() => actual().parar())
  await act(async () => listo())
  expect(sonido.iniciarPulso).not.toHaveBeenCalled()
})

test('si el audio no arranca, lo dice y vuelve a estar listo', async () => {
  sonido.iniciarAudio.mockRejectedValueOnce(new Error('sin audio'))
  const { actual } = montar()
  await act(() => actual().empezar())
  expect(alFallar).toHaveBeenCalledOnce()
  expect(actual().estado).toEqual({ fase: 'quieto' })
  expect(soltar).toHaveBeenCalledOnce()
})

test('al salir de la pantalla deja de sonar', async () => {
  const { actual, desmontar } = montar()
  await act(() => actual().empezar())
  desmontar()
  expect(sonido.pararPulso).toHaveBeenCalled()
  expect(soltar).toHaveBeenCalledOnce()
})

test('una progresión pasa por sus cuatro acordes y vuelve al primero', async () => {
  const { actual } = montarHook(() => useEjercicio({ bpm: 60, cuantos: 4, alAcabar, alFallar }))
  await act(() => actual().empezar())
  pulsar(4)
  const vistos: unknown[] = []
  for (let i = 0; i < 6; i++) {
    pulsar(4)
    vistos.push((actual().estado as { acorde: number }).acorde)
  }
  expect(vistos).toEqual([0, 1, 2, 3, 0, 1])
})

test('puede empezar ya con un tempo nuevo', async () => {
  const { actual } = montar(60)
  await act(() => actual().empezar(120))
  expect(sonido.fijarBpm).toHaveBeenCalledWith(120)
  pulsar(4 + 30 * 4)
  expect(alAcabar).not.toHaveBeenCalled()
  pulsar(1)
  expect(alAcabar).toHaveBeenCalledOnce()
})
