import { afterEach, expect, test, vi } from 'vitest'

const cargar = () => {
  vi.resetModules()
  return import('./supabase')
}
afterEach(() => void vi.unstubAllEnvs())

test.each(['', 'pruebas.invalid'])('sin una dirección válida («%s») abre sin nube', async (url) => {
  vi.stubEnv('VITE_SUPABASE_URL', url)
  expect(await cargar()).toMatchObject({ nubeDisponible: false, CLAVE_SESION: '' })
})

test('abre en un WebView anterior a Chrome 120, que no tiene URL.canParse', async () => {
  vi.stubGlobal('URL', Object.assign(class extends URL {}, { canParse: undefined }))
  expect(await cargar()).toMatchObject({ nubeDisponible: true, CLAVE_SESION: 'sb-pruebas-auth-token' })
})
