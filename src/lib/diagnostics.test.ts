import { beforeEach, expect, test } from 'vitest'
import { anotarFallo, anotarSuceso, componerReporte, enlaceCorreo, informeTecnico, vaciarDiagnostico, vigilarFallos, type Suceso } from './diagnostics'

beforeEach(vaciarDiagnostico)

const informe = () => JSON.parse(informeTecnico())
const conPila = (e: Error, pila: string) => Object.assign(e, { stack: pila })

/** Lo que nunca puede salir, escrito como lo escribirían el motor, Android o Supabase. */
const PRIVADO = 'Secreto'
const FUGAS: [string, unknown][] = [
  ['letra dentro de un error de JSON', new SyntaxError(`Unexpected token 'S', "${PRIVADO} "de" ${PRIVADO}"... is not valid JSON`)],
  ['correo', new Error(`User ${PRIVADO}@ejemplo.invalid already registered`)],
  ['token en una dirección', new TypeError(`Failed to fetch https://ejemplo.invalid/auth?access_token=eyJ${PRIVADO}.abc`)],
  ['ruta con espacios', new Error(`/storage/emulated/0/Download/Canción de ${PRIVADO}.cho: open failed`)],
  ['valor sin comillas', new TypeError(`Class extends value ${PRIVADO} is not a constructor or null`)],
  ['texto lanzado tal cual', `${PRIVADO} is not defined`],
  ['objeto con datos del usuario', { name: PRIVADO, message: PRIVADO, code: `eyJ${PRIVADO}123456` }],
  ['nombre de error inventado', Object.assign(new Error('x'), { name: `${PRIVADO} Error` })],
  ['causa', new Error('x', { cause: PRIVADO })],
  ['pila con datos', conPila(new Error(PRIVADO), `Error: ${PRIVADO}\n at ${PRIVADO} (https://otra.invalid/${PRIVADO}.js?token=${PRIVADO}:1:2)\n at ${PRIVADO} (${location.origin}/assets/index-a1.js?t=${PRIVADO}:3:45)`)],
]

test.each(FUGAS)('no guarda nada personal: %s', (_, error) => {
  anotarFallo(error)
  anotarFallo(error, 'cloud')
  expect(informe().errors).toHaveLength(2)
  expect(informeTecnico()).not.toContain(PRIVADO)
})

test('del error quedan el tipo, una frase conocida, el código y el lugar', () => {
  anotarFallo(conPila(new TypeError("Cannot read properties of undefined (reading 'x')"), `TypeError: …\n    at Xe (${location.origin}/assets/index-a1.js:3:45)\n    at async ${location.origin}/assets/dist-b2.js:6:7`))
  anotarFallo({ message: 'x', code: 'PGRST301' }, 'cloud')
  anotarFallo(new Error('Minified React error #31; visit https://react.dev/errors/31?args[]=x'))
  const [uno, dos, tres] = informe().errors
  expect(uno).toMatchObject({ type: 'error', name: 'TypeError', message: 'Cannot read properties of undefined', at: 'index-a1.js:3:45 < dist-b2.js:6:7', times: 1 })
  expect(dos).toMatchObject({ type: 'warning', where: 'cloud', name: 'unknown', code: 'PGRST301' })
  expect(tres.message).toBe('Minified React error #31')
})

test('los sucesos salen de una lista cerrada', () => {
  anotarSuceso('tab_acordes')
  anotarSuceso(PRIVADO as Suceso)
  expect(informe().events.map((s: { event: string }) => s.event)).toEqual(['tab_acordes'])
})

test('solo lleva los campos anunciados', () => {
  expect(Object.keys(informe())).toEqual(['app', 'platform', 'os', 'screen', 'language', 'theme', 'errors', 'events'])
})

test('guarda como mucho 50 errores y 10 sucesos, y junta los repetidos', () => {
  for (let i = 0; i < 60; i++) anotarFallo({ code: String(i) })
  for (let i = 0; i < 20; i++) anotarSuceso('tuner_start')
  expect(informe().errors).toHaveLength(50)
  expect(informe().errors[0].code).toBe('10')
  expect(informe().events).toHaveLength(10)
  anotarFallo({ code: '59' })
  expect(informe().errors).toHaveLength(50)
  expect(informe().errors[49].times).toBe(2)
})

test('un error que falla al leerlo no provoca otro', () => {
  expect(() => anotarFallo({ get code() { throw new Error('x') } })).not.toThrow()
})

test('recoge los errores sin tratar y no deja nada en el almacenamiento', () => {
  const antes = JSON.stringify(localStorage)
  vigilarFallos()
  window.dispatchEvent(new ErrorEvent('error', { error: new RangeError('Invalid time value') }))
  window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new DOMException('x', 'AbortError') }))
  expect(informe().errors.map((e: { name: string }) => e.name)).toEqual(['RangeError', 'AbortError'])
  expect(informe().events[0].event).toBe('app_start')
  expect(JSON.stringify(localStorage)).toBe(antes)
})

test('el correo lleva exactamente el texto de la vista previa', () => {
  const texto = componerReporte('  Se para & no sigue\n¿por qué?  ', '{\n  "a": 1\n}')
  expect(texto).toBe('Se para & no sigue\n¿por qué?\n\n{\n  "a": 1\n}')
  expect(componerReporte('Solo esto', null)).toBe('Solo esto')
  expect(componerReporte('  ', null)).toBe('')
  const enlace = new URL(enlaceCorreo(texto))
  expect(enlace.protocol).toBe('mailto:')
  expect(enlace.searchParams.get('body')!.replaceAll('\r\n', '\n')).toBe(texto)
  expect([...enlace.searchParams.keys()]).toEqual(['subject', 'body'])
})
