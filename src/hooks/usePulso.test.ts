import { act } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { compasDe } from '../datos/compases'
import { montarHook } from './montarHook'
import { usePulso } from './usePulso'

const sonido = vi.hoisted(() => ({
  iniciarAudio: vi.fn(async () => {}),
  iniciarPulso: vi.fn(),
  pararPulso: vi.fn(),
  fijarBpm: vi.fn(),
  sonarClic: vi.fn(),
}))
vi.mock('../audio/carga', () => ({ cargarSonido: async () => sonido, sonido: () => sonido }))
beforeEach(() => void vi.clearAllMocks())

test('la entrada se cuenta en negativo y termina en el primer pulso del compás', async () => {
  const { actual } = montarHook(() => usePulso({ bpm: 80, acentos: compasDe('3/4').acentos, entrada: 3 }))
  await act(() => actual().alternar())
  expect(sonido.fijarBpm).toHaveBeenLastCalledWith(80)
  const alSonar = sonido.iniciarPulso.mock.calls[0][0]
  const vistos = Array.from({ length: 5 }, (_, i) => {
    act(alSonar(i))
    return [actual().paso, actual().pulso]
  })
  expect(vistos).toEqual([[-3, 0], [-2, 1], [-1, 2], [0, 0], [1, 1]])
  expect(sonido.sonarClic.mock.calls.map(([acento]) => acento)).toEqual(['fuerte', 'debil', 'debil', 'fuerte', 'debil'])
})

test('si el audio no arranca lo dice, y se puede volver a intentar', async () => {
  sonido.iniciarAudio.mockRejectedValueOnce(new Error('sin audio'))
  const { actual } = montarHook(() => usePulso({ bpm: 80, acentos: compasDe('4/4').acentos }))
  await act(() => actual().alternar())
  expect(actual()).toMatchObject({ activo: false, fallo: true })
  await act(() => actual().alternar())
  expect(actual()).toMatchObject({ activo: true, fallo: false })
})
