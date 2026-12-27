import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MapaCalor } from '../componentes/practica/MapaCalor'
import { montarHook } from '../hooks/montarHook'
import { useHoy } from '../hooks/usePractica'
import { calcularRacha, claveFecha, sumarDias, type Sesion } from './practiceStore'
import { fusionar, RUTINA_INICIAL, type Progreso } from './progreso'

let n = 0
const el = (fecha: string, minutos = 10, cambio: Partial<Sesion> = {}): Sesion =>
  ({ id: `s${n++}`, fecha, momento: n, categoria: 'Acordes', minutos, nota: '', origen: 'manual', ...cambio })
const progreso = (sesiones: Sesion[], cambio: Partial<Progreso> = {}): Progreso =>
  ({ sesiones, rutina: RUTINA_INICIAL, rutinaActualizada: 1, borradas: [], intentos: [], ...cambio })
const abrir = () => {
  vi.resetModules()
  return import('./practiceStore')
}

beforeEach(() => localStorage.clear())
afterEach(() => void vi.useRealTimers())

describe('clave del día', () => {
  test('es la fecha local, también en las horas en que en UTC ya es otro día', () => {
    expect(claveFecha(new Date(2026, 0, 1, 0, 0, 0))).toBe('2026-01-01')
    expect(claveFecha(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31')
    expect(claveFecha(new Date(2028, 1, 29, 23, 59))).toBe('2028-02-29')
  })

  test.each([
    ['2026-12-31', 1, '2027-01-01'], ['2027-01-01', -1, '2026-12-31'], ['2026-04-30', 1, '2026-05-01'],
    ['2028-02-28', 1, '2028-02-29'], ['2028-02-29', 1, '2028-03-01'], ['2026-02-28', 1, '2026-03-01'],
    ['2028-03-01', -1, '2028-02-29'], ['2100-02-28', 1, '2100-03-01'], ['2028-02-29', 365, '2029-02-28'],
  ])('%s %i días → %s', (desde, dias, hasta) => expect(sumarDias(desde, dias)).toBe(hasta))

  test('día a día no se salta ni repite ninguno en seis años, con cambios de hora incluidos', () => {
    let clave = '2024-01-01'
    for (let dia = 0; dia < 6 * 366; dia++) {
      expect(clave).toBe(new Date(Date.UTC(2024, 0, 1 + dia)).toISOString().slice(0, 10))
      clave = sumarDias(clave, 1)
    }
  })
})

describe('racha', () => {
  test('una sola sesión cuenta como un día, y repetir el mismo día no suma otro', () => {
    expect(calcularRacha([el('2026-03-10')], '2026-03-10')).toBe(1)
    expect(calcularRacha([el('2026-03-10'), el('2026-03-10', 30), el('2026-03-10', 5, { categoria: 'Canción' })], '2026-03-10')).toBe(1)
  })

  test('sin practicar hoy sigue viva la de ayer; un día entero sin practicar la corta', () => {
    const dias = [el('2026-03-07'), el('2026-03-08'), el('2026-03-09')]
    expect(calcularRacha(dias, '2026-03-09')).toBe(3)
    expect(calcularRacha(dias, '2026-03-10')).toBe(3)
    expect(calcularRacha(dias, '2026-03-11')).toBe(0)
    expect(calcularRacha([...dias, el('2026-03-11')], '2026-03-11')).toBe(1)
  })

  test.each([
    ['fin de año', ['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01'],
    ['febrero bisiesto', ['2028-02-28', '2028-02-29', '2028-03-01'], '2028-03-01'],
    ['febrero normal', ['2026-02-27', '2026-02-28', '2026-03-01'], '2026-03-01'],
    ['mes de 30 días', ['2026-04-29', '2026-04-30', '2026-05-01'], '2026-05-01'],
  ])('sigue en %s', (_, dias, hoy) => expect(calcularRacha(dias.map((d) => el(d)), hoy)).toBe(3))

  test('en un año bisiesto, faltar el 29 de febrero la corta', () => {
    expect(calcularRacha([el('2028-02-27'), el('2028-02-28'), el('2028-03-01')], '2028-03-01')).toBe(1)
  })

  test('menos de un minuto en todo el día no cuenta, pero varios ratos juntos sí', () => {
    expect(calcularRacha([el('2026-03-10', 0.5)], '2026-03-10')).toBe(0)
    expect(calcularRacha([el('2026-03-10', 0.5), el('2026-03-10', 0.6)], '2026-03-10')).toBe(1)
  })

  test('da lo mismo que contar a mano en 300 historiales al azar', () => {
    let semilla = 7
    const azar = () => (semilla = (semilla * 48271) % 2147483647) / 2147483647
    for (let caso = 0; caso < 300; caso++) {
      const base = Date.UTC(2027, 11, 1 + Math.floor(azar() * 120))
      const practico = Array.from({ length: 15 }, () => azar() < 0.8) // [0] es hoy
      const clave = (haceDias: number) => new Date(base - haceDias * 86_400_000).toISOString().slice(0, 10)
      const sesiones = practico.flatMap((si, d) => (si ? Array.from({ length: 1 + Math.floor(azar() * 3) }, () => el(clave(d))) : []))
      const desde = practico[0] ? 0 : 1
      const corte = practico.indexOf(false, desde)
      expect(calcularRacha(sesiones.sort(() => azar() - 0.5), clave(0))).toBe((corte < 0 ? practico.length : corte) - desde)
    }
  })

  test('la práctica de las 23:59 y la de las 00:01 son dos días', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 31, 23, 59), toFake: ['Date'] })
    const { obtenerEstado, registrarSesion } = await abrir()
    registrarSesion('Acordes', 5)
    vi.setSystemTime(new Date(2027, 0, 1, 0, 1))
    registrarSesion('Acordes', 5)
    const { sesiones } = obtenerEstado().datos
    expect(sesiones.map((s) => s.fecha)).toEqual(['2026-12-31', '2027-01-01'])
    expect(calcularRacha(sesiones, '2027-01-01')).toBe(2)
  })
})

describe('entre dos dispositivos', () => {
  test('el mismo día practicado en los dos cuenta una vez, y los huecos se completan', () => {
    const aqui = progreso([el('2026-03-08'), el('2026-03-10')])
    const nube = progreso([el('2026-03-09'), el('2026-03-10')])
    for (const junto of [fusionar(aqui, nube), fusionar(nube, aqui)]) expect(calcularRacha(junto.sesiones, '2026-03-10')).toBe(3)
  })

  test('juntarlos otra vez no cambia nada', () => {
    const aqui = progreso([el('2026-03-08'), el('2026-03-10', 5, { tareaId: 'afinar', origen: 'rutina' })])
    const nube = progreso([el('2026-03-10', 5, { tareaId: 'afinar', origen: 'rutina' }), el('2026-03-09')])
    const junto = fusionar(aqui, nube)
    expect(junto.sesiones).toHaveLength(3)
    expect(fusionar(junto, nube)).toEqual(junto)
    expect(fusionar(aqui, junto)).toEqual(junto)
  })
})

describe('pantalla', () => {
  test('el día cambia solo a medianoche y deja de mirar al salir', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 31, 23, 59, 50) })
    const { actual, desmontar } = montarHook(useHoy)
    expect(actual()).toBe('2026-12-31')
    act(() => void vi.advanceTimersByTime(20_000))
    expect(actual()).toBe('2027-01-01')
    desmontar()
    expect(vi.getTimerCount()).toBe(0)
  })

  test('el mapa tiene un cuadro por día hasta hoy, con el 29 de febrero, y pinta cada uno según lo practicado', () => {
    const lugar = document.createElement('div')
    const raiz = createRoot(lugar)
    const sesiones = [el('2028-02-29', 45), el('2028-02-28', 15), el('2028-03-01', 5)]
    act(() => raiz.render(createElement(MapaCalor, { sesiones, hoy: '2028-03-01' })))
    const cuadros = [...lugar.querySelectorAll<HTMLElement>('[data-fecha]')]
    const fechas = cuadros.map((c) => c.dataset.fecha!)
    expect(fechas.at(-1)).toBe('2028-03-01')
    expect(fechas).toHaveLength(11 * 7 + 3) // miércoles
    expect(new Set(fechas).size).toBe(fechas.length)
    const nivel = (f: string) => cuadros[fechas.indexOf(f)].style.backgroundColor
    expect([nivel('2028-02-27'), nivel('2028-02-28'), nivel('2028-02-29'), nivel('2028-03-01')])
      .toEqual(['var(--calor-0)', 'var(--calor-2)', 'var(--calor-4)', 'var(--calor-1)'])
    act(() => raiz.unmount())
  })
})
