import { MotionGlobalConfig } from 'motion/react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, onTestFinished, test } from 'vitest'
import { posicionesDe, RAICES, TIPOS, type Posicion } from '../datos/acordes'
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

/** Cada dedo dibujado: su número y dónde está. Los que no pisan nada son transparentes. */
function pintado(posicion: Posicion, leftHanded: boolean) {
  cambiarAjuste({ leftHanded })
  const caja = document.createElement('div')
  const arbol = createRoot(caja)
  act(() => arbol.render(<Diapason posicion={posicion} pulsaciones={[0, 0, 0, 0, 0, 0]} descripcion="" />))
  const lugar = (g: HTMLElement) => /translateX\(([-\d.]+)px\) translateY\(([-\d.]+)px\)/.exec(g.style.transform)!.slice(1).map(Number)
  const dedos = [...caja.querySelectorAll<HTMLElement>('g')].filter((g) => g.querySelector(':scope > circle') && g.style.opacity !== '0')
    .map((g) => ({ numero: g.textContent!, x: lugar(g)[0], y: lugar(g)[1] }))
  const letras = [...caja.querySelectorAll('text')].filter((t) => /^[XO]$/.test(t.textContent!)).map((t) => ({ letra: t.textContent, x: Number(t.getAttribute('x')) }))
  act(() => arbol.unmount())
  return { dedos, letras }
}

test.each(RAICES.flatMap((r, raiz) => TIPOS.map((t) => ({ nombre: r + t.sufijo, raiz, tipo: t.valor }))))('$nombre: para zurdos cada dedo pasa a la cuerda contraria, en su traste y con su número', ({ raiz, tipo }) => {
  for (const posicion of posicionesDe(raiz, tipo)) {
    const diestro = pintado(posicion, false)
    const zurdo = pintado(posicion, true)
    expect(diestro.dedos).toHaveLength(posicion.trastes.filter((t) => t > 0).length)
    // En orden de cuerda, de la 6ª a la 1ª: diestro va de izquierda a derecha.
    expect(diestro.dedos.map((d) => d.numero)).toEqual(posicion.dedos.filter(Boolean).map(String))
    expect(diestro.dedos.map((d) => d.x)).toEqual(posicion.trastes.flatMap((t, i) => (t > 0 ? 60 + 44 * i : [])))
    expect(zurdo.dedos).toEqual(diestro.dedos.map((d) => ({ ...d, x: 330 - d.x })))
    expect(zurdo.letras).toEqual(diestro.letras.map((l) => ({ ...l, x: 330 - l.x })))
  }
})
