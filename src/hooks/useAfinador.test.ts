import { act } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { montarHook } from './montarHook'
import { useAfinador } from './useAfinador'

const MUESTREO = 48_000
let volumen = 0.1 // 0: el micrófono da ceros exactos, como cuando Android lo silencia
let pistas: { procesada: boolean; abierta: boolean; onended: (() => void) | null; stop(): void }[] = []
let contextos: Contexto[] = []

class Nodo {
  connect = <T>(destino: T) => destino
  disconnect() {}
}
/** Siempre oye la quinta cuerda, un la de 110 Hz. */
class Analizador extends Nodo {
  fftSize: number
  constructor(_: unknown, opciones: { fftSize: number }) {
    super()
    this.fftSize = opciones.fftSize
  }
  getFloatTimeDomainData(muestras: Float32Array) {
    for (let i = 0; i < muestras.length; i++) muestras[i] = volumen * Math.sin((2 * Math.PI * 110 * i) / MUESTREO)
  }
}
class Contexto {
  state = 'running'
  sampleRate = MUESTREO
  constructor() {
    contextos.push(this)
  }
  resume = async () => {}
  close = async () => void (this.state = 'closed')
  createMediaStreamSource = () => new Nodo()
}

const pedirMicrofono = vi.fn(async ({ audio }: { audio: unknown }) => {
  const pista: (typeof pistas)[number] = { procesada: audio === true, abierta: true, onended: null, stop: () => void (pista.abierta = false) }
  pistas.push(pista)
  return { getTracks: () => [pista] }
})
const abiertas = () => pistas.filter((p) => p.abierta)
const pasar = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const ponerDetras = (oculta: boolean) =>
  act(async () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(oculta)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(oculta ? 'hidden' : 'visible')
    document.dispatchEvent(new Event('visibilitychange'))
  })

beforeEach(() => {
  volumen = 0.1
  pistas = []
  contextos = []
  vi.useFakeTimers()
  vi.stubGlobal('AudioContext', Contexto)
  vi.stubGlobal('AnalyserNode', Analizador)
  vi.stubGlobal('BiquadFilterNode', Nodo)
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: pedirMicrofono } })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

async function escuchando() {
  const hook = montarHook(useAfinador)
  await act(() => hook.actual().encender())
  await pasar(500)
  return hook
}

test('reconoce la cuerda que suena', async () => {
  const { actual } = await escuchando()
  expect(actual()).toMatchObject({ estado: 'escuchando', error: null, lectura: { indice: 1, cents: expect.closeTo(0, 0) } })
  expect(actual().nivel).toBeGreaterThan(0)
  expect(abiertas()).toMatchObject([{ procesada: false }])
})

test('en segundo plano suelta el micrófono, y al volver escucha otra vez', async () => {
  const { actual } = await escuchando()
  await ponerDetras(true)
  volumen = 0
  await pasar(5000)
  expect(abiertas()).toEqual([])
  expect(contextos.every((c) => c.state === 'closed')).toBe(true)

  volumen = 0.1
  await ponerDetras(false)
  await pasar(500)
  expect(actual()).toMatchObject({ estado: 'escuchando', error: null, lectura: { indice: 1 } })
  expect(abiertas()).toMatchObject([{ procesada: false }])
})

test('apagado a mano, no se enciende solo al volver', async () => {
  const { actual } = await escuchando()
  act(() => actual().apagar())
  await ponerDetras(true)
  await ponerDetras(false)
  await pasar(500)
  expect(actual().estado).toBe('apagado')
  expect(abiertas()).toEqual([])
})

test('al salir de la pestaña suelta el micrófono', async () => {
  const { desmontar } = await escuchando()
  desmontar()
  expect(abiertas()).toEqual([])
  expect(contextos.every((c) => c.state === 'closed')).toBe(true)
})

test('si se apaga mientras se pide el permiso, no queda nada abierto', async () => {
  const { actual } = montarHook(useAfinador)
  await act(async () => {
    const pendiente = actual().encender()
    actual().apagar()
    await pendiente
  })
  expect(pistas).toHaveLength(1)
  expect(abiertas()).toEqual([])
  expect(actual().estado).toBe('apagado')
})

test('sin permiso lo explica y queda apagado', async () => {
  pedirMicrofono.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'))
  const { actual } = await escuchando()
  expect(actual()).toMatchObject({ estado: 'apagado', error: 'bloqueado' })
  expect(contextos.every((c) => c.state === 'closed')).toBe(true)
})

test('si el micrófono se desconecta, avisa', async () => {
  const { actual } = await escuchando()
  act(() => pistas[0].onended!())
  expect(actual()).toMatchObject({ estado: 'apagado', error: 'desconectado' })
})

test('si llega mudo, prueba con el procesado del dispositivo y después avisa', async () => {
  volumen = 0
  const { actual } = await escuchando()
  await pasar(1500)
  expect(abiertas()).toMatchObject([{ procesada: true }])
  expect(actual().error).toBeNull()
  await pasar(2000)
  expect(actual().error).toBe('mudo')
  volumen = 0.1
  await pasar(100)
  expect(actual().error).toBeNull()
})

test('al apagarlo desaparece el aviso de que no llega sonido', async () => {
  volumen = 0
  const { actual } = await escuchando()
  await pasar(3500)
  expect(actual().error).toBe('mudo')
  act(() => actual().apagar())
  expect(actual()).toMatchObject({ estado: 'apagado', error: null })
})

test('si Android pausa el audio, no deja en pantalla la última nota', async () => {
  const { actual } = await escuchando()
  expect(actual().lectura).not.toBeNull()
  contextos[0].state = 'suspended' // una llamada, o el asistente
  await pasar(100)
  expect(actual()).toMatchObject({ estado: 'escuchando', lectura: null, nivel: 0 })
  contextos[0].state = 'running'
  await pasar(500)
  expect(actual().lectura).toMatchObject({ indice: 1 })
})

test('con muestras rotas del micrófono no enseña ninguna nota', async () => {
  volumen = NaN
  const { actual } = await escuchando()
  expect(actual()).toMatchObject({ estado: 'escuchando', lectura: null, nivel: 0 })
  volumen = 0.1
  await pasar(500)
  expect(actual().lectura).toMatchObject({ indice: 1, cents: expect.closeTo(0, 0) })
})

test('al encender y apagar veinte veces no queda ningún reloj, micrófono ni audio abierto', async () => {
  const { actual } = montarHook(useAfinador)
  for (let n = 0; n < 20; n++) {
    await act(() => actual().encender())
    await pasar(200)
    act(() => actual().apagar())
  }
  expect(vi.getTimerCount()).toBe(0)
  expect(pistas).toHaveLength(20)
  expect(abiertas()).toEqual([])
  expect(contextos.every((c) => c.state === 'closed')).toBe(true)
})
