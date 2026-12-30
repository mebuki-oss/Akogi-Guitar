import { MotionGlobalConfig } from 'motion/react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App'
import { simularCompra } from './lib/compras'

/** Aquí no hay Web Audio: sin esto, Tone.js se cargaría solo a los 400 ms y no tendría con qué sonar. */
vi.mock('./audio/carga', () => ({ adelantarSonido: () => () => {}, sonido: () => undefined, cargarSonido: async () => { throw new Error('sin sonido') } }))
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

/* ---------- Diálogos ---------- */

const dialogos = () => [...caja.querySelectorAll<HTMLDialogElement>('dialog[open]')]
const pulsar = (e: HTMLElement) => act(async () => e.click())
/** Lo que hacen Escape y el botón Atrás de Android. */
const atras = () => act(async () => { dialogos().at(-1)!.dispatchEvent(new Event('cancel', { cancelable: true, bubbles: true })) })
const conTexto = (texto: RegExp) => [...caja.querySelectorAll<HTMLElement>('button')].filter((b) => texto.test(b.getAttribute('aria-label') ?? b.textContent!)).at(-1)!
/** Con algo encima, la página ni se desplaza ni se anima. */
const fondoFijo = () => {
  const { style, dataset } = document.documentElement
  expect(dataset.tapado !== undefined).toBe(style.overflow === 'hidden')
  return style.overflow === 'hidden'
}

test('Ajustes se abre desde el perfil y se cierra con el botón o con Atrás, sin salir del perfil', async () => {
  tocar('perfil')
  for (const cerrar of [atras, () => pulsar(conTexto(/^Close$/))]) {
    await pulsar(conTexto(/^Settings$/))
    expect(dialogos()).toHaveLength(1)
    expect(fondoFijo()).toBe(true)
    await cerrar()
    expect(dialogos()).toHaveLength(0)
    expect(fondoFijo()).toBe(false)
    expect(caja.querySelector('#panel-perfil')).not.toBeNull()
  }
})

test('desde PRO se abre lo gratuito encima, y Atrás va cerrando de uno en uno', async () => {
  await pulsar(botonPro() as HTMLElement)
  expect(dialogos()).toHaveLength(1)
  for (const abrir of [/C – G/, /3/]) {
    await pulsar(conTexto(abrir))
    expect(dialogos()).toHaveLength(2)
    await atras()
    expect(dialogos()).toHaveLength(1)
    expect(fondoFijo()).toBe(true)
  }
  await atras()
  expect(dialogos()).toHaveLength(0)
  expect(fondoFijo()).toBe(false)
})

test('la bienvenida se repite desde Ajustes y al terminarla se vuelve donde se estaba', async () => {
  tocar('perfil')
  await pulsar(conTexto(/^Settings$/))
  await pulsar(conTexto(/welcome/i))
  expect(dialogos()).toHaveLength(2)
  for (let paso = 0; paso < 5; paso++) await pulsar(conTexto(/^Next$/))
  await pulsar(conTexto(/without an account|start playing/i))
  expect(dialogos()).toHaveLength(1)
  await atras()
  expect(fondoFijo()).toBe(false)
})

/* ---------- Fugas ---------- */

test('cambiar de pestaña muchas veces no deja avisos ni relojes encendidos', async () => {
  const vivos = new Set<string>()
  const nombres = new Map<unknown, number>()
  const nombre = (f: unknown) => nombres.get(f) ?? (nombres.set(f, nombres.size), nombres.get(f)!)
  for (const [sitio, donde] of [['window', window], ['document', document]] as const) {
    const poner = donde.addEventListener.bind(donde)
    const quitar = donde.removeEventListener.bind(donde)
    const clave = (tipo: string, f: unknown, o: unknown) => `${sitio} ${tipo} ${nombre(f)} ${typeof o === 'object' && o ? !!(o as AddEventListenerOptions).capture : !!o}`
    vi.spyOn(donde, 'addEventListener').mockImplementation((tipo: string, f: EventListenerOrEventListenerObject, o?: boolean | AddEventListenerOptions) => { vivos.add(clave(tipo, f, o)); poner(tipo, f, o) })
    vi.spyOn(donde, 'removeEventListener').mockImplementation((tipo: string, f: EventListenerOrEventListenerObject, o?: boolean | EventListenerOptions) => { vivos.delete(clave(tipo, f, o)); quitar(tipo, f, o) })
  }
  const relojes = new Set<unknown>()
  const crear = globalThis.setInterval
  const borrar = globalThis.clearInterval
  vi.stubGlobal('setInterval', (...a: Parameters<typeof setInterval>) => { const id = crear(...a); relojes.add(id); return id })
  vi.stubGlobal('clearInterval', (id: never) => { relojes.delete(id); borrar(id) })

  comprar(true)
  const vuelta = async () => {
    for (const id of [...ids(), 'perfil']) await act(async () => caja.querySelector<HTMLElement>(`#pestana-${id}`)!.click())
    await pulsar(conTexto(/^Settings$/))
    await atras()
    tocar('metronomo')
  }
  await vuelta()
  const [avisos, encendidos] = [vivos.size, relojes.size]
  expect(avisos).toBeGreaterThan(0) // que de verdad los cuenta
  for (let i = 0; i < 10; i++) await vuelta()
  expect(vivos.size).toBe(avisos)
  expect(relojes.size).toBe(encendidos)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
