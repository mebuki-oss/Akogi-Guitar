import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Sesion } from './practiceStore'

const CLAVE = 'seis-cuerdas:practica'
const MINUTO = 60_000
const HOY = '2026-03-10'

/** Vuelve a leer lo guardado, como al abrir la aplicación. */
const abrir = () => {
  vi.resetModules()
  return import('./practiceStore')
}
const sesion = (cambio: Partial<Sesion> = {}): Sesion => ({
  id: 'a', fecha: HOY, momento: 1, categoria: 'Acordes', minutos: 10, nota: '', origen: 'manual', ...cambio,
})

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers({ now: new Date(2026, 2, 10, 18), toFake: ['Date'] })
})
afterEach(() => void vi.useRealTimers())

test('una tarea marcada cuenta solo hoy, y desmarcada se retira', async () => {
  const { alternarTarea, obtenerEstado, tareasHechas } = await abrir()
  const [afinar] = obtenerEstado().datos.rutina
  alternarTarea(afinar)
  const { sesiones } = obtenerEstado().datos
  expect(sesiones).toMatchObject([{ fecha: HOY, categoria: 'Afinador', minutos: 2, origen: 'rutina' }])
  expect([...tareasHechas(sesiones, HOY)]).toEqual(['afinar'])
  expect([...tareasHechas(sesiones, '2026-03-11')]).toEqual([])
  alternarTarea(afinar)
  expect(obtenerEstado().datos).toMatchObject({ sesiones: [], borradas: [sesiones[0].id] })
})

test('lo practicado sigue ahí al volver a abrir', async () => {
  const { cambiarMeta, cambiarNombre, obtenerEstado, registrarSesion } = await abrir()
  registrarSesion('Canción', 25, ' Blackbird ')
  cambiarNombre('Ana')
  cambiarMeta(30)
  const { datos } = obtenerEstado()
  expect(datos).toMatchObject({ nombre: 'Ana', meta: 30, sesiones: [{ minutos: 25, nota: 'Blackbird' }] })
  expect((await abrir()).obtenerEstado().datos).toEqual(datos)
})

test('de lo guardado descarta solo lo que no es válido', async () => {
  const sesiones = [sesion(), sesion({ minutos: -5 }), sesion({ fecha: 'ayer' }), null, sesion({ id: 'b' })]
  localStorage.setItem(CLAVE, JSON.stringify({ version: 2, meta: 'mucho', rutina: [{ id: 'x' }], sesiones }))
  expect((await abrir()).obtenerEstado().datos).toMatchObject({ meta: 15, rutina: [], sesiones: [{ id: 'a' }, { id: 'b' }] })
})

test('si lo guardado está dañado, empieza de cero y conserva una copia', async () => {
  localStorage.setItem(CLAVE, '{"sesiones": [')
  expect((await abrir()).obtenerEstado().datos.sesiones).toEqual([])
  expect(localStorage.getItem(`${CLAVE}:copia`)).toBe('{"sesiones": [')
})

test('sin espacio para guardar lo avisa, y no pierde lo que hay en pantalla', async () => {
  const { obtenerEstado, registrarSesion } = await abrir()
  vi.stubGlobal('localStorage', {
    setItem() {
      throw new DOMException('', 'QuotaExceededError')
    },
  })
  registrarSesion('Acordes', 10)
  expect(obtenerEstado()).toMatchObject({ sinGuardar: true, datos: { sesiones: [{ minutos: 10 }] } })
})

test('el uso automático se junta por día y se reparte a medianoche', async () => {
  const { obtenerEstado, registrarUso } = await abrir()
  const medianoche = new Date(2026, 2, 11).getTime()
  registrarUso('Metrónomo', medianoche - 30 * MINUTO, medianoche - 25 * MINUTO)
  registrarUso('Metrónomo', medianoche - 10 * MINUTO, medianoche + 5 * MINUTO)
  expect(obtenerEstado().datos.sesiones).toMatchObject([
    { fecha: HOY, minutos: expect.closeTo(15) },
    { fecha: '2026-03-11', minutos: expect.closeTo(5) },
  ])
})

test('no anota un uso de menos de 10 segundos, ni ninguno con el registro apagado', async () => {
  const { cambiarRegistroAutomatico, obtenerEstado, registrarUso } = await abrir()
  registrarUso('Afinador', Date.now() - 9_000, Date.now())
  cambiarRegistroAutomatico(false)
  registrarUso('Afinador', Date.now() - 10 * MINUTO, Date.now())
  expect(obtenerEstado().datos.sesiones).toEqual([])
})

test('la misma práctica anotada por la rutina y por el registro automático no cuenta doble', async () => {
  const { minutosDelDia } = await abrir()
  const dia = [sesion({ minutos: 7 }), sesion({ origen: 'rutina', minutos: 5 }), sesion({ origen: 'auto', minutos: 3 })]
  expect(minutosDelDia(dia)).toBe(12)
})

test.each([
  { caso: 'tres días seguidos', dias: { '2026-03-10': 10, '2026-03-09': 10, '2026-03-08': 10 }, racha: 3 },
  { caso: 'hoy aún no, ayer sí', dias: { '2026-03-09': 10, '2026-03-08': 10 }, racha: 2 },
  { caso: 'con un hueco', dias: { '2026-03-10': 10, '2026-03-08': 10 }, racha: 1 },
  { caso: 'un día de medio minuto', dias: { '2026-03-10': 10, '2026-03-09': 0.5, '2026-03-08': 10 }, racha: 1 },
  { caso: 'dos días sin tocar', dias: { '2026-03-08': 10 }, racha: 0 },
])('racha: $caso', async ({ dias, racha }) => {
  const { calcularRacha } = await abrir()
  expect(calcularRacha(Object.entries(dias).map(([fecha, minutos]) => sesion({ fecha, minutos })), HOY)).toBe(racha)
})

test('los intentos del entrenador siguen ahí al volver a abrir, y los que no valen se descartan', async () => {
  const { anotarIntento, obtenerEstado } = await abrir()
  anotarIntento('C-G', 60, 'bien')
  const { intentos } = obtenerEstado().datos
  expect(intentos).toEqual([{ momento: Date.now(), par: 'C-G', bpm: 60, nota: 'bien' }])
  const malos = [{ ...intentos[0], par: 'G-C' }, { ...intentos[0], nota: 'genial' }, { ...intentos[0], bpm: 0 }, null]
  localStorage.setItem(CLAVE, JSON.stringify({ version: 2, sesiones: [], rutina: [], intentos: [...malos, ...intentos] }))
  expect((await abrir()).obtenerEstado().datos.intentos).toEqual(intentos)
})

test('la tarea que se practicó con el entrenador se marca sola, con los minutos reales y una vez al día', async () => {
  const { alternarTarea, marcarTarea, obtenerEstado, tareasHechas } = await abrir()
  marcarTarea('cambios', 1)
  marcarTarea('cambios', 4)
  const { sesiones, rutina } = obtenerEstado().datos
  expect(sesiones).toMatchObject([{ categoria: 'Acordes', minutos: 1, origen: 'rutina', tareaId: 'cambios' }])
  expect([...tareasHechas(sesiones, HOY)]).toEqual(['cambios'])
  alternarTarea(rutina.find((t) => t.id === 'cambios')!) // y se puede desmarcar
  expect(obtenerEstado().datos.sesiones).toEqual([])
})

test('si quitó esa tarea de su rutina, no se anota nada', async () => {
  const { borrarTarea, marcarTarea, obtenerEstado } = await abrir()
  borrarTarea('cambios')
  marcarTarea('cambios', 3)
  expect(obtenerEstado().datos.sesiones).toEqual([])
})

test('las progresiones y la subida automática se guardan junto a los cambios de siempre', async () => {
  const { anotarIntento, obtenerEstado } = await abrir()
  anotarIntento('C-G', 60, 'bien')
  anotarIntento('G-D-Em-C', 60, 'bien', 5)
  const { intentos } = obtenerEstado().datos
  expect(intentos.map(({ par, salto }) => [par, salto])).toEqual([['C-G', undefined], ['G-D-Em-C', 5]])
  expect('salto' in intentos[0]).toBe(false)
  expect((await abrir()).obtenerEstado().datos.intentos).toEqual(intentos)
})

test('el uso automático recuerda cuándo empezó ese día, aunque se siga usando, y al volver a abrir', async () => {
  const { registrarUso } = await abrir()
  const empezo = new Date(2026, 2, 10, 9).getTime()
  registrarUso('Metrónomo', empezo, empezo + 5 * MINUTO)
  registrarUso('Metrónomo', empezo + 120 * MINUTO, empezo + 130 * MINUTO)
  const { obtenerEstado } = await abrir()
  expect(obtenerEstado().datos.sesiones).toMatchObject([{ minutos: 15, inicio: empezo, momento: empezo + 130 * MINUTO }])
})
