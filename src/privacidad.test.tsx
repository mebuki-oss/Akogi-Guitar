import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, onTestFinished, test, vi } from 'vitest'
import paquete from '../package.json'
import { App } from './App'
import { cambiarIdioma, IDIOMAS } from './i18n'
import { en } from './i18n/en'
import { es } from './i18n/es'
import { ja } from './i18n/ja'
import { pt } from './i18n/pt'
import { anadirCanciones } from './lib/cancionero'
import { anotarFallo, informeTecnico, vigilarFallos } from './lib/diagnostics'
import { anadirTarea, cambiarNombre, registrarSesion } from './lib/practiceStore'
import './lib/sync'

/** Lo mismo que en App.test.tsx: aquí no hay Web Audio. */
vi.mock('./audio/carga', () => ({ adelantarSonido: () => () => {}, sonido: () => undefined, cargarSonido: async () => { throw new Error('sin sonido') } }))
vi.hoisted(() => {
  localStorage.setItem('akogi_onboarding_done', 'true')
  Reflect.deleteProperty(Element.prototype, 'animate')
})
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
window.scrollTo = () => {}

const FUENTES = import.meta.glob(['./**/*.{ts,tsx}', '!./**/*.test.*', '!./dev/**'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>

test('no hay ninguna dependencia de analítica, publicidad ni informes de fallos', () => {
  const RASTREO = /analytic|sentry|crash|firebase|gtag|segment|mixpanel|amplitude|posthog|datadog|bugsnag|rollbar|logrocket|hotjar|matomo|plausible|appsflyer|adjust|branch|facebook|admob|onesignal|newrelic/i
  expect(Object.keys({ ...paquete.dependencies, ...paquete.devDependencies }).filter((d) => RASTREO.test(d))).toEqual([])
})

test('el código solo habla con la red a través de Supabase, y solo lo usa la cuenta', () => {
  expect(Object.keys(FUENTES).length).toBeGreaterThan(80) // que de verdad las lee
  const con = (patron: RegExp) => Object.entries(FUENTES).filter(([, texto]) => patron.test(texto)).map(([ruta]) => ruta)
  expect(con(/\bfetch\(|XMLHttpRequest|sendBeacon|new WebSocket|new EventSource|new Image\(/)).toEqual([])
  expect(con(/import\(['"]@supabase|^import (?!type\b).*@supabase/m)).toEqual(['./lib/supabase.ts'])
})

test('sin cuenta, usar Akogi entero y que algo falle no manda nada a ningún sitio', async () => {
  const red = vi.fn(async () => new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', red)
  vi.stubGlobal('XMLHttpRequest', vi.fn(red))
  vi.stubGlobal('WebSocket', vi.fn(red))
  Object.defineProperty(navigator, 'sendBeacon', { value: vi.fn(red), configurable: true })
  vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'Date'] })
  const caja = document.body.appendChild(document.createElement('div'))
  const raiz = createRoot(caja)
  onTestFinished(() => { act(() => raiz.unmount()); caja.remove(); vi.useRealTimers(); vi.unstubAllGlobals() })
  vigilarFallos()
  await act(async () => raiz.render(<App />))
  for (const id of ['afinador', 'acordes', 'rutina', 'perfil', 'metronomo']) await act(async () => caja.querySelector<HTMLElement>(`#pestana-${id}`)!.click())
  await act(async () => { registrarSesion('Acordes', 20, 'nota'); cambiarNombre('Ana') })
  window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('x is not a function') }))
  window.dispatchEvent(new Event('online'))
  document.dispatchEvent(new Event('visibilitychange'))
  await act(async () => void (await vi.advanceTimersByTimeAsync(10 * 60_000)))
  expect(JSON.parse(informeTecnico()).errors).toHaveLength(1) // el fallo se anotó, y ahí se queda
  expect(red).not.toHaveBeenCalled()
})

test('con los datos de una persona en todas partes, el informe técnico no lleva ninguno', () => {
  const suyo = { nombre: 'Zacarías', tarea: 'Rasgueo secretísimo', titulo: 'Balada privada', letra: 'corazón escondido', nota: 'me dolió la muñeca', correo: 'zaca@correo.invalid', token: 'eyJhbGciOiJIUzI1NiJ9.zaca.firma' }
  cambiarNombre(suyo.nombre)
  anadirTarea(suyo.tarea, 5)
  registrarSesion('Canción', 12, suyo.nota)
  anadirCanciones([{ titulo: suyo.titulo, artista: suyo.nombre, texto: `[Am]${suyo.letra}` }])
  localStorage.setItem('sb-pruebas-auth-token', JSON.stringify({ access_token: suyo.token, user: { email: suyo.correo } }))
  onTestFinished(() => localStorage.clear())
  for (const valor of Object.values(suyo)) {
    anotarFallo(new Error(valor))
    anotarFallo(new SyntaxError(`Unexpected token in "${valor}" is not valid JSON`), 'cloud')
    anotarFallo({ code: valor, message: valor, details: valor, hint: valor }, 'cloud')
    anotarFallo(valor)
  }
  const informe = informeTecnico()
  expect(JSON.parse(informe).errors.length).toBeGreaterThan(1)
  for (const valor of Object.values(suyo)) expect(informe).not.toContain(valor)
  expect(informe).not.toMatch(/@|eyJ|\/(storage|home|data)\//)
})

test('los cuatro idiomas dicen lo mismo de la privacidad', () => {
  const DICE = {
    es: { t: es, sinRastreo: /no usa analítica ni rastreo/, soloTu: /no envía informes de errores por su cuenta/, local: /se quedan en este dispositivo/, google: /si conectas Google/, borrar: /borrar cuando quieras/, decides: /no envía nada por su cuenta.*tú decides/ },
    en: { t: en, sinRastreo: /no analytics or tracking/, soloTu: /never sends error reports on its own/, local: /stays on this device/, google: /if you connect Google/, borrar: /delete anytime/, decides: /sends nothing on its own.*you decide/ },
    pt: { t: pt, sinRastreo: /não usa análise de uso nem rastreamento/, soloTu: /não envia relatórios de erros por conta própria/, local: /ficam neste dispositivo/, google: /se você conectar o Google/, borrar: /apagado quando quiser/, decides: /não envia nada por conta própria.*você decide/ },
    ja: { t: ja, sinRastreo: /分析や追跡を行わず/, soloTu: /エラー報告を自動で送ることもありません/, local: /このデバイスに残ります/, google: /Googleと連携した場合/, borrar: /いつでも削除できます/, decides: /自動で何かを送ることはありません.*自分で決められます/ },
  }
  expect(Object.keys(DICE).sort()).toEqual(IDIOMAS.map((i) => i.id).sort())
  for (const [id, { t, decides, ...frases }] of Object.entries(DICE)) {
    for (const [que, patron] of Object.entries({ ...frases, t: undefined })) if (patron) expect(t.ajustes.privacidad, `${id}: ${que}`).toMatch(patron)
    expect(t.reporte.intro, id).toMatch(decides)
    expect(t.nube.eliminarConfirmar.length, id).toBeGreaterThan(40)
  }
  act(() => cambiarIdioma('auto'))
})
