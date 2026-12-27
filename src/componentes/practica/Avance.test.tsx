import { MotionGlobalConfig } from 'motion/react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, onTestFinished, test, vi } from 'vitest'
import { Avance } from './Avance'

vi.hoisted(() => Reflect.deleteProperty(Element.prototype, 'animate')) // como en App.test.tsx
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
MotionGlobalConfig.skipAnimations = true

test('la barra se llena según la meta, sin pasarse y sin recolocar la página', async () => {
  const caja = document.body.appendChild(document.createElement('div'))
  const raiz = createRoot(caja)
  onTestFinished(() => { act(() => raiz.unmount()); caja.remove() })
  for (const [minutos, x] of [[0, '-100%'], [5, '-75%'], [10, '-50%'], [90, null], [5, '-75%'], [20, null]] as const) {
    act(() => raiz.render(<Avance minutos={minutos} meta={20} />))
    const barra = caja.querySelector('[role=progressbar]')!
    const relleno = barra.firstElementChild as HTMLElement
    expect(relleno.style.width).toBe('')
    await vi.waitFor(() => expect(relleno.style.transform).toBe(x ? `translateX(${x})` : 'none')) // motion pinta en el fotograma siguiente
    expect(barra.getAttribute('aria-valuenow')).toBe(String(Math.min(20, minutos)))
  }
})
