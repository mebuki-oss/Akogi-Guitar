import { act } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { montarHook } from './montarHook'
import { useAvance } from './useAvance'

let ahora = 0
let marcos: FrameRequestCallback[] = []
/** Pasan los segundos a 50 imágenes por segundo. */
const pasar = (segundos: number) => act(() => {
  for (let i = 0; i < segundos * 50; i++) {
    ahora += 20
    const estos = marcos
    marcos = []
    estos.forEach((f) => f(ahora))
  }
})
beforeEach(() => {
  ahora = 0
  marcos = []
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => marcos.push(f))
  vi.stubGlobal('cancelAnimationFrame', () => { marcos = [] })
  vi.spyOn(performance, 'now').mockImplementation(() => ahora)
})

/** Una pantalla de 800 con 1000 de contenido. Como en los navegadores, solo se desplaza por píxeles enteros. */
function montar(porSegundo: number) {
  const medir = () => porSegundo
  const caja = document.createElement('div')
  const pie = caja.appendChild(document.createElement('footer'))
  let y = 0
  Object.defineProperties(caja, {
    clientHeight: { value: 800 },
    scrollHeight: { value: 1000 },
    scrollTop: { get: () => y, set: (v: number) => { y = Math.min(200, Math.floor(v)) } },
  })
  const ref = { current: caja }
  const hook = montarHook(() => useAvance(ref, medir))
  return { caja, pie, activo: () => hook.actual()[0], cambiar: (si: boolean) => act(() => hook.actual()[1](si)) }
}

test('avanza lo que se le pide y se detiene cuando se le pide', () => {
  const { caja, cambiar } = montar(20)
  pasar(1)
  expect(caja.scrollTop).toBe(0)
  cambiar(true)
  pasar(5)
  expect(caja.scrollTop).toBeGreaterThanOrEqual(98)
  expect(caja.scrollTop).toBeLessThanOrEqual(100)
  cambiar(false)
  pasar(2)
  expect(caja.scrollTop).toBeLessThanOrEqual(100)
})

test('despacio también avanza, aunque cada paso sea menor que un píxel', () => {
  const { caja, cambiar } = montar(2)
  cambiar(true)
  pasar(5)
  expect(caja.scrollTop).toBeGreaterThanOrEqual(9)
})

test('con el dedo se para, y sigue desde donde se dejó', () => {
  const { caja, cambiar } = montar(20)
  cambiar(true)
  pasar(1)
  caja.dispatchEvent(new Event('touchstart'))
  caja.scrollTop = 100
  pasar(2)
  expect(caja.scrollTop).toBe(100)
  caja.dispatchEvent(new Event('touchend'))
  pasar(0.4)
  expect(caja.scrollTop).toBe(100)
  pasar(1.1)
  expect(caja.scrollTop).toBeGreaterThan(115)
})

test('tocar los controles no lo frena', () => {
  const { caja, pie, cambiar } = montar(20)
  cambiar(true)
  pie.dispatchEvent(new Event('touchstart', { bubbles: true }))
  pasar(1)
  expect(caja.scrollTop).toBeGreaterThanOrEqual(18)
})

test('al llegar al final se apaga solo', () => {
  const { caja, activo, cambiar } = montar(40)
  cambiar(true)
  pasar(6)
  expect(caja.scrollTop).toBeGreaterThanOrEqual(199)
  expect(activo()).toBe(false)
})
