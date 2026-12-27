import { MotionGlobalConfig } from 'motion/react'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cuerdaMasCercana } from '../datos/afinacion'
import { RAICES } from '../datos/acordes'
import { cambiarIdioma } from '../i18n'
import { cambiarAjuste } from '../lib/ajustesLocales'
import { Acordes } from './Acordes'
import { Afinador } from './Afinador'

/** Lo que oiría el micrófono; lo demás del afinador es lo de verdad. */
const micro = vi.hoisted(() => ({ frecuencia: null as number | null }))
vi.mock('../hooks/useAfinador', () => ({
  useAfinador: () => ({ estado: 'escuchando', lectura: micro.frecuencia && { frecuencia: micro.frecuencia, ...cuerdaMasCercana(micro.frecuencia) }, nivel: 2, error: null, encender: () => {}, apagar: () => {} }),
}))
vi.mock('../audio/carga', () => ({ cargarSonido: async () => ({ tocarCuerda: () => {}, rasguear: () => {} }), sonido: () => undefined }))
vi.hoisted(() => Reflect.deleteProperty(Element.prototype, 'animate')) // como en App.test.tsx
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
MotionGlobalConfig.skipAnimations = true

let raiz: Root
let caja: HTMLElement
beforeEach(() => {
  micro.frecuencia = null
  cambiarIdioma('es')
  cambiarAjuste({ notacion: 'cifrado', a4: 440, selectedTuning: 'standard' })
  caja = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caja)
})
afterEach(() => {
  act(() => raiz.unmount())
  caja.remove()
  vi.useRealTimers()
})
const poner = (que: ReactNode) => act(() => raiz.render(que))
const boton = (texto: RegExp) => [...caja.querySelectorAll<HTMLElement>('button, [role=button]')].find((b) => texto.test(b.getAttribute('aria-label') ?? b.textContent!))!

const oir = (frecuencia: number | null) => {
  micro.frecuencia = frecuencia
  poner(<Afinador tapada={false} alPro={() => {}} />)
}
const medidor = () => {
  const nota = caja.querySelector('.text-4xl')
  return { nota: nota?.textContent, cents: nota?.previousElementSibling!.textContent, pista: caja.querySelector('p.mt-1')!.textContent }
}

test('en automático sigue a la cuerda que suena y dice hacia dónde girar', () => {
  oir(null)
  expect(medidor().nota).toBeUndefined()
  oir(110)
  expect(medidor()).toEqual({ nota: 'A2', cents: '0 cents', pista: '¡Afinada!' })
  oir(110 * 2 ** (-20 / 1200))
  expect(medidor()).toMatchObject({ nota: 'A2', cents: '−20 cents', pista: expect.stringMatching(/aprieta/i) })
  oir(82.4069 * 2 ** (15 / 1200))
  expect(medidor()).toMatchObject({ nota: 'E2', cents: '+15 cents', pista: expect.stringMatching(/afloja/i) })
})

test('con una cuerda fijada mide contra ella aunque suene otra', () => {
  oir(110)
  act(() => boton(/^Manual$|Fijar|Cuerda fija/i).click())
  expect(medidor()).toMatchObject({ nota: 'A2', cents: '0 cents' }) // fija la que sonaba
  oir(146.8324) // suena el re: cinco semitonos por encima del la
  expect(medidor()).toMatchObject({ nota: 'A2', cents: '+500 cents', pista: expect.stringMatching(/afloja/i) })
  act(() => boton(/cuerda siguiente|siguiente cuerda/i).click())
  expect(medidor()).toEqual({ nota: 'D3', cents: '0 cents', pista: '¡Afinada!' })
})

test('el punto del medidor se mueve sin recolocar la página, y se queda en los extremos', async () => {
  const punto = () => caja.querySelector<HTMLElement>('[data-punto]')!
  for (const [cents, x] of [[0, 'none'], [-20, 'translateX(-20%)'], [35, 'translateX(35%)']] as const) {
    oir(110 * 2 ** (cents / 1200))
    await vi.waitFor(() => expect(punto().style.transform.replace(/(-?\d+\.\d+)%/, (_, n) => `${Math.round(n)}%`)).toBe(x)) // motion pinta en el fotograma siguiente
    expect(punto().style.left).toBe('')
  }
  act(() => boton(/^Manual/).click())
  oir(146.8324) // 500 cents por encima
  await vi.waitFor(() => expect(punto().style.transform).toBe('translateX(50%)'))
})

test('la notación cambia en el afinador y en los acordes: C D E o Do Re Mi', () => {
  oir(110)
  expect(medidor().nota).toBe('A2')
  act(() => cambiarAjuste({ notacion: 'solfeo' }))
  expect(medidor().nota).toBe('La2')
  poner(<Acordes />)
  const raices = () => [...caja.querySelectorAll('[role=radiogroup] button, [role=group] button')].map((b) => b.querySelector('.font-partitura')?.textContent).filter(Boolean)
  expect(raices()).toEqual(['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'])
  act(() => cambiarAjuste({ notacion: 'cifrado' }))
  expect(raices()).toEqual(RAICES)
})
