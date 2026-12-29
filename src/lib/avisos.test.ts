import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import manifiesto from '../../android/app/src/main/AndroidManifest.xml?raw'
import icono from '../../android/app/src/main/res/drawable/ic_recordatorio.xml?raw'
import { montarHook } from '../hooks/montarHook'
import type { AjustesLocales } from './ajustesLocales'
import { claveFecha, sumarDias, type Sesion } from './practiceStore'

/** Lo único simulado es Android: guarda lo que se le programa y dice cuándo sonaría, con las reglas del complemento nativo. */
interface Aviso {
  id: number
  title: string
  body: string
  channelId: string
  smallIcon: string
  isExactNotification: boolean
  schedule: { at: Date; allowWhileIdle: boolean }
  extra: { targetTab: string }
}
const android = vi.hoisted(() => ({
  programados: new Map<number, unknown>(),
  canales: new Map<string, { id: string; name: string; importance: number }>(),
  permiso: 'granted',
  alPedir: 'granted',
  bateriaLibre: true,
  peticiones: 0,
  fallaProgramar: false,
  /** Lo que se le pide, en orden. */
  llamadas: [] as string[],
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => 'android' },
  registerPlugin: () => ({ estado: async () => ({ bateriaLibre: android.bateriaLibre }), abrir: async () => {} }),
}))
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: async () => ({ display: android.permiso }),
    requestPermissions: async () => {
      android.peticiones++
      android.permiso = android.alPedir
      return { display: android.permiso }
    },
    createChannel: async (c: { id: string; name: string; importance: number }) => void android.canales.set(c.id, android.canales.get(c.id) ?? c),
    deleteChannel: async ({ id }: { id: string }) => void android.canales.delete(id),
    listChannels: async () => ({ channels: [...android.canales.values()] }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
      if (!notifications.length) throw new Error('Must provide notifications array')
      android.llamadas.push('cancel')
      notifications.forEach(({ id }) => android.programados.delete(id))
    },
    schedule: async ({ notifications }: { notifications: Aviso[] }) => {
      if (android.fallaProgramar) throw new Error('fallo nativo')
      android.llamadas.push('schedule')
      notifications.forEach((n) => android.programados.set(n.id, structuredClone(n)))
    },
  },
}))

const programados = () => [...android.programados.values()] as Aviso[]
const decir = (d: Date) => `${claveFecha(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
/** Lo que sonaría en ese canal sin volver a abrir Akogi. */
const sonarian = (canal: string) =>
  programados().filter((n) => n.channelId === canal && n.schedule.at.getTime() > Date.now()).map((n) => decir(n.schedule.at)).sort()
const ids = () => [...android.programados.keys()].sort((a, b) => a - b)
const plantillas = () => JSON.parse(localStorage.getItem('seis-cuerdas:mensajes') ?? '{}').lastTemplateIds
const volver = async () => {
  document.dispatchEvent(new Event('visibilitychange'))
  await reposo()
}

const reloj = (a: number, mes: number, d: number, h: number, m = 0) => vi.setSystemTime(new Date(a, mes - 1, d, h, m))
const reposo = async () => {
  await vi.dynamicImportSettled()
  await new Promise((listo) => setTimeout(listo, 5))
}
const practicadas = (...fechas: string[]): Sesion[] =>
  fechas.map((fecha) => ({ id: fecha, fecha, momento: new Date(`${fecha}T18:00`).getTime(), categoria: 'Acordes', minutos: 20, nota: '', origen: 'manual' }))

/** Lo que cada apertura deja oyendo en el documento: se retira antes de la siguiente, como al cerrar la aplicación. */
const oyendo: Parameters<typeof document.removeEventListener>[] = []
const cerrar = () => oyendo.splice(0).forEach((o) => document.removeEventListener(...o))

/** Abre Akogi con estos ajustes y estas sesiones, como al arrancar la aplicación. Con null, lo que haya guardado. */
async function abrir(ajustes: Partial<AjustesLocales> | null = {}, sesiones: Sesion[] = []) {
  if (ajustes) localStorage.setItem('seis-cuerdas:ajustes', JSON.stringify({ avisos: true, recordatorio: false, modoRecordatorio: 'fija', avisoRacha: false, avisoVuelta: false, ...ajustes }))
  if (sesiones.length) localStorage.setItem('seis-cuerdas:practica', JSON.stringify({ version: 2, rutina: [], sesiones }))
  cerrar()
  const oir = vi.spyOn(document, 'addEventListener')
  vi.resetModules()
  const avisos = await import('./avisos')
  const practica = await import('./practiceStore')
  const { cambiarAjuste } = await import('./ajustesLocales')
  const { cambiarIdioma } = await import('../i18n')
  const { abrirOnboarding, terminarOnboarding } = await import('./onboarding')
  avisos.vigilarAvisos()
  oyendo.push(...(oir.mock.calls as typeof oyendo))
  oir.mockRestore()
  await reposo()
  return { ...avisos, ...practica, cambiarAjuste, cambiarIdioma, abrirOnboarding, terminarOnboarding }
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('seis-cuerdas:idioma', 'es')
  android.programados.clear()
  android.canales.clear()
  Object.assign(android, { permiso: 'granted', alPedir: 'granted', bateriaLibre: true, peticiones: 0, fallaProgramar: false, llamadas: [] })
  // Martes 10 de marzo de 2026, 17:00.
  vi.useFakeTimers({ now: new Date(2026, 2, 10, 17), toFake: ['Date'] })
})
afterEach(() => {
  cerrar()
  vi.useRealTimers()
})

const TODO: Partial<AjustesLocales> = { recordatorio: true, avisoRacha: true, avisoVuelta: true, avisoResumen: true }

/* ---------- Canales y permisos ---------- */

test('al abrir crea los cuatro canales, aunque las notificaciones estén apagadas, y no pide el permiso', async () => {
  android.permiso = 'prompt'
  await abrir({ ...TODO, avisos: false }, practicadas('2026-03-09'))
  expect([...android.canales.values()].map((c) => [c.id, c.importance])).toEqual([
    ['akogi_routine', 5], ['akogi_streak', 5], ['akogi_comeback', 3], ['akogi_weekly', 2],
  ])
  for (const { name } of android.canales.values()) expect(name).toMatch(/\S/)
  expect(programados()).toEqual([])
  expect(android.peticiones).toBe(0)
})

test('al activarlas pide el permiso y programa el recordatorio en su canal, con su icono y sin hora exacta', async () => {
  android.permiso = 'prompt'
  const { cambiarAvisos } = await abrir({ avisos: false, recordatorio: true })
  await cambiarAvisos(true)
  await reposo()
  expect(android.peticiones).toBe(1)
  expect(ids()).toEqual([1001, 1002, 1003, 1004, 1005, 1006, 1007])
  for (const aviso of programados())
    expect(aviso).toMatchObject({
      channelId: 'akogi_routine', smallIcon: 'ic_recordatorio', isExactNotification: false,
      schedule: { allowWhileIdle: true }, extra: { targetTab: 'rutina' },
    })
  expect(sonarian('akogi_routine')).toEqual(Array.from({ length: 7 }, (_, n) => `${sumarDias('2026-03-10', n)} 19:00`))
})

test('si se niega el permiso no programa nada, lo dice, y al concederlo se programa solo', async () => {
  Object.assign(android, { permiso: 'prompt', alPedir: 'denied' })
  const { cambiarAvisos, useProblemasAvisos } = await abrir({ avisos: false, recordatorio: true })
  const problemas = montarHook(useProblemasAvisos)
  await cambiarAvisos(true)
  await reposo()
  expect(programados()).toEqual([])
  expect(problemas.actual()).toMatchObject({ bloqueado: true })

  android.permiso = 'granted' // en los ajustes de Android; al volver, la aplicación se hace visible
  await volver()
  expect(programados()).toHaveLength(7)
  expect(problemas.actual()).toMatchObject({ bloqueado: false })
})

/* ---------- Encendidas de serie ---------- */

test('durante la bienvenida ni pide permiso, ni programa, ni guarda nada: lo guardado haría creer que ya usaba Akogi', async () => {
  localStorage.clear()
  android.permiso = 'prompt'
  await abrir(null)
  await volver()
  expect(android.peticiones).toBe(0)
  expect(programados()).toEqual([])
  expect(android.canales.size).toBe(4)
  expect(Object.keys(localStorage)).toEqual([])
})

test('al terminar la bienvenida pide el permiso y programa, sin tocar ningún ajuste', async () => {
  localStorage.clear()
  android.permiso = 'prompt'
  const { terminarOnboarding } = await abrir(null)
  terminarOnboarding()
  await reposo()
  expect(android.peticiones).toBe(1)
  expect(ids()).toEqual([1001, 1002, 1003, 1004, 1005, 1006, 1007, 3001, 3003, 3007])
})

test('hasta Android 12 no hay permiso que pedir: se programa al terminar la bienvenida', async () => {
  localStorage.clear()
  const { terminarOnboarding } = await abrir(null)
  terminarOnboarding()
  await reposo()
  expect(android.peticiones).toBe(0)
  expect(ids()).toContain(1001)
})

test('si dice que no, no se lo vuelve a pedir al volver ni al abrir otro día', async () => {
  for (const respuesta of ['denied', 'prompt-with-rationale']) {
    localStorage.clear()
    Object.assign(android, { permiso: 'prompt', alPedir: respuesta, peticiones: 0 })
    const { terminarOnboarding } = await abrir(null)
    terminarOnboarding()
    await reposo()
    await volver()
    await abrir(null)
    expect(android.peticiones, respuesta).toBe(1)
    expect(programados(), respuesta).toEqual([])
  }
})

test('no pide el permiso con Akogi en segundo plano: espera a que se vuelva', async () => {
  android.permiso = 'prompt'
  const visible = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await abrir(null)
  expect(android.peticiones).toBe(0)
  visible.mockRestore()
  await volver()
  expect(android.peticiones).toBe(1)
  expect(ids()).toContain(1001)
})

test('repetir la bienvenida desde Ajustes no quita los avisos', async () => {
  const { abrirOnboarding, terminarOnboarding } = await abrir(TODO, practicadas('2026-03-09'))
  const antes = ids()
  abrirOnboarding()
  await volver()
  expect(ids()).toEqual(antes)
  terminarOnboarding()
  await reposo()
  expect(ids()).toEqual(antes)
})

test('avisa si en Android está apagado el canal de algo encendido, y no si es de algo apagado', async () => {
  const { useProblemasAvisos } = await abrir({ recordatorio: true })
  const problemas = montarHook(useProblemasAvisos)
  android.canales.set('akogi_weekly', { id: 'akogi_weekly', name: 'x', importance: 0 })
  await volver()
  expect(problemas.actual()).toMatchObject({ bloqueado: false })
  android.canales.set('akogi_routine', { id: 'akogi_routine', name: 'x', importance: 0 })
  await volver()
  expect(problemas.actual()).toMatchObject({ bloqueado: true })
})

test('Android: sin permisos de alarma exacta y con un icono solo blanco', () => {
  const permisos = [...manifiesto.matchAll(/<uses-permission[^>]*>/g)].map(([p]) => p)
  expect(permisos.join()).not.toContain('USE_EXACT_ALARM')
  expect(permisos.find((p) => p.includes('SCHEDULE_EXACT_ALARM'))).toContain('tools:node="remove"') // lo trae el complemento
  expect(permisos.some((p) => p.includes('POST_NOTIFICATIONS'))).toBe(true)
  expect(new Set(icono.match(/#[0-9A-F]{6,8}/gi))).toEqual(new Set(['#FFFFFF']))
})

/* ---------- Al actualizar desde la 4.3 ---------- */

test('al actualizar retira los avisos y canales de antes, también con las notificaciones apagadas', async () => {
  for (const avisos of [true, false]) {
    for (const id of [1, 2, 3, 4, 5, 6, 7, 20, 30, 40, 46, 51, 58]) android.programados.set(id, {})
    for (const id of ['recordatorio', 'akogi-recordatorio', 'akogi-animo', 'akogi-racha', 'akogi-resumen']) android.canales.set(id, { id, name: id, importance: 4 })
    await abrir({ avisos, recordatorio: true })
    expect(ids()).toEqual(avisos ? [1001, 1002, 1003, 1004, 1005, 1006, 1007] : [])
    expect([...android.canales.keys()].sort()).toEqual(['akogi_comeback', 'akogi_routine', 'akogi_streak', 'akogi_weekly'])
  }
})

test('no toca las notificaciones de prueba del panel', async () => {
  android.programados.set(9990, {})
  const { cambiarAvisos } = await abrir(TODO)
  await cambiarAvisos(false)
  await reposo()
  expect(ids()).toEqual([9990])
})

/* ---------- Silencio al practicar ---------- */

/** Lo que aún sonaría hoy, en cualquier canal. */
const sonarianHoy = () => [...android.canales.keys()].flatMap(sonarian).filter((d) => d.startsWith(claveFecha()))

test('practicar calla enseguida lo de hoy, y cuenta la racha y la vuelta desde mañana', async () => {
  const { registrarSesion } = await abrir(TODO, practicadas('2026-03-08', '2026-03-09'))
  expect(ids()).toEqual([1001, 1002, 1003, 1004, 1005, 1006, 1007, 2001, 3001, 3003, 3007, 4001])
  android.llamadas = []
  registrarSesion('Acordes', 1)
  await reposo()
  expect(android.llamadas[0]).toBe('cancel') // antes que nada: quien acaba puede cerrar Akogi al momento
  expect(sonarianHoy()).toEqual([])
  expect(ids()).toEqual([1002, 1003, 1004, 1005, 1006, 1007, 2001, 3001, 3003, 3007, 4001])
  expect(sonarian('akogi_streak')).toEqual(['2026-03-11 21:00'])
  expect(sonarian('akogi_comeback')).toEqual(['2026-03-12 12:00', '2026-03-14 12:00', '2026-03-18 12:00'])
  expect(programados().find((n) => n.id === 2001)!.title + programados().find((n) => n.id === 2001)!.body).toMatch(/3 días/) // con la de hoy
})

test('una tarea de la rutina o un ejercicio del entrenador también callan lo de hoy', async () => {
  const quedan = [1002, 1003, 1004, 1005, 1006, 1007, 3001, 3003, 3007]
  const { alternarTarea, obtenerEstado } = await abrir({ ...TODO, avisoResumen: false }, practicadas('2026-03-09'))
  alternarTarea({ id: 'cambios', texto: 'Cambio de acordes', minutos: 5 })
  await reposo()
  expect(sonarianHoy()).toEqual([])
  expect(ids()).toEqual([...quedan, 2001].sort())
  expect(obtenerEstado().datos.sesiones.at(-1)!.origen).toBe('rutina')

  localStorage.removeItem('seis-cuerdas:practica')
  const { anotarIntento } = await abrir({ ...TODO, avisoResumen: false }, practicadas('2026-03-09'))
  expect(ids()).toContain(2001)
  anotarIntento('C-G', 60, 'regular')
  await reposo()
  expect(sonarianHoy()).toEqual([])
  expect(ids()).toEqual(quedan)
})

test('si Android falla al programar después de callar, lo de hoy sigue callado y se reintenta', async () => {
  const { registrarSesion } = await abrir(TODO, practicadas('2026-03-09'))
  android.fallaProgramar = true
  registrarSesion('Acordes', 10)
  await reposo()
  for (const id of [1001, 2001, 3001, 3003, 3007]) expect(ids()).not.toContain(id)
  android.fallaProgramar = false
  await volver()
  expect(sonarian('akogi_routine')[0]).toBe('2026-03-11 19:00')
})

test('si se borra la práctica de hoy, lo de hoy vuelve', async () => {
  const { borrarSesion, registrarSesion } = await abrir(TODO, practicadas('2026-03-09'))
  const antes = ids()
  const id = registrarSesion('Acordes', 10)
  await reposo()
  borrarSesion(id)
  await reposo()
  expect(ids()).toEqual(antes)
})

test('menos de un minuto no cuenta como práctica: lo de hoy se queda', async () => {
  const { registrarUso } = await abrir({ recordatorio: true })
  registrarUso('Afinador', Date.now() - 30_000, Date.now())
  await reposo()
  expect(sonarian('akogi_routine')[0]).toBe('2026-03-10 19:00')
})

/* ---------- Ventana de siete días ---------- */

test('al volver otro día se programan de nuevo los siete siguientes, sin repetidos', async () => {
  await abrir({ recordatorio: true, avisoVuelta: true })
  reloj(2026, 3, 12, 9)
  await volver()
  expect(sonarian('akogi_routine')).toEqual(Array.from({ length: 7 }, (_, n) => `${sumarDias('2026-03-12', n)} 19:00`))
  expect(sonarian('akogi_comeback')).toEqual(['2026-03-13 12:00', '2026-03-15 12:00', '2026-03-19 12:00'])
})

test('volver sin que cambie nada no molesta a Android', async () => {
  await abrir(TODO, practicadas('2026-03-09'))
  android.llamadas = []
  await volver()
  expect(android.llamadas).toEqual([])
})

test('cambiar la hora, los días o el modo se nota al momento', async () => {
  const { cambiarAjuste } = await abrir({ recordatorio: true }, practicadas('2026-03-09'))
  cambiarAjuste({ horaRecordatorio: '20:30', diasRecordatorio: [3, 4] })
  await reposo()
  expect(sonarian('akogi_routine')).toEqual(['2026-03-10 20:30', '2026-03-11 20:30'])
  cambiarAjuste({ modoRecordatorio: 'inteligente' }) // practicó ayer a las 18:00
  await reposo()
  expect(sonarian('akogi_routine')).toEqual(['2026-03-10 17:30', '2026-03-11 17:30'])
})

test('al apagarlas se cancela todo lo programado', async () => {
  const { cambiarAvisos } = await abrir(TODO, practicadas('2026-03-08', '2026-03-09'))
  expect(programados().length).toBeGreaterThan(10)
  await cambiarAvisos(false)
  await reposo()
  expect(programados()).toEqual([])
})

/* ---------- Mensajes ---------- */

test('la racha lleva sus días, también si es uno, y el resumen abre el perfil con lo practicado esta semana', async () => {
  await abrir(TODO, practicadas('2026-03-08', '2026-03-09')) // el 8 es domingo: semana anterior
  const deCanal = (canal: string) => programados().filter((n) => n.channelId === canal)
  expect(deCanal('akogi_streak')[0].title + deCanal('akogi_streak')[0].body).toMatch(/2 días/)
  expect(deCanal('akogi_streak')[0].extra).toMatchObject({ targetTab: 'rutina' })
  expect(deCanal('akogi_weekly')[0].body).toMatch(/1 día\b.*20\u00a0min/)
  expect(deCanal('akogi_weekly')[0].extra).toMatchObject({ targetTab: 'perfil' })
  localStorage.removeItem('seis-cuerdas:practica')
  await abrir(TODO, practicadas('2026-03-09'))
  expect(deCanal('akogi_streak')[0].title + deCanal('akogi_streak')[0].body).toMatch(/1 día\b/)
})

test('al cambiar de idioma cambian los textos ya programados y los nombres de los canales', async () => {
  const { cambiarIdioma } = await abrir(TODO, practicadas('2026-03-09'))
  const cuantos = programados().length
  for (const idioma of ['en', 'pt', 'ja'] as const) {
    const antes = programados().map((n) => n.title + n.body)
    android.canales.clear() // el simulado no renombra: así se ve con qué nombre se crean
    cambiarIdioma(idioma)
    await reposo()
    expect(programados()).toHaveLength(cuantos)
    programados().forEach((n, i) => expect(n.title + n.body).not.toBe(antes[i]))
    expect(android.canales.size).toBe(4)
  }
  for (const n of programados()) expect(n.title + n.body).toMatch(/[ぁ-んァ-ン一-龯]/)
  for (const { name } of android.canales.values()) expect(name).toMatch(/[ぁ-んァ-ン一-龯]/)
})

test('un mensaje solo cuenta como visto cuando ya sonó, y el siguiente es otro', async () => {
  await abrir({ recordatorio: true })
  const deHoy = () => programados().find((n) => n.id === 1001)!
  const primero = deHoy()
  await volver()
  expect(plantillas()?.recordatorio ?? []).toEqual([])
  expect(deHoy()).toEqual(primero) // volver a programar no gasta mensajes

  reloj(2026, 3, 11, 9) // sonó el del día 10
  await volver()
  expect(plantillas().recordatorio).toEqual(['recordatorio-0'])
  expect(deHoy().title + deHoy().body).not.toBe(primero.title + primero.body)

  await abrir({ recordatorio: true }) // y se recuerda al cerrar y abrir Akogi
  expect(plantillas().recordatorio).toEqual(['recordatorio-0'])
  expect(deHoy().title + deHoy().body).not.toBe(primero.title + primero.body)
})

test('lo que se calló al practicar no cuenta como visto', async () => {
  const { registrarSesion } = await abrir(TODO, practicadas('2026-03-09'))
  registrarSesion('Acordes', 10)
  await reposo()
  reloj(2026, 3, 10, 22)
  await volver()
  expect(plantillas()).toEqual({})
})

test('un historial estropeado no impide programar', async () => {
  for (const roto of ['{', '[]', 'null', '{"lastTemplateIds":{"recordatorio":7},"programadas":[null,{"at":"x"}]}']) {
    localStorage.setItem('seis-cuerdas:mensajes', roto)
    android.programados.clear()
    await abrir({ recordatorio: true })
    expect(programados(), roto).toHaveLength(7)
  }
})
