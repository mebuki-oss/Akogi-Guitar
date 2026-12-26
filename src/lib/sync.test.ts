import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest'

const SESION = 'sb-pruebas-auth-token'
let perfiles: Map<string, Record<string, unknown>>
let sinRed: boolean

/** Un Supabase inventado, con lo que usa Akogi. Como el de verdad, cada cuenta solo llega a su perfil. */
const servidor = vi.fn(async (entrada: unknown, { method = 'GET', headers, body }: RequestInit = {}) => {
  if (sinRed) throw new TypeError('Failed to fetch')
  const id = new Headers(headers).get('Authorization')!.replace('Bearer ', '')
  const peticion = `${method} ${new URL(String(entrada)).pathname}`
  if (peticion === 'GET /rest/v1/profiles') return Response.json([perfiles.get(id) ?? []].flat())
  if (peticion === 'POST /rest/v1/profiles') perfiles.set(id, { ...perfiles.get(id), ...JSON.parse(String(body)) })
  else if (peticion === 'POST /rest/v1/rpc/delete_my_account') perfiles.delete(id)
  else if (peticion !== 'POST /auth/v1/logout') throw new Error(`Petición inesperada: ${peticion}`)
  return new Response(null, { status: 204 })
})

const sesion = (id: string) => ({
  id, fecha: '2026-03-01', momento: 1, categoria: 'Acordes', minutos: 10, nota: '', origen: 'manual',
})
const perfil = (nombre: string, actualizado: string) => ({
  display_name: nombre, daily_goal_min: 45, theme: 'koke', auto_track: false, updated_at: actualizado,
  progress: { sesiones: [sesion(`de ${nombre}`)], rutina: [], rutinaActualizada: 1, borradas: [] },
})

/** Deja guardada la sesión de Google de esa cuenta. */
const entrar = (id: string) =>
  localStorage.setItem(SESION, JSON.stringify({
    access_token: id, refresh_token: id, token_type: 'bearer', expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id },
  }))

async function abrir() {
  vi.resetModules()
  const app = { ...(await import('./sync')), ...(await import('./practiceStore')), ...(await import('./tema')) }
  onTestFinished(() => app.salir().catch(() => {})) // que no siga sincronizando durante la prueba siguiente
  return app
}
/** El reloj es simulado: así no hay que esperar los reintentos de Supabase. */
const esperar = (app: Awaited<ReturnType<typeof abrir>>, etiqueta: 'local' | 'sincronizado') =>
  vi.waitFor(async () => {
    await vi.advanceTimersByTimeAsync(500)
    expect(app.estadoNube()).toEqual({ conSesion: true, etiqueta })
  }, { timeout: 4000 })

beforeEach(() => {
  localStorage.clear()
  perfiles = new Map([['ana', perfil('Ana', '2026-03-05T10:00:00Z')], ['bea', perfil('Bea', '2026-03-01T10:00:00Z')]])
  sinRed = false
  vi.useFakeTimers()
  vi.stubGlobal('fetch', servidor)
  // Cada apertura sustituye a la anterior; Supabase, en cambio, vería otra pestaña y lo avisaría.
  vi.stubGlobal('BroadcastChannel', undefined)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

test('al abrir junta lo de este teléfono con lo de la nube', async () => {
  localStorage.setItem('seis-cuerdas:practica', JSON.stringify({ version: 2, sesiones: [sesion('del teléfono')] }))
  entrar('ana')
  const app = await abrir()
  await esperar(app, 'sincronizado')
  const sesiones = [{ id: 'de Ana' }, { id: 'del teléfono' }]
  expect(app.obtenerEstado().datos).toMatchObject({ nombre: 'Ana', meta: 45, registroAutomatico: false, sesiones })
  expect(app.temaActual()).toBe('koke')
  expect(perfiles.get('ana')).toMatchObject({ display_name: 'Ana', progress: { sesiones } })
})

test('sin conexión se puede practicar, y al recuperarla se copia', async () => {
  sinRed = true
  entrar('ana')
  const app = await abrir()
  await esperar(app, 'local')
  const id = app.registrarSesion('Canción', 30)
  sinRed = false
  window.dispatchEvent(new Event('online'))
  await esperar(app, 'sincronizado')
  expect(perfiles.get('ana')).toMatchObject({ progress: { sesiones: [{ id: 'de Ana' }, { id }] } })
})

test.each([
  { caso: 'con conexión', cortar: false },
  { caso: 'sin conexión', cortar: true },
])('al cerrar sesión $caso, la cuenta siguiente conserva sus preferencias', async ({ cortar }) => {
  entrar('ana')
  const app = await abrir()
  await esperar(app, 'sincronizado')
  sinRed = cortar
  await app.salir()
  expect(app.estadoNube()).toEqual({ conSesion: false, etiqueta: 'local' })
  expect(localStorage.getItem(SESION)).toBeNull()

  sinRed = false
  entrar('bea')
  const despues = await abrir()
  await esperar(despues, 'sincronizado')
  expect(despues.obtenerEstado().datos).toMatchObject({ nombre: 'Bea', sesiones: [{ id: 'de Bea' }] })
  expect(perfiles.get('bea')).toMatchObject({ display_name: 'Bea', progress: { sesiones: [{ id: 'de Bea' }] } })
})

test('al eliminar la cuenta desaparece de la nube, y no vuelve a subir nada', async () => {
  entrar('ana')
  const app = await abrir()
  await esperar(app, 'sincronizado')
  await app.eliminarCuenta()
  expect(localStorage.getItem(SESION)).toBeNull()
  servidor.mockClear()
  app.registrarSesion('Acordes', 10)
  window.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(20_000)
  expect(servidor).not.toHaveBeenCalled()
  expect([...perfiles.keys()]).toEqual(['bea'])
})

test('si la cuenta no se puede eliminar, lo dice y la sesión sigue abierta', async () => {
  entrar('ana')
  const app = await abrir()
  await esperar(app, 'sincronizado')
  sinRed = true
  await expect(app.eliminarCuenta()).rejects.toMatchObject({ message: expect.stringContaining('Failed to fetch') })
  expect(app.estadoNube().conSesion).toBe(true)
  expect(localStorage.getItem(SESION)).not.toBeNull()
  expect(perfiles.has('ana')).toBe(true)
})
