import { beforeEach, expect, test, vi } from 'vitest'
import { CUERDAS } from '../datos/afinacion'
import { posicionDe } from '../datos/cambios'
import { crearOido, TRAMO } from './escucha'
import { sintetizarCuerda } from './karplus'

const MUESTREO = 48_000
const BPM = 100

/** Siempre el mismo azar: una prueba que falla a veces no sirve. */
let semilla = 0
const azar = () => {
  semilla = (semilla + 0x6d2b79f5) | 0
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
beforeEach(() => {
  semilla = 5
  vi.spyOn(Math, 'random').mockImplementation(azar)
})

const frecuencias = (cifra: string, a4 = 440) => {
  const { trastes, trasteBase } = posicionDe(cifra)
  return trastes.flatMap((traste, i) => (traste < 0 ? [] : [a4 * 2 ** ((CUERDAS[i].midi + (traste > 0 ? traste + trasteBase - 1 : 0) - 69) / 12)]))
}
/** Un compás grabado con un teléfono: el rasgueo, el clic del metrónomo y ruido de fondo. */
function grabar(cifra: string | null, { ruido = 0.01, a4 = 440 } = {}) {
  const x = new Float32Array(Math.round((240 / BPM) * MUESTREO))
  if (cifra)
    frecuencias(cifra, a4).forEach((f, orden) => {
      const inicio = Math.round((0.1 + orden * 0.012) * MUESTREO)
      const volumen = 0.2 + 0.3 * azar()
      sintetizarCuerda(f, MUESTREO, 3).forEach((v, i) => { if (inicio + i < x.length) x[inicio + i] += v * volumen })
    })
  for (let i = 0; i < x.length; i++) {
    const enPulso = (i / MUESTREO) % (60 / BPM)
    x[i] += (azar() - 0.5) * 2 * ruido + 0.3 * Math.sin(2 * Math.PI * 1100 * enPulso) * Math.exp(-enPulso / 0.015)
  }
  return x
}

/** Lo que da un AnalyserNode: ventana de Blackman y decibelios. */
function espectro(x: Float32Array, fin: number) {
  const re = new Float64Array(TRAMO)
  const im = new Float64Array(TRAMO)
  const bits = Math.log2(TRAMO)
  for (let i = 0; i < TRAMO; i++) {
    let r = 0
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b)
    const v = (2 * Math.PI * i) / TRAMO
    re[r] = (x[fin - TRAMO + i] ?? 0) * (0.42 - 0.5 * Math.cos(v) + 0.08 * Math.cos(2 * v))
  }
  for (let s = 2; s <= TRAMO; s *= 2)
    for (let j = 0; j < s / 2; j++) {
      const c = Math.cos((2 * Math.PI * j) / s)
      const d = -Math.sin((2 * Math.PI * j) / s)
      for (let a = j; a < TRAMO; a += s) {
        const b = a + s / 2
        const tr = re[b] * c - im[b] * d
        const ti = re[b] * d + im[b] * c
        re[b] = re[a] - tr
        im[b] = im[a] - ti
        re[a] += tr
        im[a] += ti
      }
    }
  return Float32Array.from({ length: TRAMO / 2 }, (_, i) => 20 * Math.log10(Math.hypot(re[i], im[i]) / TRAMO))
}

const oido = crearOido(MUESTREO, 440)
function escuchar(x: Float32Array, esperado: string, otro: string, con = oido) {
  for (let t = 0.52; t * MUESTREO <= x.length; t += 0.4) con.oir(espectro(x, Math.floor(t * MUESTREO)))
  return con.juzgar(esperado, otro)
}

test.each([['C', 'G'], ['G', 'C'], ['Em', 'Am'], ['Am', 'C'], ['F', 'C'], ['D7', 'G'], ['Bm', 'D']])('reconoce %s y no lo confunde con %s', (toca, otro) => {
  const x = grabar(toca)
  expect(escuchar(x, toca, otro)).toBe('bien')
  expect(escuchar(x, otro, toca)).toBe('otro') // se quedó en el acorde anterior
})

test('un acorde que no es ninguno de los dos no vale', () => {
  expect(escuchar(grabar('E'), 'C', 'G')).toBe('otro')
})

test('sin guitarra no oye nada, aunque suenen el clic y el ruido de la habitación', () => {
  expect(escuchar(grabar(null), 'C', 'G')).toBe('nada')
  expect(escuchar(grabar(null, { ruido: 0.1 }), 'C', 'G')).toBe('nada')
})

test('con un silencio total, o sin haber oído nada, tampoco', () => {
  expect(escuchar(new Float32Array(MUESTREO * 2), 'C', 'G')).toBe('nada')
  expect(oido.juzgar('C', 'G')).toBe('nada')
})

test('cada compás empieza de cero', () => {
  const x = grabar('C')
  oido.oir(espectro(x, MUESTREO))
  oido.vaciar()
  expect(oido.juzgar('C', 'G')).toBe('nada')
})

test('sigue la referencia del afinador: una guitarra afinada a 432 también vale', () => {
  expect(escuchar(grabar('C', { a4: 432 }), 'C', 'G', crearOido(MUESTREO, 432))).toBe('bien')
})

/** El nivel que se ve, cada décima de segundo, durante un compás entero. */
const niveles = (x: Float32Array) => {
  const lista: number[] = []
  for (let t = 0; t * MUESTREO <= x.length; t += 0.1) lista.push(oido.oir(espectro(x, Math.floor(t * MUESTREO)), false))
  return lista
}

test('el nivel sube con la guitarra, y más cuanto más fuerte suena', () => {
  const x = grabar('C')
  const fuerte = niveles(x).slice(4)
  const flojo = niveles(x.map((v) => v / 10)).slice(4)
  expect(Math.min(...fuerte)).toBeGreaterThanOrEqual(1)
  expect(Math.max(...fuerte)).toBeLessThanOrEqual(4)
  expect(Math.max(...flojo)).toBeGreaterThanOrEqual(1)
  expect(Math.max(...flojo)).toBeLessThan(Math.max(...fuerte))
})

test('el nivel no se mueve con el clic del metrónomo ni con el ruido de la habitación', () => {
  expect(Math.max(...niveles(grabar(null)))).toBe(0)
  expect(Math.max(...niveles(grabar(null, { ruido: 0.1 })))).toBe(0)
  expect(Math.max(...niveles(new Float32Array(MUESTREO)))).toBe(0)
})

test('con el teléfono lejos, el nivel no se apaga mientras el acorde sigue sonando', () => {
  const lejos = niveles(grabar('C', { ruido: 0 }).map((v) => v / 30)).slice(4, 14)
  expect(Math.min(...lejos)).toBeGreaterThanOrEqual(1)
})

test('mirar el nivel no cuenta para el compás', () => {
  oido.vaciar()
  niveles(grabar('C'))
  expect(oido.juzgar('C', 'G')).toBe('nada')
})

test('se puede preguntar cómo va el compás sin acabarlo', () => {
  const x = grabar('C')
  oido.vaciar()
  expect(oido.comoVa('C', 'G')).toBe('nada')
  oido.oir(espectro(x, Math.floor(0.62 * MUESTREO)))
  expect(oido.comoVa('C', 'G')).toBe('bien')
  expect(oido.comoVa('C', 'G')).toBe('bien')
  expect(oido.juzgar('C', 'G')).toBe('bien')
  expect(oido.comoVa('C', 'G')).toBe('nada')
})
