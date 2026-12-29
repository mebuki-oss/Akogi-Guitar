import { MotionGlobalConfig } from 'motion/react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../App'

/** Android guarda el toque hasta que alguien lo escucha: así llega también cuando el aviso abre Akogi desde cero. */
type Toque = { notification?: { extra?: unknown } }
const android = vi.hoisted(() => ({ oyentes: new Set<(t: unknown) => void>(), guardado: null as unknown }))
vi.mock('@capacitor/core', async (original) => {
  const real = await original<typeof import('@capacitor/core')>()
  return { ...real, Capacitor: { ...real.Capacitor, getPlatform: () => 'android', isNativePlatform: () => false } }
})
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    addListener: async (nombre: string, f: (t: unknown) => void) => {
      expect(nombre).toBe('localNotificationActionPerformed')
      android.oyentes.add(f)
      if (android.guardado) f(android.guardado)
      android.guardado = null
      return { remove: async () => void android.oyentes.delete(f) }
    },
  },
}))
vi.mock('../audio/carga', () => ({ adelantarSonido: () => () => {}, sonido: () => undefined, cargarSonido: async () => { throw new Error('sin sonido') } }))
vi.hoisted(() => {
  localStorage.setItem('akogi_onboarding_done', 'true')
  Reflect.deleteProperty(Element.prototype, 'animate')
})
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
MotionGlobalConfig.skipAnimations = true
window.scrollTo = () => {}

let raiz: Root
let caja: HTMLElement
const reposo = () => act(async () => {
  await vi.dynamicImportSettled()
  await new Promise((listo) => setTimeout(listo, 5))
})
const abrir = async () => {
  raiz = createRoot(caja)
  act(() => raiz.render(<App />))
  await reposo()
}
const tocarAviso = async (toque: Toque) => {
  await act(async () => android.oyentes.forEach((f) => f(toque)))
}
const abierta = () => caja.querySelector('main section')!.id
const a = (targetTab: unknown): Toque => ({ notification: { extra: { targetTab } } })

beforeEach(() => {
  caja = document.body.appendChild(document.createElement('div'))
})
afterEach(async () => {
  act(() => raiz.unmount())
  await reposo()
  expect(android.oyentes.size).toBe(0)
  caja.remove()
})

test('tocar un aviso con Akogi abierto lleva a su pestaña', async () => {
  await abrir()
  expect(abierta()).toBe('panel-metronomo')
  await tocarAviso(a('rutina'))
  expect(abierta()).toBe('panel-rutina')
  await tocarAviso(a('perfil'))
  expect(abierta()).toBe('panel-perfil')
})

test('tocar un aviso con Akogi cerrado lo abre en su pestaña', async () => {
  android.guardado = a('rutina')
  await abrir()
  expect(abierta()).toBe('panel-rutina')
})

test('un aviso sin destino, o con uno que no existe, abre Akogi donde estaba', async () => {
  await abrir()
  for (const toque of [{}, { notification: {} }, { notification: { extra: null } }, a('ajustes'), a(3)]) await tocarAviso(toque)
  expect(abierta()).toBe('panel-metronomo')
})

test('si estaba abierta la pantalla de PRO, se cierra para enseñar el destino', async () => {
  await abrir()
  await act(async () => caja.querySelector<HTMLElement>('header button[aria-label="Akogi PRO"]')!.click())
  expect(caja.querySelector('dialog[open]')).not.toBeNull()
  await tocarAviso(a('rutina'))
  await reposo()
  expect(abierta()).toBe('panel-rutina')
  expect(caja.querySelector('dialog[open]')).toBeNull()
})
