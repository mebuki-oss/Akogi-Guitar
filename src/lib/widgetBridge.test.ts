import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import lector from '../../android/app/src/main/kotlin/com/akogi/app/WidgetComun.kt?raw'
import type { Sesion } from './practiceStore'

/** Lo único simulado es el complemento nativo: guarda lo que recibe, como WidgetPlugin.kt. */
const nativo = vi.hoisted(() => ({ recibidos: [] as string[], falla: false }))
let plataforma = 'android'
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => plataforma },
  registerPlugin: () => ({
    actualizar: async ({ resumen }: { resumen: string }) => {
      if (nativo.falla) throw new Error('fallo nativo')
      nativo.recibidos.push(resumen)
    },
  }),
}))

interface Resumen {
  date: string
  streak: number
  minutesToday: number
  dailyGoal: number
  practicedToday: boolean
  last7Days: { date: string; label: string; practiced: boolean }[]
  heatmap: { start: string; levels: string; months: string[]; days: string[] }
  theme: string
  lang: string
}
const ultimo = (): Resumen => JSON.parse(nativo.recibidos.at(-1)!)

const practicadas = (minutos: number, ...fechas: string[]): Sesion[] =>
  fechas.map((fecha) => ({ id: fecha, fecha, momento: 1, categoria: 'Acordes', minutos, nota: 'Blackbird', origen: 'manual' }))

const oyendo: Parameters<typeof document.removeEventListener>[] = []
const cerrar = () => oyendo.splice(0).forEach((o) => document.removeEventListener(...o))

async function abrir(sesiones: Sesion[] = []) {
  localStorage.setItem('seis-cuerdas:practica', JSON.stringify({ version: 2, nombre: 'Ana', meta: 30, rutina: [], sesiones }))
  cerrar()
  const oir = vi.spyOn(document, 'addEventListener')
  vi.resetModules()
  const { vigilarWidget } = await import('./widgetBridge')
  const practica = await import('./practiceStore')
  const { cambiarTema } = await import('./tema')
  const { cambiarIdioma } = await import('../i18n')
  vigilarWidget()
  oyendo.push(...(oir.mock.calls as typeof oyendo))
  oir.mockRestore()
  return { ...practica, cambiarTema, cambiarIdioma }
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('seis-cuerdas:idioma', 'es')
  plataforma = 'android'
  Object.assign(nativo, { recibidos: [], falla: false })
  // Domingo 1 de marzo de 2026: la semana empieza en febrero.
  vi.useFakeTimers({ now: new Date(2026, 2, 1, 23, 30), toFake: ['Date'] })
})
afterEach(() => {
  cerrar()
  vi.useRealTimers()
})

test('manda la racha, los minutos y los últimos siete días con su fecha local', async () => {
  await abrir(practicadas(12.7, '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01'))
  expect(ultimo()).toMatchObject({ date: '2026-03-01', streak: 4, minutesToday: 12, dailyGoal: 30, practicedToday: true, theme: 'hinoki', lang: 'es' })
  expect(ultimo().last7Days).toEqual([
    { date: '2026-02-23', label: 'L', practiced: false },
    { date: '2026-02-24', label: 'M', practiced: false },
    { date: '2026-02-25', label: 'X', practiced: false },
    { date: '2026-02-26', label: 'J', practiced: true },
    { date: '2026-02-27', label: 'V', practiced: true },
    { date: '2026-02-28', label: 'S', practiced: true },
    { date: '2026-03-01', label: 'D', practiced: true },
  ])
})

test('medio minuto se ve en el mapa, pero no cuenta como día practicado', async () => {
  await abrir(practicadas(0.5, '2026-03-01'))
  expect(ultimo()).toMatchObject({ streak: 0, minutesToday: 0, practicedToday: false })
  expect(ultimo().last7Days.at(-1)!.practiced).toBe(false)
  expect(ultimo().heatmap.levels.at(-1)).toBe('1')
})

test('el mapa empieza en lunes, llega justo hasta hoy y cada día está en su sitio', async () => {
  await abrir([...practicadas(5, '2026-02-23'), ...practicadas(45, '2026-02-28'), ...practicadas(15, '2025-12-31')])
  const { start, levels, months, days } = ultimo().heatmap
  const dia = (fecha: string) => (Date.parse(fecha) - Date.parse(start)) / 86_400_000
  expect(new Date(`${start}T12:00`).getDay()).toBe(1)
  expect(levels).toHaveLength(20 * 7) // hoy es domingo: la última semana está completa
  expect(levels).toMatch(/^[0-4]+$/)
  expect(dia('2026-03-01')).toBe(levels.length - 1)
  expect([levels[dia('2026-02-23')], levels[dia('2026-02-28')], levels[dia('2025-12-31')], levels[dia('2026-03-01')]]).toEqual(['1', '4', '2', '0'])
  expect([...levels].filter((n) => n !== '0')).toHaveLength(3)
  expect(months).toHaveLength(12)
  expect(days).toHaveLength(7)
})

test('lleva todas las claves que lee el widget en Kotlin, y ninguna de más', async () => {
  await abrir()
  const leidas = (texto: string, objeto: string) =>
    [...texto.matchAll(new RegExp(`${objeto}\\??\\.(?:opt|get)\\w+\\("(\\w+)"`, 'g'))].map(([, clave]) => clave)
  const r = ultimo()
  expect(new Set(leidas(lector, 'json'))).toEqual(new Set(Object.keys(r)))
  expect(new Set(leidas(lector, 'mapa'))).toEqual(new Set(Object.keys(r.heatmap)))
  expect(new Set([...leidas(lector, 'it'), ...leidas(lector, 'value'), ...leidas(lector, 'semana\\[fecha\\]')])).toEqual(new Set(Object.keys(r.last7Days[0])))
})

test('no lleva el nombre, las notas ni nada más de la persona', async () => {
  await abrir(practicadas(10, '2026-03-01'))
  expect(nativo.recibidos.at(-1)).not.toMatch(/Ana|Blackbird/)
})

test('se manda al practicar, al cambiar la meta, el tema o el idioma, y no se repite si nada cambia', async () => {
  const { cambiarIdioma, cambiarMeta, cambiarNombre, cambiarTema, registrarSesion } = await abrir()
  expect(nativo.recibidos).toHaveLength(1)
  registrarSesion('Acordes', 10)
  expect(ultimo()).toMatchObject({ streak: 1, minutesToday: 10, practicedToday: true })
  cambiarMeta(45)
  expect(ultimo().dailyGoal).toBe(45)
  cambiarTema('washi')
  expect(ultimo().theme).toBe('washi')
  cambiarIdioma('ja')
  expect(ultimo()).toMatchObject({ lang: 'ja', heatmap: { months: expect.arrayContaining(['1月']) } })
  const antes = nativo.recibidos.length
  cambiarNombre('Luis')
  document.dispatchEvent(new Event('visibilitychange'))
  expect(nativo.recibidos).toHaveLength(antes)
})

test('al volver después de medianoche manda el día nuevo', async () => {
  await abrir(practicadas(20, '2026-02-28', '2026-03-01'))
  vi.setSystemTime(new Date(2026, 2, 2, 0, 1))
  document.dispatchEvent(new Event('visibilitychange'))
  expect(ultimo()).toMatchObject({ date: '2026-03-02', streak: 2, minutesToday: 0, practicedToday: false })
  expect(ultimo().last7Days.at(-1)).toEqual({ date: '2026-03-02', label: 'L', practiced: false })
})

test('si Android falla, se vuelve a mandar en cuanto se pueda', async () => {
  nativo.falla = true
  await abrir(practicadas(20, '2026-03-01'))
  expect(nativo.recibidos).toHaveLength(0)
  await Promise.resolve()
  nativo.falla = false
  document.dispatchEvent(new Event('visibilitychange'))
  expect(ultimo()).toMatchObject({ streak: 1 })
})

test('en la web no hace nada', async () => {
  plataforma = 'web'
  const { registrarSesion } = await abrir()
  registrarSesion('Acordes', 10)
  expect(nativo.recibidos).toEqual([])
})
