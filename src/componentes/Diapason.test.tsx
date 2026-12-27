import { MotionGlobalConfig } from 'motion/react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, onTestFinished, test } from 'vitest'
import { posicionesDe, RAICES } from '../datos/acordes'
import { cambiarAjuste } from '../lib/ajustesLocales'
import { Diapason } from './Diapason'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
MotionGlobalConfig.skipAnimations = true
afterEach(() => cambiarAjuste({ leftHanded: false }))

const dibujar = (raiz: string, leftHanded: boolean) => {
  cambiarAjuste({ leftHanded })
  const caja = document.createElement('div')
  const arbol = createRoot(caja)
  onTestFinished(() => act(() => arbol.unmount()))
  act(() => arbol.render(<Diapason posicion={posicionesDe(RAICES.indexOf(raiz), 'major')[0]} pulsaciones={[0, 0, 0, 0, 0, 0]} descripcion="" />))
  return caja
}
/** Las marcas de cuerda al aire o apagada, de izquierda a derecha. */
const marcas = (caja: Element) =>
  [...caja.querySelectorAll('text')].filter((t) => /^[XO]$/.test(t.textContent!)).map((t) => [Number(t.getAttribute('x')), t.textContent]).sort((a, b) => Number(a[0]) - Number(b[0]))

test('el modo zurdo cambia de lado las cuerdas', () => {
  // Do mayor: X32010.
  expect(marcas(dibujar('C', false)).map(([, m]) => m)).toEqual(['X', 'O', 'O'])
  expect(marcas(dibujar('C', true)).map(([, m]) => m)).toEqual(['O', 'O', 'X'])
  const derecho = marcas(dibujar('C', false)).map(([x]) => 330 - Number(x)).reverse()
  expect(marcas(dibujar('C', true)).map(([x]) => x)).toEqual(derecho)
})

test('se reflejan las posiciones y no el dibujo: los números se leen igual', () => {
  const numeros = (zurdo: boolean) => [...dibujar('C', zurdo).querySelectorAll('g > text')].map((t) => t.textContent).filter((n) => /^\d$/.test(n!))
  expect(numeros(true)).toEqual(numeros(false))
  expect(dibujar('C', true).innerHTML).not.toMatch(/scale[XY]?\(-1/)
})
