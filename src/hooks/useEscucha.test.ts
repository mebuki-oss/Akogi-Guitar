import { act, useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Turno } from './useEscucha'
import { montarHook } from './montarHook'
import { useEscucha } from './useEscucha'

let volumen = 0.1
let pistas: { abierta: boolean; onended: (() => void) | null; stop(): void }[] = []
/** Notas que «suenan», en semitonos MIDI. */
let suena: number[] = []

class Nodo {
  connect = <T>(destino: T) => destino
  disconnect() {}
}
class Analizador extends Nodo {
  fftSize: number
  constructor(_: unknown, opciones: { fftSize: number }) {
    super()
    this.fftSize = opciones.fftSize
  }
  get frequencyBinCount() {
    return this.fftSize / 2
  }
  getFloatTimeDomainData = (muestras: Float32Array) => void muestras.fill(volumen)
  getFloatFrequencyData(espectro: Float32Array) {
    espectro.fill(-140)
    for (const midi of suena) {
      const k = Math.round((440 * 2 ** ((midi - 69) / 12) * this.fftSize) / 48_000)
      espectro[k] = -40
      espectro[k - 1] = espectro[k + 1] = -46
    }
  }
}
class Contexto {
  state = 'running'
  sampleRate = 48_000
  resume = async () => {}
  close = async () => void (this.state = 'closed')
  createMediaStreamSource = () => new Nodo()
}
const pedirMicrofono = vi.fn(async () => {
  const pista: (typeof pistas)[number] = { abierta: true, onended: null, stop: () => void (pista.abierta = false) }
  pistas.push(pista)
  return { getTracks: () => [pista] }
})
const abiertas = () => pistas.filter((p) => p.abierta).length
const DO = [60, 64, 67, 72, 76]
const SOL = [55, 59, 62, 67, 71]

beforeEach(() => {
  volumen = 0.1
  pistas = []
  suena = []
  vi.useFakeTimers()
  vi.stubGlobal('AudioContext', Contexto)
  vi.stubGlobal('AnalyserNode', Analizador)
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: pedirMicrofono } })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

let turno: Turno | null = null
function montar() {
  turno = null
  let refrescar = () => {}
  const hook = montarHook(() => {
    const [, set] = useState(0)
    refrescar = () => set((n) => n + 1)
    return useEscucha(turno)
  })
  /** Pasa al compás `n`, con esas notas sonando, y espera a que acabe. */
  const compas = async (n: number, notas: number[]) => {
    turno = n % 2 ? { n, esperado: 'G', otro: 'C' } : { n, esperado: 'C', otro: 'G' }
    act(refrescar)
    suena = notas
    await act(async () => void (await vi.advanceTimersByTimeAsync(2000)))
  }
  const acabar = () => {
    turno = null
    act(refrescar)
  }
  return { ...hook, compas, acabar, refrescar: () => act(refrescar) }
}

test('anota cada compás según el acorde que tocaba', async () => {
  const { actual, compas, acabar } = montar()
  let respuesta
  await act(async () => void (respuesta = await actual().encender()))
  expect(respuesta).toBe('lista')
  await compas(0, DO)
  await compas(1, SOL)
  await compas(2, SOL) // no cambió
  await compas(3, [])
  acabar()
  expect(actual().compases).toEqual(['bien', 'bien', 'otro', 'nada'])
})

test('lo que aún suena al empezar el compás es del anterior, y no cuenta', async () => {
  const { actual, compas, acabar } = montar()
  await act(async () => void (await actual().encender()))
  suena = DO
  setTimeout(() => (suena = []), 450)
  const alDia = compas(0, DO)
  await alDia
  acabar()
  expect(actual().compases).toEqual(['nada'])
})

test('al apagar suelta el micrófono y conserva lo anotado; al encender empieza de nuevo', async () => {
  const { actual, compas, acabar } = montar()
  await act(async () => void (await actual().encender()))
  await compas(0, DO)
  acabar()
  act(() => actual().apagar())
  expect(abiertas()).toBe(0)
  expect(actual()).toMatchObject({ estado: 'apagado', compases: ['bien'] })
  await act(async () => void (await actual().encender()))
  expect(actual().compases).toEqual([])
})

test('sin permiso lo dice, y el ejercicio puede seguir sin micrófono', async () => {
  pedirMicrofono.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'))
  const { actual, compas, acabar } = montar()
  let respuesta
  await act(async () => void (respuesta = await actual().encender()))
  expect(respuesta).toBe('fallo')
  await compas(0, DO)
  acabar()
  expect(actual()).toMatchObject({ estado: 'apagado', error: 'bloqueado', compases: [] })
})

test('si se detiene mientras se pide el permiso, no queda abierto', async () => {
  const { actual } = montar()
  let respuesta
  await act(async () => {
    const pendiente = actual().encender()
    actual().apagar()
    respuesta = await pendiente
  })
  expect(respuesta).toBe('cancelada')
  expect(abiertas()).toBe(0)
})

const pasar = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

test('mientras escucha muestra el nivel de la guitarra, también antes del primer compás', async () => {
  const { actual } = montar()
  expect(actual().nivel).toBe(0)
  await act(async () => void (await actual().encender()))
  await pasar(200)
  expect(actual().nivel).toBe(0)
  suena = DO
  await pasar(200)
  expect(actual().nivel).toBeGreaterThan(0)
  // Baja poco a poco: un hueco de una décima no debe parecer un silencio.
  const alto = actual().nivel
  suena = []
  await pasar(100)
  expect(actual().nivel).toBe(alto - 1)
  await pasar(500)
  expect(actual().nivel).toBe(0)
})

test('al apagar, el nivel vuelve a cero', async () => {
  const { actual } = montar()
  await act(async () => void (await actual().encender()))
  suena = DO
  await pasar(200)
  act(() => actual().apagar())
  expect(actual().nivel).toBe(0)
})

test('dice que suena el acorde sin esperar a que acabe el compás', async () => {
  const { actual, refrescar } = montar()
  await act(async () => void (await actual().encender()))
  suena = DO
  turno = { n: 0, esperado: 'C', otro: 'G' }
  refrescar()
  expect(actual().suena).toBe(false)
  await pasar(800)
  expect(actual().suena).toBe(true)
  expect(actual().compases).toEqual([])
  // En cuanto toca el siguiente, hay que volver a ganárselo.
  turno = { n: 1, esperado: 'G', otro: 'C' }
  refrescar()
  expect(actual().suena).toBe(false)
  await pasar(1000)
  expect(actual().suena).toBe(false) // no cambió de acorde
  expect(actual().nivel).toBeGreaterThan(0)
})

test('al salir de la pantalla suelta el micrófono', async () => {
  const { actual, desmontar } = montar()
  await act(async () => void (await actual().encender()))
  desmontar()
  expect(abiertas()).toBe(0)
})
