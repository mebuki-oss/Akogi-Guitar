import { MotionGlobalConfig } from 'motion/react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Veredicto } from '../../audio/escucha'
import { cambiarAjuste } from '../../lib/ajustesLocales'
import { Practica } from './Practica'

const ejercicio = vi.hoisted(() => ({ empezar: vi.fn(async (_tempo?: number) => {}), parar: vi.fn(), acabar: () => {} }))
const escucha = vi.hoisted(() => ({ compases: [] as Veredicto[] }))
vi.mock('../../hooks/useEjercicio', () => ({
  useEjercicio: ({ alAcabar }: { alAcabar: () => void }) => {
    ejercicio.acabar = alAcabar
    return { estado: { fase: 'quieto' }, empezar: ejercicio.empezar, parar: ejercicio.parar }
  },
}))
const encender = vi.hoisted(() => vi.fn(async () => 'lista'))
const apagar = vi.hoisted(() => () => {})
vi.mock('../../hooks/useEscucha', () => ({
  useEscucha: () => ({ estado: 'apagado', error: null, compases: escucha.compases, nivel: 0, suena: false, encender, apagar }),
}))

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
MotionGlobalConfig.skipAnimations = true

const alValorar = vi.fn((..._: unknown[]) => true)
const alBloqueo = vi.fn()
let raiz: Root
let caja: HTMLElement
beforeEach(() => {
  vi.clearAllMocks()
  escucha.compases = []
  cambiarAjuste({ escuchar: true, speedTrainerStep: 5 })
  caja = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caja)
})
afterEach(() => {
  act(() => raiz.unmount())
  caja.remove()
})

const montar = (par = 'C-G', completo = true) =>
  act(() => raiz.render(<Practica par={par} completo={completo} alBloqueo={alBloqueo} frenar={{ current: null }} alValorar={alValorar} />))
/** Termina el minuto; a 60 BPM son 16 compases y se oyeron bien los primeros `bien`. */
const acabar = async (bien: number) => {
  escucha.compases = Array.from({ length: 16 }, (_, i) => (i < bien ? 'bien' : 'otro'))
  await act(async () => ejercicio.acabar())
}
const respuestas = () => [...caja.querySelectorAll('button.min-h-16')] as HTMLButtonElement[]

test('un minuto limpio sube el tempo y empieza el siguiente sin tocar nada', async () => {
  montar()
  await acabar(16)
  expect(alValorar).toHaveBeenCalledExactlyOnceWith(60, 'bien', expect.objectContaining({ bien: 16 }), 5)
  expect(ejercicio.empezar).toHaveBeenCalledExactlyOnceWith(65)
  await act(async () => ejercicio.acabar())
  expect(alValorar).toHaveBeenLastCalledWith(65, 'bien', expect.anything(), 5)
  expect(ejercicio.empezar).toHaveBeenLastCalledWith(70)
})

test('si no salió limpio pregunta, y no sube', async () => {
  montar()
  await acabar(9)
  expect(alValorar).not.toHaveBeenCalled()
  expect(respuestas()).toHaveLength(3)
  vi.spyOn(performance, 'now').mockReturnValue(Number.MAX_SAFE_INTEGER)
  alValorar.mockReturnValueOnce(false)
  act(() => respuestas()[1].click())
  vi.restoreAllMocks()
  expect(alValorar).toHaveBeenCalledExactlyOnceWith(60, 'regular', expect.anything(), undefined)
  expect(ejercicio.empezar).not.toHaveBeenCalled()
})

test('sin micrófono, decir que salió también sube y sigue', async () => {
  cambiarAjuste({ escuchar: false, speedTrainerStep: 2 })
  montar()
  await acabar(16)
  expect(alValorar).not.toHaveBeenCalled()
  vi.spyOn(performance, 'now').mockReturnValue(Number.MAX_SAFE_INTEGER)
  await act(async () => respuestas()[0].click())
  vi.restoreAllMocks()
  expect(alValorar).toHaveBeenCalledExactlyOnceWith(60, 'bien', null, 2)
  expect(ejercicio.empezar).toHaveBeenCalledExactlyOnceWith(62)
})

test('sin Akogi PRO no sube solo, aunque el ajuste se quedara encendido', async () => {
  montar('C-G', false)
  await acabar(16)
  expect(alValorar).not.toHaveBeenCalled()
  expect(respuestas()).toHaveLength(3)
})

test('sin Akogi PRO, la subida automática lleva a la compra', () => {
  montar('C-G', false)
  act(() => (caja.querySelector('button[aria-haspopup=dialog]') as HTMLButtonElement).click())
  expect(alBloqueo).toHaveBeenCalledOnce()
})

test('una progresión enseña sus cuatro acordes; un par, solo sus dos diagramas', () => {
  montar('G-D-Em-C')
  expect([...caja.querySelectorAll('ol button')].map((b) => b.textContent)).toEqual(['G', 'D', 'Em', 'C'])
  expect(caja.querySelectorAll('svg[viewBox="0 0 330 392"]')).toHaveLength(2)
  act(() => raiz.unmount())
  raiz = createRoot(caja)
  montar('C-G')
  expect(caja.querySelector('ol')).toBeNull()
  expect(caja.querySelectorAll('svg[viewBox="0 0 330 392"]')).toHaveLength(2)
})
