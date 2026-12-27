import { MotionGlobalConfig } from 'motion/react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cifrasDe, PAR_GRATIS } from '../datos/cambios'
import { cambiarIdioma } from '../i18n'
import { en } from '../i18n/en'
import { es } from '../i18n/es'
import { ja } from '../i18n/ja'
import { pt } from '../i18n/pt'
import { ajustesLocales, cambiarAjuste } from '../lib/ajustesLocales'
import { CANCIONES_GRATIS } from '../lib/cancionero'
import { simularCompra } from '../lib/compras'
import { abrirOnboarding, onboardingAbierto } from '../lib/onboarding'
import { Onboarding } from './Onboarding'

vi.hoisted(() => Reflect.deleteProperty(Element.prototype, 'animate')) // al cancelarlas, happy-dom lanza un error que nadie recoge
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
MotionGlobalConfig.skipAnimations = true

let raiz: Root
let caja: HTMLElement
beforeEach(() => {
  caja = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caja)
  act(() => { cambiarIdioma('es'); abrirOnboarding(); raiz.render(<Onboarding />) })
})
afterEach(() => {
  act(() => { simularCompra(false); cambiarAjuste({ leftHanded: false }); raiz.unmount() })
  caja.remove()
})

const pasos = () => [...caja.querySelectorAll<HTMLElement>('section')]
const visible = () => pasos().findIndex((p) => !p.inert)
const boton = (texto: string) => [...caja.querySelectorAll('button')].find((b) => b.textContent === texto)
const avanzar = (veces = 1) => { for (let i = 0; i < veces; i++) act(() => boton(es.bienvenida.siguiente)!.click()) }
const PRO = 4

test('seis pasos, cada uno con un título, y solo uno a la vez', () => {
  expect(pasos()).toHaveLength(6)
  for (const paso of pasos()) expect(paso.querySelectorAll('h2')).toHaveLength(1)
  avanzar(2)
  expect(visible()).toBe(2)
  expect(document.activeElement).toBe(pasos()[2].querySelector('h2'))
})

test('después del saludo, todos los pasos se leen igual: tres puntos', () => {
  for (const paso of pasos().slice(1)) expect(paso.querySelectorAll('li')).toHaveLength(3)
})

test('el modo zurdo se elige en el paso de los acordes', () => {
  const interruptor = pasos()[2].querySelector<HTMLInputElement>('input[role=switch]')!
  act(() => interruptor.click())
  expect(ajustesLocales().leftHanded).toBe(true)
  expect(interruptor.checked).toBe(true)
})

test('PRO: a quien no lo tiene le dice qué puede probar gratis; a quien lo tiene, dónde está', () => {
  const texto = () => pasos()[PRO].textContent!
  expect(texto()).toContain(es.pro.lema)
  expect(texto()).toContain(es.bienvenida.pro.gratis(cifrasDe(PAR_GRATIS).join(' – '), CANCIONES_GRATIS))
  act(() => simularCompra(true))
  expect(texto()).toContain(es.pro.donde)
  expect(texto()).not.toContain(es.pro.lema)
  expect(texto()).not.toContain('gratis')
})

test('la bienvenida no promete que no habrá anuncios', () => {
  for (const { bienvenida } of [es, en, pt, ja]) expect(JSON.stringify(bienvenida)).not.toMatch(/anuncio|anúncio|\bads?\b|広告/i)
})

test('al final se puede seguir sin cuenta, y ya no vuelve a salir', () => {
  avanzar(5)
  expect(boton(es.nube.entrar)).toBeDefined()
  act(() => boton(es.bienvenida.sinCuenta)!.click())
  expect(onboardingAbierto()).toBe(false)
  expect(localStorage.getItem('akogi_onboarding_done')).toBe('true')
  expect(caja.querySelector('dialog')).toBeNull()
})
