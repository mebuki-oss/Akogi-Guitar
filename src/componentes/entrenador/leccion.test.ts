import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { montarHook } from '../../hooks/montarHook'
import { useEjercicio } from '../../hooks/useEjercicio'
import { useRegistroAutomatico } from '../../hooks/useRegistroAutomatico'
import { BPM_MAXIMO, BPM_MINIMO, compasesDe, PULSOS } from '../../lib/entrenador'
import { borrarSesion, calcularRacha, claveFecha, minutosDelDia, obtenerEstado } from '../../lib/practiceStore'

const sonido = vi.hoisted(() => ({
  iniciarAudio: async () => {},
  iniciarPulso: vi.fn(),
  pararPulso: () => {},
  fijarBpm: () => {},
  sonarClic: () => {},
}))
vi.mock('../../audio/carga', () => ({ cargarSonido: async () => sonido, sonido: () => sonido }))
vi.mock('../../lib/pantalla', () => ({ retenerPantalla: () => () => {} }))

beforeEach(() => void vi.useFakeTimers({ now: new Date(2026, 2, 10, 18) }))
afterEach(() => {
  obtenerEstado().datos.sesiones.forEach((s) => borrarSesion(s.id))
  vi.useRealTimers()
})

/** Una lección entera, con el reloj avanzando lo que dura cada pulso. Devuelve si llegó al final. */
async function leccion(bpm: number, cuantos: number, pulsos = Infinity) {
  const alAcabar = vi.fn()
  const { actual, desmontar } = montarHook(() => {
    const ejercicio = useEjercicio({ bpm, cuantos, alAcabar, alFallar: () => {} })
    useRegistroAutomatico('Acordes', ejercicio.estado.fase !== 'quieto') // como en Practica.tsx
    return ejercicio
  })
  await act(() => actual().empezar())
  const alSonar = sonido.iniciarPulso.mock.lastCall![0]
  for (let n = 0; n < pulsos && actual().estado.fase !== 'quieto'; n++) {
    act(alSonar(n))
    act(() => void vi.advanceTimersByTime(60_000 / bpm))
  }
  desmontar()
  return alAcabar.mock.calls.length === 1
}
const racha = () => calcularRacha(obtenerEstado().datos.sesiones, claveFecha())

test.each([2, 3, 4].flatMap((cuantos) => [40, 41, 52, 53, 55, 71, 86, 89, 125, 160].map((bpm) => ({ cuantos, bpm }))))(
  'una lección completa de $cuantos acordes a $bpm BPM cuenta como día practicado',
  async ({ cuantos, bpm }) => {
    expect(await leccion(bpm, cuantos)).toBe(true)
    expect(minutosDelDia(obtenerEstado().datos.sesiones)).toBeGreaterThanOrEqual(1)
    expect(racha()).toBe(1)
  },
)

test('dos lecciones el mismo día siguen siendo un día', async () => {
  await leccion(60, 2)
  await leccion(80, 4)
  expect(racha()).toBe(1)
})

test('una lección dejada a los pocos segundos no cuenta', async () => {
  expect(await leccion(60, 2, 15)).toBe(false)
  expect(racha()).toBe(0)
})

test('a cualquier tempo, la lección con su entrada pasa del minuto', () => {
  const cortas = [2, 3, 4].flatMap((cuantos) =>
    Array.from({ length: BPM_MAXIMO - BPM_MINIMO + 1 }, (_, n) => BPM_MINIMO + n)
      .filter((bpm) => ((compasesDe(bpm, cuantos) + 1) * PULSOS * 60) / bpm <= 60)
      .map((bpm) => `${cuantos} acordes a ${bpm}`))
  expect(cortas).toEqual([])
})
