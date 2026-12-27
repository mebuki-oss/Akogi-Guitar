/**
 * Los últimos errores, para «Reportar un problema». Viven solo en la memoria: se borran al cerrar Akogi y nada de aquí los envía.
 * Un error puede llevar dentro una letra, un correo o un token, así que nunca se guarda su texto: solo valores de listas cerradas,
 * códigos con forma de código y el lugar del código de Akogi donde ocurrió.
 */
import { Capacitor } from '@capacitor/core'
import { idiomaActual } from '../i18n'
import { CORREO, VERSION } from './app'
import { temaActual } from './tema'

const SUCESOS = [
  'app_start', 'tuner_start', 'metronome_start', 'trainer_start',
  'tab_metronomo', 'tab_afinador', 'tab_acordes', 'tab_rutina', 'tab_entrenador', 'tab_canciones', 'tab_perfil',
] as const
export type Suceso = (typeof SUCESOS)[number]
/** De dónde viene un fallo que Akogi ya trató: se anota como aviso. */
export type Origen = 'microphone' | 'sound' | 'cloud' | 'purchase'

/** Las frases que se reconocen. Se guarda la de esta lista, no la del error; las demás se callan. */
const MENSAJES = [
  'is not a function', 'is not a constructor', 'is not defined', 'is not iterable',
  'Cannot read properties of undefined', 'Cannot read properties of null',
  'Cannot set properties of undefined', 'Cannot set properties of null', 'Cannot access',
  'Assignment to constant variable', 'Maximum call stack size exceeded', 'Converting circular structure to JSON',
  'Invalid time value', 'Invalid array length', 'is not valid JSON', 'in JSON at position',
  'Failed to fetch dynamically imported module', 'Failed to fetch', 'exceeded the quota', 'signal timed out',
  'Permission denied', 'Permission dismissed', 'Requested device not found', 'Could not start audio source',
  'is not implemented on android', 'Failed to execute',
]
const REACT = /^Minified React error #\d{1,4}/
const NOMBRE = /^[A-Za-z]{0,40}(?:Error|Exception)$/
/** PGRST301, 42501, USER_CANCELLED, invalid_credentials: ni un token ni un identificador tienen esta forma. */
const CODIGO = /^(?:[A-Z]{0,5}\d{1,5}|[A-Z_]{2,40}|[a-z_]{2,40})$/
const LUGAR = /\/([\w.-]+\.(?:js|tsx?))(?:\?[^\s:)]*)?:(\d+):(\d+)\)?$/
const SISTEMA = /(?:Android|Windows NT|Mac OS X|iPhone OS|CPU OS) [\d._]+/

const MAX_FALLOS = 50
const MAX_SUCESOS = 10
const MAX_LUGARES = 5

interface Fallo {
  time: string
  type: 'error' | 'warning'
  where?: Origen
  name: string
  code?: string
  message?: string
  /** Archivo, línea y columna, del más cercano al más lejano. */
  at?: string
  times: number
}
let fallos: Fallo[] = []
let sucesos: { time: string; event: Suceso }[] = []

const ahora = () => `${new Date().toISOString().slice(0, 19)}Z`

/** Solo cuentan los archivos de Akogi, y de cada uno su nombre: ni la dirección ni sus parámetros. */
const lugares = (pila: string) =>
  pila.split('\n')
    .filter((linea) => linea.includes(`${location.origin}/`))
    .flatMap((linea) => {
      const [, archivo, fila, columna] = LUGAR.exec(linea.trim()) ?? []
      return archivo ? [`${archivo}:${fila}:${columna}`] : []
    })
    .slice(0, MAX_LUGARES)
    .join(' < ') || undefined

/** Con `origen`, Akogi ya lo trató; sin él, nadie lo esperaba. */
export function anotarFallo(error: unknown, origen?: Origen) {
  try {
    const propio = error instanceof Error || error instanceof DOMException ? error : null
    const codigo = String((error as { code?: unknown } | null)?.code ?? '')
    const texto = String(propio?.message ?? '')
    const nuevo: Omit<Fallo, 'time' | 'times'> = {
      type: origen ? 'warning' : 'error',
      where: origen,
      name: propio && NOMBRE.test(propio.name) ? propio.name : 'unknown',
      code: CODIGO.test(codigo) ? codigo : undefined,
      message: REACT.exec(texto)?.[0] ?? MENSAJES.find((m) => texto.includes(m)),
      at: lugares(String(propio?.stack ?? '')),
    }
    const ultimo = fallos.at(-1)
    const repetido = ultimo && (Object.keys(nuevo) as (keyof typeof nuevo)[]).every((c) => nuevo[c] === ultimo[c])
    if (repetido) fallos = fallos.slice(0, -1)
    fallos = [...fallos, { time: ahora(), ...nuevo, times: repetido ? ultimo.times + 1 : 1 }].slice(-MAX_FALLOS)
  } catch { /* anotar un error nunca puede causar otro */ }
}

export function anotarSuceso(event: Suceso) {
  if (SUCESOS.includes(event)) sucesos = [...sucesos, { time: ahora(), event }].slice(-MAX_SUCESOS)
}

/** Los errores que nadie recoge. Los de la interfaz llegan por LimiteError. */
export function vigilarFallos() {
  anotarSuceso('app_start')
  window.addEventListener('error', (e) => { if (e.error != null) anotarFallo(e.error) })
  window.addEventListener('unhandledrejection', (e) => anotarFallo(e.reason))
}

export function vaciarDiagnostico() {
  fallos = []
  sucesos = []
}

/** Los datos técnicos, tal como se enseñan y se mandan. */
export const informeTecnico = () => JSON.stringify({
  app: VERSION,
  platform: Capacitor.getPlatform(),
  os: SISTEMA.exec(navigator.userAgent)?.[0] ?? 'other',
  screen: `${screen.width}x${screen.height}`,
  language: idiomaActual(),
  theme: temaActual(),
  errors: fallos,
  events: sucesos,
}, null, 2)

/** El texto exacto que se copia o va en el correo; vacío si no hay nada que mandar. */
export const componerReporte = (descripcion: string, tecnicos: string | null) =>
  [descripcion.trim(), tecnicos].filter(Boolean).join('\n\n')

/** Abre un correo sin enviarlo. El asunto es fijo: los datos técnicos solo van en el texto, y solo si se eligen. */
export const enlaceCorreo = (texto: string) =>
  `mailto:${CORREO}?subject=${encodeURIComponent('Akogi: reporte de un problema')}&body=${encodeURIComponent(texto.replaceAll('\n', '\r\n'))}`
