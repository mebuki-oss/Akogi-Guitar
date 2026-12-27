import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/** Vuelve a cargar los almacenes, como al recargar o en otro teléfono. */
async function abrir() {
  vi.resetModules()
  return {
    ...(await import('./respaldo')),
    ...(await import('./practiceStore')),
    ...(await import('./ajustesLocales')),
    ...(await import('./tema')),
    ...(await import('./cancionero')),
    ...(await import('../i18n')),
  }
}
type App = Awaited<ReturnType<typeof abrir>>

const todo = (app: App) => ({
  practica: { ...app.obtenerEstado().datos, rutinaActualizada: 0 }, // al restaurar, la rutina pasa a ser la más reciente
  tema: app.temaActual(),
  idioma: app.preferenciaIdioma(),
  ajustes: app.ajustesLocales(),
  canciones: app.canciones(),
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
  uno.anotarIntento('C-G', 80, 'bien')
  const [cancion] = uno.anadirCanciones([{ titulo: 'Mía', artista: 'Ana', texto: '[C]la [G]la «ñ» 日本' }])
  uno.ajustarCancion(cancion.id, { transporte: 3, cejilla: 2, bpm: 90 })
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

const NUEVO = {
  practica: { version: 2, nombre: 'Bea', meta: 30, registroAutomatico: true, rutina: [], sesiones: [] },
  tema: 'koke', idioma: 'ja', ajustes: { a4: 435 }, canciones: [{ id: 'z', titulo: 'Otra', texto: '[Am]la' }],
}
test.each(['canciones', 'practica', 'ajustes', 'tema', 'idioma'])('si al guardar %s no hay espacio, se queda todo como estaba', async (cual) => {
  const app = await abrir()
  app.registrarSesion('Acordes', 20)
  app.cambiarNombre('Ana')
  app.cambiarTema('ume')
  app.cambiarIdioma('pt')
  app.cambiarAjuste({ a4: 442 })
  app.anadirCanciones([{ titulo: 'Mía', artista: '', texto: '[C]la' }])
  const antes = todo(app)
  const guardado = { ...localStorage }
  const real = localStorage
  let lleno = true
  const setItem = (clave: string, valor: string) => {
    if (lleno && clave === `seis-cuerdas:${cual}`) {
      lleno = false // al devolver lo de antes sí cabe: ya estaba
      throw new DOMException('lleno', 'QuotaExceededError')
    }
    real.setItem(clave, valor)
  }
  vi.stubGlobal('localStorage', { setItem, getItem: (c: string) => real.getItem(c), removeItem: (c: string) => real.removeItem(c) })
  expect(() => app.restaurarRespaldo(NUEVO)).toThrow('lleno')
  vi.unstubAllGlobals()
  expect({ ...localStorage }).toEqual(guardado)
  expect(todo(app)).toEqual(antes)
  expect(todo(await abrir())).toEqual(antes)
})

test('un respaldo con contenido absurdo no rompe nada: entra lo que vale y se descarta el resto', async () => {
  const app = await abrir()
  const contenido = JSON.stringify({
    app: 'akogi', formato: 1, tema: 'toString', idioma: 'xx', ajustes: [1], canciones: [null, 3, { id: 'y', titulo: 'Mía', texto: '[C]la' }],
    practica: { nombre: 7, meta: 1, rutina: [null, { id: 'r', texto: 'Escalas', minutos: 5 }], sesiones: [null, 'x', { id: 's', fecha: '2026-03-10', momento: 1, categoria: 'Otro', minutos: 5, nota: '', origen: 'manual' }] },
  })
  app.restaurarRespaldo(await app.leerRespaldo(new File([contenido], 'akogi.json')))
  expect(todo(app)).toMatchObject({ practica: { nombre: 'Guitarrista', rutina: [{ id: 'r' }], sesiones: [{ id: 's' }] }, tema: 'hinoki', canciones: [{ id: 'y' }] })
  expect(todo(await abrir())).toEqual(todo(app))
})
