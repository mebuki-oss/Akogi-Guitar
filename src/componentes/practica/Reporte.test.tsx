import { MotionGlobalConfig } from 'motion/react'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cambiarIdioma, IDIOMAS } from '../../i18n'
import { es } from '../../i18n/es'
import { informeTecnico, vaciarDiagnostico } from '../../lib/diagnostics'
import { LimiteError } from '../LimiteError'
import { Reportar } from './Reporte'

vi.hoisted(() => Reflect.deleteProperty(Element.prototype, 'animate')) // al cancelarlas, happy-dom lanza un error que nadie recoge
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
MotionGlobalConfig.skipAnimations = true

let raiz: Root
let caja: HTMLElement
const copiado = vi.fn(async (_: string) => {})
const red = vi.fn()
beforeEach(() => {
  vaciarDiagnostico()
  copiado.mockClear()
  red.mockClear()
  vi.stubGlobal('fetch', red)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: copiado } })
  Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: red })
  caja = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caja)
  act(() => cambiarIdioma('es'))
})
afterEach(() => {
  act(() => raiz.unmount())
  caja.remove()
})

const pintar = (que: ReactNode) => act(() => raiz.render(que))
const boton = (texto: string) => [...caja.querySelectorAll('button')].find((b) => b.textContent === texto)!
const pulsar = async (texto: string) => act(async () => boton(texto).click())
const interruptor = () => caja.querySelector<HTMLInputElement>('input[role=switch]')!
const previa = () => caja.querySelector('details pre')?.textContent
const escribir = (texto: string) => act(() => {
  const area = caja.querySelector('textarea')!
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, texto)
  area.dispatchEvent(new Event('input', { bubbles: true }))
})

test('los datos técnicos empiezan apagados y sin nada que mandar no se puede mandar', async () => {
  pintar(<Reportar />)
  await pulsar(es.reporte.titulo)
  expect(interruptor().checked).toBe(false)
  expect(previa()).toBeUndefined()
  expect(boton(es.reporte.correo).disabled).toBe(true)
  expect(boton(es.reporte.copiar).disabled).toBe(true)
})

test('sin activarlos, solo va lo que se escribió', async () => {
  pintar(<Reportar />)
  await pulsar(es.reporte.titulo)
  escribir('No suena')
  expect(previa()).toBe('No suena')
  await pulsar(es.reporte.copiar)
  expect(copiado).toHaveBeenCalledExactlyOnceWith('No suena')
})

test('activados, se copia justo lo que enseña la vista previa', async () => {
  pintar(<Reportar />)
  await pulsar(es.reporte.titulo)
  act(() => interruptor().click())
  expect(previa()).toBe(informeTecnico())
  await pulsar(es.reporte.copiar)
  expect(copiado).toHaveBeenCalledExactlyOnceWith(previa())
})

test('«No enviar» cierra, no manda nada y al volver todo está como al principio', async () => {
  pintar(<Reportar />)
  await pulsar(es.reporte.titulo)
  escribir('Texto')
  act(() => interruptor().click())
  await pulsar(es.reporte.noEnviar)
  expect(caja.querySelector('dialog')).toBeNull()
  await pulsar(es.reporte.titulo)
  expect(interruptor().checked).toBe(false)
  expect(previa()).toBeUndefined()
  expect(copiado).not.toHaveBeenCalled()
  expect(red).not.toHaveBeenCalled()
})

test('si la interfaz se rompe, se ofrece reportarlo y el error está en los datos técnicos', async () => {
  const consola = vi.spyOn(console, 'error').mockImplementation(() => {})
  const Rota = () => { throw new TypeError("Cannot read properties of undefined (reading 'x')") }
  pintar(<LimiteError><Rota /></LimiteError>)
  consola.mockRestore()
  expect(caja.querySelector('h1')!.textContent).toBe(es.reporte.fallo.titulo)
  await pulsar(es.reporte.titulo)
  act(() => interruptor().click())
  expect(JSON.parse(previa()!).errors).toMatchObject([{ type: 'error', name: 'TypeError', message: 'Cannot read properties of undefined' }])
  expect(red).not.toHaveBeenCalled()
})

test.each(IDIOMAS)('se ve en $nombre', async ({ id }) => {
  act(() => cambiarIdioma(id))
  pintar(<Reportar />)
  await act(async () => caja.querySelector('button')!.click())
  expect(caja.querySelector('dialog')!.textContent).toContain('hola@pruebas.invalid')
  expect(interruptor().checked).toBe(false)
})
