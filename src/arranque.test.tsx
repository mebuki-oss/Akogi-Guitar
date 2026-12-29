import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/** Abre Akogi de cero con lo que haya guardado y recorre todas las pestañas y Ajustes. */
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
window.scrollTo = () => {}
vi.hoisted(() => Reflect.deleteProperty(Element.prototype, 'animate')) // como en App.test.tsx

/** Aquí no hay Web Audio: sin esto, Tone.js se cargaría solo a los 400 ms y no tendría con qué sonar. */
vi.mock('./audio/carga', () => ({ adelantarSonido: () => () => {}, sonido: () => undefined, cargarSonido: async () => { throw new Error('sin sonido') } }))

let cerrar = () => {}
const errores = vi.fn()
beforeEach(() => {
  localStorage.clear()
  errores.mockClear()
  vi.spyOn(console, 'error').mockImplementation(errores)
})
afterEach(() => {
  cerrar()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function abrirYRecorrer() {
  vi.resetModules()
  const { act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const { MotionGlobalConfig } = await import('motion/react')
  MotionGlobalConfig.skipAnimations = true
  const { LimiteError } = await import('./componentes/LimiteError')
  const { App } = await import('./App')
  const caja = document.body.appendChild(document.createElement('div'))
  const raiz = createRoot(caja)
  cerrar = () => { act(() => raiz.unmount()); caja.remove() }
  await act(async () => raiz.render(<LimiteError><App /></LimiteError>))
  const vistas: string[] = []
  for (const id of [...caja.querySelectorAll('[role=tab]')].map((p) => p.id).concat('pestana-perfil')) {
    await act(async () => caja.querySelector<HTMLElement>(`#${id}`)!.click())
    vistas.push(caja.querySelector('main section')!.id.replace('panel-', ''))
  }
  // Desde Perfil se abren los Ajustes, que leen casi todo lo guardado.
  const boton = [...caja.querySelectorAll<HTMLElement>('main button')].find((b) => /Ajustes|Settings/.test(b.getAttribute('aria-label') ?? b.textContent!))!
  await act(async () => {
    boton.click()
    await import('./dev/PanelDev') // se carga aparte: hay que esperarlo
  })
  expect(caja.querySelector('dialog[open]')).not.toBeNull()
  return vistas
}

const CLAVES = ['practica', 'ajustes', 'canciones', 'tema', 'idioma', 'cuenta', 'compra', 'mensajes'].map((c) => `seis-cuerdas:${c}`).concat('akogi_invitacion', 'akogi_onboarding_done')
const BASURA = {
  vacío: '', 'a medias': '{"sesiones":[{"id":"a', null: 'null', número: '7', texto: '"hola"', lista: '[]', 'lista de nada': '[null,1,"x",{},[]]', objeto: '{}', 'no es JSON': 'undefined',
}
const VISTAS = ['metronomo', 'afinador', 'acordes', 'rutina', 'perfil']

test.each(Object.entries(BASURA))('con todo lo guardado estropeado (%s), Akogi abre y funciona', async (_nombre, valor) => {
  for (const clave of CLAVES) localStorage.setItem(clave, valor)
  localStorage.setItem('akogi_onboarding_done', 'true')
  expect(await abrirYRecorrer()).toEqual(VISTAS)
  expect(errores.mock.calls).toEqual([])
})

test.each(CLAVES.slice(0, -1))('si solo se estropea %s, Akogi abre y funciona', async (clave) => {
  for (const valor of Object.values(BASURA)) {
    localStorage.clear()
    localStorage.setItem('akogi_onboarding_done', 'true')
    localStorage.setItem(clave, valor)
    expect(await abrirYRecorrer(), valor).toEqual(VISTAS)
    expect(errores.mock.calls, valor).toEqual([])
    cerrar()
  }
  cerrar = () => {}
}, 30_000)

test('con datos de forma correcta y contenido absurdo, Akogi abre, y lo que vale se conserva', async () => {
  localStorage.setItem('akogi_onboarding_done', 'true')
  const buena = { id: 'b', fecha: '2026-03-10', momento: 1, categoria: 'Acordes', minutos: 12, nota: 'bien', origen: 'manual' }
  localStorage.setItem('seis-cuerdas:practica', JSON.stringify({
    version: 2, nombre: { a: 1 }, meta: -4, registroAutomatico: 'sí', rutinaActualizada: 'ayer', borradas: [1, null, 'x'],
    rutina: [null, { id: 1 }, { id: 'r', texto: 'Escalas', minutos: 5 }, { id: 's', texto: 'x', minutos: -3 }],
    sesiones: [null, buena, { ...buena, id: 'c', minutos: 'mucho' }, { ...buena, id: 'd', fecha: 'ayer' }, { ...buena, id: 'e', categoria: 'Batería' }],
    intentos: [{ momento: 1, par: 'X-Y', bpm: 60, nota: 'bien' }, 3, { momento: 2, par: 'C-G', bpm: 60, nota: 'bien' }],
  }))
  localStorage.setItem('seis-cuerdas:ajustes', JSON.stringify({ a4: 9000, notacion: 5, selectedTuning: 'toString', speedTrainerStep: 40, horaRecordatorio: '99:99', diasRecordatorio: [0, 8, 'x'] }))
  localStorage.setItem('seis-cuerdas:canciones', JSON.stringify([null, { id: 'z' }, { id: 'y', titulo: 'Mía', texto: '[C]la', bpm: 9999, compas: 'constructor', cejilla: 99, transporte: 400, rasgueo: '<b>' }]))
  expect(await abrirYRecorrer()).toEqual(VISTAS)
  expect(errores.mock.calls).toEqual([])
  const { obtenerEstado } = await import('./lib/practiceStore')
  const { ajustesLocales } = await import('./lib/ajustesLocales')
  const { canciones } = await import('./lib/cancionero')
  expect(obtenerEstado().datos).toMatchObject({ nombre: 'Guitarrista', meta: 15, sesiones: [buena], rutina: [{ id: 'r' }], intentos: [{ par: 'C-G' }] })
  expect(ajustesLocales()).toMatchObject({ a4: 440, notacion: 'cifrado', selectedTuning: 'standard', speedTrainerStep: 0, horaRecordatorio: '19:00', diasRecordatorio: [1, 2, 3, 4, 5, 6, 7] })
  expect(canciones()).toMatchObject([{ id: 'y', titulo: 'Mía', compas: null, rasgueo: null }])
})

test('si el navegador no deja leer ni guardar, Akogi abre y funciona', async () => {
  localStorage.setItem('akogi_onboarding_done', 'true')
  const no = () => { throw new DOMException('denegado', 'SecurityError') }
  vi.stubGlobal('localStorage', { getItem: no, setItem: no, removeItem: no, clear: no, key: no, get length() { return no() } })
  expect(await abrirYRecorrer()).toEqual(VISTAS)
  expect(errores.mock.calls).toEqual([])
})
