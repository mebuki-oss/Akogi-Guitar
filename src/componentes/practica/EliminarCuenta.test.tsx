import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { es } from '../../i18n/es'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const SESION = 'sb-pruebas-auth-token'
let responder: (peticion: string) => Response | Promise<Response>
const peticiones: string[] = []
/** Solo se inventa la red: Supabase y Akogi son los de verdad. */
const red = vi.fn(async (entrada: unknown, { method = 'GET', body }: RequestInit = {}) => {
  const peticion = `${method} ${new URL(String(entrada)).pathname}`
  peticiones.push(peticion)
  if (peticion === 'GET /rest/v1/profiles') return Response.json([])
  expect(peticion.includes('delete_my_account') ? String(body ?? '{}') : '{}').toBe('{}') // no manda ningún dato
  return peticion.endsWith('/delete_my_account') ? responder(peticion) : new Response(null, { status: 204 })
})

let raiz: Root
let caja: HTMLElement
const recargar = vi.fn()
beforeEach(async () => {
  peticiones.length = 0
  localStorage.clear()
  localStorage.setItem(SESION, JSON.stringify({
    access_token: 'ana', refresh_token: 'ana', token_type: 'bearer', expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'ana', email: 'ana@correo.invalid' },
  }))
  localStorage.setItem('akogi_onboarding_done', 'true')
  localStorage.setItem('seis-cuerdas:canciones', '[{"id":"a","titulo":"Mía","texto":"la"}]')
  localStorage.setItem('seis-cuerdas:idioma', 'es')
  localStorage.setItem('de-otra-web', 'x')
  vi.stubGlobal('fetch', red)
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(location, 'reload').mockImplementation(recargar)
  recargar.mockClear()
  vi.resetModules()
  const react = await import('react')
  const { createRoot: crear } = await import('react-dom/client')
  const { EliminarCuenta } = await import('./EliminarCuenta')
  const { estadoNube } = await import('../../lib/sync')
  const { registrarSesion } = await import('../../lib/practiceStore')
  registrarSesion('Acordes', 10)
  caja = document.body.appendChild(document.createElement('div'))
  raiz = crear(caja) as ReturnType<typeof createRoot>
  await react.act(async () => raiz.render(<EliminarCuenta />))
  await vi.waitFor(() => expect(estadoNube()).toEqual({ conSesion: true, etiqueta: 'sincronizado' }), { timeout: 5000 })
})
afterEach(async () => {
  await act(async () => raiz.unmount())
  caja.remove()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const boton = (texto: string) => [...caja.querySelectorAll('button')].find((b) => b.textContent === texto)!
const tocar = (texto: string) => act(async () => boton(texto).click())
const borrados = () => peticiones.filter((p) => p === 'POST /rest/v1/rpc/delete_my_account').length

test('pide confirmación: abrir y cancelar no borra nada', async () => {
  await tocar(es.nube.eliminar)
  expect(caja.querySelector('dialog')!.open).toBe(true)
  expect(caja.textContent).toContain(es.nube.eliminarConfirmar)
  await tocar(es.respaldo.cancelar)
  expect(caja.querySelector('dialog')!.open).toBe(false)
  expect(borrados()).toBe(0)
  expect(localStorage.getItem(SESION)).not.toBeNull()
})

test('al aceptar borra la cuenta, cierra la sesión, limpia el teléfono y empieza de cero', async () => {
  responder = () => new Response(null, { status: 204 })
  await tocar(es.nube.eliminar)
  await tocar(es.nube.eliminarAceptar)
  await vi.waitFor(() => expect(recargar).toHaveBeenCalledOnce(), { timeout: 5000 })
  expect(borrados()).toBe(1)
  expect(Object.keys(localStorage)).toEqual(['de-otra-web'])
})

test.each([
  ['no hay conexión', () => Promise.reject(new TypeError('Failed to fetch'))],
  ['el servidor falla', () => Response.json({ message: 'boom' }, { status: 500 })],
  ['la sesión ya no vale', () => Response.json({ code: '42501', message: 'no autorizado' }, { status: 401 })],
])('si %s, lo dice, no pierde nada y deja volver a intentarlo', async (_caso, falla) => {
  responder = falla
  await tocar(es.nube.eliminar)
  await tocar(es.nube.eliminarAceptar)
  await vi.waitFor(() => expect(caja.querySelector('[role=alert]')?.textContent).toBe(es.nube.eliminarFallo), { timeout: 5000 })
  expect(caja.querySelector('dialog')!.open).toBe(true)
  expect(recargar).not.toHaveBeenCalled()
  expect(localStorage.getItem(SESION)).not.toBeNull()
  expect(localStorage.getItem('seis-cuerdas:canciones')).toContain('Mía')
  expect(JSON.parse(localStorage.getItem('seis-cuerdas:practica')!).sesiones).toHaveLength(1)

  responder = () => new Response(null, { status: 204 })
  await tocar(es.nube.eliminarAceptar)
  await vi.waitFor(() => expect(recargar).toHaveBeenCalledOnce(), { timeout: 5000 })
  expect(Object.keys(localStorage)).toEqual(['de-otra-web'])
})

test('mientras borra no se puede tocar dos veces ni cerrar', async () => {
  let acabar = (_: Response) => {}
  responder = () => new Promise((r) => { acabar = r })
  await tocar(es.nube.eliminar)
  await tocar(es.nube.eliminarAceptar)
  await vi.waitFor(() => expect(borrados()).toBe(1))
  expect(boton(es.nube.eliminando).disabled).toBe(true)
  expect(boton(es.respaldo.cancelar).disabled).toBe(true)
  await act(async () => caja.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true, bubbles: true })))
  expect(caja.querySelector('dialog')!.open).toBe(true)
  await act(async () => acabar(new Response(null, { status: 204 })))
  await vi.waitFor(() => expect(recargar).toHaveBeenCalledOnce(), { timeout: 5000 })
  expect(borrados()).toBe(1)
})
