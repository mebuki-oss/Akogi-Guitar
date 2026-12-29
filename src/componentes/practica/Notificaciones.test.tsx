import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { cambiarIdioma } from '../../i18n'
import { ajustesLocales, cambiarAjuste } from '../../lib/ajustesLocales'
import { Notificaciones } from './Notificaciones'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let raiz: Root
let caja: HTMLElement
const INICIAL = ajustesLocales()
beforeEach(() => {
  cambiarIdioma('es')
  cambiarAjuste({ ...INICIAL, avisos: true })
  caja = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caja)
  act(() => raiz.render(<Notificaciones />))
})
afterEach(() => {
  act(() => raiz.unmount())
  caja.remove()
})

const interruptor = (texto: string) => [...caja.querySelectorAll('label')].find((l) => l.textContent!.startsWith(texto))!.querySelector<HTMLInputElement>('input[role=switch]')!
const boton = (texto: string) => [...caja.querySelectorAll('button')].find((b) => b.textContent === texto)!
const horas = () => [...caja.querySelectorAll<HTMLInputElement>('input[type=time]')]
const escribir = (campo: HTMLInputElement, valor: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(campo, valor)
  campo.dispatchEvent(new Event('input', { bubbles: true }))
})

test('en modo inteligente la hora la pone Akogi, y los días se siguen eligiendo', () => {
  expect(boton('Hora fija').getAttribute('aria-pressed')).toBe('true')
  expect(horas().map((h) => h.value)).toEqual(['19:00', '21:00'])
  act(() => boton('Inteligente').click())
  expect(ajustesLocales().modoRecordatorio).toBe('inteligente')
  expect(horas().map((h) => h.value)).toEqual(['21:00'])
  expect(caja.textContent).toContain('entre las 8:00 y las 22:00')
  expect(caja.querySelectorAll('[role=group][aria-label="Días"] button')).toHaveLength(7)
})

test('la hora de la racha no pasa de las 21:45, y la del recordatorio puede ser cualquiera', () => {
  const [recordatorio, racha] = horas()
  escribir(racha, '23:10')
  expect(ajustesLocales().horaRacha).toBe('21:45')
  escribir(recordatorio, '23:10')
  expect(ajustesLocales().horaRecordatorio).toBe('23:10')
})

test('cada tipo se enciende y se apaga por separado', () => {
  for (const [texto, clave, inicial] of [
    ['Recordatorio diario', 'recordatorio', true], ['Racha en peligro', 'avisoRacha', true],
    ['Mensajes de vuelta', 'avisoVuelta', true], ['Resumen semanal', 'avisoResumen', false],
  ] as const) {
    expect(ajustesLocales()[clave], texto).toBe(inicial)
    act(() => interruptor(texto).click())
    expect(ajustesLocales()[clave], texto).toBe(!inicial)
  }
})
