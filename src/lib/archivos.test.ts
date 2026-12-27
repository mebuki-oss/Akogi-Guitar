import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/** Lo que hace Android: guarda en el archivo elegido lo que ya tuviera preparado. */
const android = vi.hoisted(() => ({ preparado: null as string | null, archivo: null as string | null, alAbrir: 'guardar' as 'guardar' | 'cancelar' | 'cerrar' | 'fallar' }))

vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => 'android' },
  registerPlugin: () => ({
    preparar: async ({ contenido }: { contenido: string }) => void (android.preparado = contenido),
    elegir: async () => {
      if (android.alAbrir === 'cancelar') return { elegido: false }
      if (android.alAbrir === 'fallar') throw new Error('sin espacio')
      android.archivo = android.preparado ?? ''
      // Android cierra Akogi mientras se elige: la página que esperaba la respuesta ya no existe.
      return android.alAbrir === 'cerrar' ? new Promise(() => {}) : { elegido: true }
    },
    escribir: async ({ contenido }: { contenido: string }) => void (android.archivo = contenido),
  }),
}))

beforeEach(() => Object.assign(android, { preparado: null, archivo: null, alAbrir: 'guardar' }))
afterEach(() => vi.resetModules())
const guardar = async () => (await import('./archivos')).guardarArchivo('akogi.json', '{"app":"akogi"}', 'application/json')

test('guarda el contenido donde se elija', async () => {
  expect(await guardar()).toBe(true)
  expect(android.archivo).toBe('{"app":"akogi"}')
})

test('el archivo no queda vacío si Android cierra Akogi mientras se elige dónde', async () => {
  android.alAbrir = 'cerrar'
  void guardar()
  await vi.waitFor(() => expect(android.archivo).not.toBeNull())
  expect(android.archivo).toBe('{"app":"akogi"}')
})

test('cancelar no guarda nada ni es un error', async () => {
  android.alAbrir = 'cancelar'
  expect(await guardar()).toBe(false)
  expect(android.archivo).toBeNull()
})

test('si no se puede escribir, se avisa', async () => {
  android.alAbrir = 'fallar'
  await expect(guardar()).rejects.toThrow('sin espacio')
})
