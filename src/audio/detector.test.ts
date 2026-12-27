import { expect, test } from 'vitest'
import { CUERDAS, cuerdaMasCercana, desviacion, midiAFrecuencia } from '../datos/afinacion'
import { AFINACIONES, IDS_AFINACION } from '../datos/afinaciones'
import { cambiarAjuste } from '../lib/ajustesLocales'
import { crearDetector } from './detector'

const PASO = 50 // ms entre lecturas, como en useAfinador

/** Cuerda pulsada: seis armónicos que se apagan, los agudos antes. */
const cuerda = (frecuencia: number) => (t: number) => {
  let v = 0
  for (let n = 1; n <= 6; n++) v += (Math.sin(2 * Math.PI * frecuencia * n * t + n) * Math.exp(-0.5 * n * t)) / n
  return 0.1 * v
}

/** Ruido siempre igual, para que la prueba no dependa del azar. */
function ruido(nivel: number) {
  let semilla = 1
  return () => nivel * (((semilla = (semilla * 16807) % 2147483647) / 2147483647) * 2 - 1)
}

/** Lecturas seguidas durante `ms`, empezando en el momento `desde`. */
function escuchar(detector: ReturnType<typeof crearDetector>, onda: (t: number) => number, muestreo: number, ms: number, desde = 0) {
  const lecturas: (number | null)[] = []
  for (let ahora = desde; ahora < desde + ms; ahora += PASO) {
    const muestras = Float32Array.from({ length: detector.muestras }, (_, i) => onda((ahora - desde) / 1000 + i / muestreo))
    lecturas.push(detector.leer(muestras, ahora))
  }
  return lecturas
}

const casos = CUERDAS.flatMap(({ nota, midi }, indice) => [-40, 0, 40].map((cents) => ({ nota, midi, indice, cents })))

test.each(casos)('$nota a $cents cents: da la cuerda y la desviación', ({ midi, indice, cents }) => {
  const lectura = escuchar(crearDetector(48_000), cuerda(midiAFrecuencia(midi + cents / 100)), 48_000, 500).at(-1)!
  const medida = cuerdaMasCercana(lectura)
  expect(medida.indice).toBe(indice)
  expect(Math.abs(medida.cents - cents)).toBeLessThan(1)
})

test.each([44_100, 96_000])('mide igual con un micrófono a %i Hz', (muestreo) => {
  const lectura = escuchar(crearDetector(muestreo), cuerda(110), muestreo, 500).at(-1)!
  expect(Math.abs(desviacion(lectura, 1))).toBeLessThan(1)
})

test('sin una cuerda sonando no da ninguna nota', () => {
  expect(escuchar(crearDetector(48_000), () => 0, 48_000, 1000).every((l) => l === null)).toBe(true)
  expect(escuchar(crearDetector(48_000), ruido(0.01), 48_000, 1000).every((l) => l === null)).toBe(true)
})

test('al callar mantiene la nota un momento y después la suelta', () => {
  const detector = crearDetector(48_000)
  escuchar(detector, cuerda(110), 48_000, 500)
  const lecturas = escuchar(detector, () => 0, 48_000, 2000, 500)
  expect(lecturas[0]).not.toBeNull()
  expect(lecturas.at(-1)).toBeNull()
})

test('la calibración mueve la referencia', () => {
  cambiarAjuste({ a4: 432 })
  expect(midiAFrecuencia(69)).toBe(432)
  expect(cuerdaMasCercana(108)).toEqual({ indice: 1, cents: expect.closeTo(0) })
  cambiarAjuste({ a4: 440 })
})

test.each(IDS_AFINACION.flatMap((id) => [-40, 0, 40].map((cents) => ({ id, cents }))))('$id a $cents cents: reconoce las seis cuerdas', ({ id, cents }) => {
  cambiarAjuste({ selectedTuning: id })
  AFINACIONES[id].forEach(({ midi }, indice) => {
    const lectura = escuchar(crearDetector(48_000), cuerda(midiAFrecuencia(midi + cents / 100)), 48_000, 500).at(-1)!
    const medida = cuerdaMasCercana(lectura)
    expect(medida.indice).toBe(indice)
    expect(Math.abs(medida.cents - cents)).toBeLessThan(1)
    expect(Math.abs(desviacion(lectura, indice) - cents)).toBeLessThan(1)
  })
  cambiarAjuste({ selectedTuning: 'standard' })
})

test('las notas de cada afinación son las que dicen sus nombres', () => {
  const nombres = (id: keyof typeof AFINACIONES) => AFINACIONES[id].map((c) => c.nota).join(' ')
  expect(nombres('standard')).toBe('E2 A2 D3 G3 B3 E4')
  expect(nombres('dropD')).toBe('D2 A2 D3 G3 B3 E4')
  expect(nombres('ebStandard')).toBe('E♭2 A♭2 D♭3 G♭3 B♭3 E♭4')
  const SEMITONOS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
  for (const { nota, midi } of Object.values(AFINACIONES).flat())
    expect(SEMITONOS[nota[0]] - (nota.includes('♭') ? 1 : 0) + 12 * (Number(nota.at(-1)) + 1)).toBe(midi)
})

test('con silencio, ruido o muestras imposibles no inventa ninguna nota, y después sigue midiendo', () => {
  const imposibles: Record<string, (t: number) => number> = {
    ceros: () => 0, 'todo NaN': () => NaN, 'algún NaN': (t) => (Math.round(t * 48_000) % 100 ? cuerda(110)(t) : NaN),
    infinito: () => Infinity, 'corriente continua': () => 0.5, ruido: ruido(0.3),
  }
  for (const [nombre, onda] of Object.entries(imposibles)) {
    const detector = crearDetector(48_000)
    expect(escuchar(detector, onda, 48_000, 500), nombre).toEqual(Array(10).fill(null))
    expect(cuerdaMasCercana(escuchar(detector, cuerda(110), 48_000, 500, 500).at(-1)!), nombre).toMatchObject({ indice: 1 })
  }
})
