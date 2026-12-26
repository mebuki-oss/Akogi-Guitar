import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/** Vuelve a cargar los almacenes, como al recargar o en otro teléfono. */
async function abrir() {
  vi.resetModules()
  return {
    ...(await import('./respaldo')),
    ...(await import('./practiceStore')),
    ...(await import('./ajustesLocales')),
    ...(await import('./tema')),
    ...(await import('../i18n')),
  }
}
type App = Awaited<ReturnType<typeof abrir>>

const todo = (app: App) => ({
  practica: { ...app.obtenerEstado().datos, rutinaActualizada: 0 }, // al restaurar, la rutina pasa a ser la más reciente
  tema: app.temaActual(),
  idioma: app.preferenciaIdioma(),
  ajustes: app.ajustesLocales(),
})

/** El archivo que descargaría el navegador. */
async function exportar(app: App) {
  const crear = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:akogi')
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  await app.exportarRespaldo()
  return new File([crear.mock.calls[0][0] as Blob], 'akogi.json')
}

beforeEach(() => localStorage.clear())
afterEach(() => void vi.restoreAllMocks())

test('un respaldo deja el otro teléfono igual', async () => {
  const uno = await abrir()
  uno.registrarSesion('Acordes', 20, 'Cejilla')
  uno.anadirTarea('Escalas', 5)
  uno.cambiarNombre('Ana')
  uno.cambiarMeta(45)
  uno.cambiarTema('ume')
  uno.cambiarIdioma('ja')
  uno.cambiarAjuste({ a4: 442, notacion: 'solfeo' })
  const original = todo(uno)
  const archivo = await exportar(uno)

  localStorage.clear()
  const otro = await abrir()
  expect(todo(otro)).not.toEqual(original)
  otro.restaurarRespaldo(await otro.leerRespaldo(archivo))
  expect(todo(otro)).toEqual(original)
  expect(todo(await abrir())).toEqual(original)
})

test.each([
  { caso: 'un archivo que no es JSON', contenido: 'hola' },
  { caso: 'uno vacío', contenido: 'null' },
  { caso: 'el de otra aplicación', contenido: '{"app":"otra","formato":1,"practica":{"rutina":[],"sesiones":[]}}' },
  { caso: 'uno de un formato posterior', contenido: '{"app":"akogi","formato":2,"practica":{"rutina":[],"sesiones":[]}}' },
  { caso: 'uno sin sesiones', contenido: '{"app":"akogi","formato":1,"practica":{"rutina":[]}}' },
])('rechaza $caso', async ({ contenido }) => {
  const { leerRespaldo } = await abrir()
  await expect(leerRespaldo(new File([contenido], 'akogi.json'))).rejects.toThrow()
})

test('una sesión borrada vuelve con el respaldo, con otro id para que la nube no la quite', async () => {
  const app = await abrir()
  const id = app.registrarSesion('Acordes', 20)
  const archivo = await exportar(app)
  app.borrarSesion(id)
  app.restaurarRespaldo(await app.leerRespaldo(archivo))
  const { sesiones, borradas } = app.obtenerEstado().datos
  expect(sesiones).toMatchObject([{ minutos: 20, id: expect.not.stringMatching(id) }])
  expect(borradas).toEqual([id])
})

test('tras eliminar la cuenta no queda nada de Akogi en el teléfono', async () => {
  const app = await abrir()
  app.registrarSesion('Acordes', 20)
  for (const clave of ['akogi_onboarding_done', 'sb-pruebas-auth-token', 'sb-pruebas-auth-token-code-verifier', 'de-otra-web'])
    localStorage.setItem(clave, 'x')
  const recargar = vi.spyOn(location, 'reload').mockImplementation(() => {})
  app.borrarTodoRastro()
  expect(Object.keys(localStorage)).toEqual(['de-otra-web'])
  expect(recargar).toHaveBeenCalledOnce()
})
