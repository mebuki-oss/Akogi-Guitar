import { MotionGlobalConfig } from 'motion/react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App'
import { simularCompra } from './lib/compras'

vi.hoisted(() => {
  localStorage.setItem('akogi_onboarding_done', 'true') // la bienvenida se decide al cargar su módulo
  Reflect.deleteProperty(Element.prototype, 'animate') // al cancelarlas, happy-dom lanza un error que nadie recoge
})
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
MotionGlobalConfig.skipAnimations = true
window.scrollTo = () => {}

let raiz: Root
let caja: HTMLElement
beforeEach(() => {
  caja = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caja)
  act(() => raiz.render(<App />))
})
afterEach(() => {
  act(() => { simularCompra(false); raiz.unmount() })
  caja.remove()
})

const pestanas = () => [...caja.querySelectorAll<HTMLElement>('[role=tab]')]
const ids = () => pestanas().map((p) => p.id.replace('pestana-', ''))
const elegida = () => caja.querySelector('[role=tab][aria-selected=true]')?.id.replace('pestana-', '')
const botonPro = () => caja.querySelector('header button[aria-label="Akogi PRO"]')
const comprar = (si: boolean) => act(() => simularCompra(si))
const tocar = (id: string) => act(() => caja.querySelector<HTMLElement>(`#pestana-${id}`)!.click())

const BASICAS = ['metronomo', 'afinador', 'acordes', 'rutina']

test('sin comprar, las cuatro pestañas y el botón PRO', () => {
  expect(ids()).toEqual(BASICAS)
  expect(botonPro()).not.toBeNull()
})

test('con PRO, sus funciones son pestañas y el botón desaparece', () => {
  comprar(true)
  expect(ids()).toEqual([...BASICAS, 'entrenador', 'canciones'])
  expect(botonPro()).toBeNull()
})

test('el plan y las canciones se ven en su pestaña, sin abrir otra pantalla', () => {
  comprar(true)
  tocar('entrenador')
  expect(caja.querySelector('#panel-entrenador')!.textContent).toMatch(/0 .*3/)
  tocar('canciones')
  expect(caja.querySelector('#panel-canciones input[type=file]')).not.toBeNull()
  expect(caja.querySelector('dialog[open]')).toBeNull()
})

test('el perfil queda fuera de la barra y se mantiene abierto al comprar', () => {
  expect(caja.querySelector('[role=tablist] #pestana-perfil')).toBeNull()
  tocar('perfil')
  comprar(true)
  expect(caja.querySelector('#panel-perfil')).not.toBeNull()
  expect(elegida()).toBeUndefined()
})

test('si se pierde la compra con su pestaña abierta, se vuelve a la primera', () => {
  comprar(true)
  tocar('canciones')
  comprar(false)
  expect(ids()).toEqual(BASICAS)
  expect(elegida()).toBe('metronomo')
})
