import { afterEach, beforeEach, expect, test, vi } from 'vitest'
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
  schedule: { at?: Date; on?: { weekday: number; hour: number; minute: number; second: number }; allowWhileIdle: boolean }
}
const android = vi.hoisted(() => ({
  programados: new Map<number, unknown>(),
  canales: new Map<string, { id: string; name: string; importance: number }>(),
  permiso: 'granted',
  alPedir: 'granted',
  exacta: 'granted',
  bateriaLibre: true,
  peticiones: 0,
  fallaProgramar: false,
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
    checkExactNotificationSetting: async () => ({ exact_alarm: android.exacta }),
    createChannel: async (c: { id: string; name: string; importance: number }) => void android.canales.set(c.id, android.canales.get(c.id) ?? c),
    deleteChannel: async ({ id }: { id: string }) => void android.canales.delete(id),
    listChannels: async () => ({ channels: [...android.canales.values()] }),
    cancel: async ({ notifications }: { notifications: { id: number }[] }) => {
      if (!notifications.length) throw new Error('Must provide notifications array')
      notifications.forEach(({ id }) => android.programados.delete(id))
    },
    schedule: async ({ notifications }: { notifications: Aviso[] }) => {
      if (android.fallaProgramar) throw new Error('fallo nativo')
      notifications.forEach((n) => android.programados.set(n.id, structuredClone(n)))
    },
  },
}))

const programados = () => [...android.programados.values()] as Aviso[]
/** Lo que sonaría sin volver a abrir Akogi: `at` suena una vez, y `on` se repite cada semana. */
function sonarian(canal: string, dias: number) {
  const ahora = Date.now()
  const fin = ahora + dias * 86_400_000
  const horas: number[] = []
  for (const { channelId, schedule: { at, on } } of programados()) {
    if (channelId !== canal) continue
    if (at) horas.push(at.getTime())
    if (on)
      for (let n = 0; n <= dias; n++) {
        const d = new Date(ahora)
        d.setDate(d.getDate() + n)
        d.setHours(on.hour, on.minute, on.second, 0)
        if (d.getDay() + 1 === on.weekday && d.getTime() > ahora) horas.push(d.getTime())
      }
  }
  return horas.filter((h) => h > ahora && h <= fin).sort((a, b) => a - b).map((h) => {
    const d = new Date(h)
    return `${claveFecha(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  })
}

const reloj = (a: number, mes: number, d: number, h: number, m = 0) => vi.setSystemTime(new Date(a, mes - 1, d, h, m))
const reposo = async () => {
  await vi.dynamicImportSettled()
  await new Promise((listo) => setTimeout(listo, 5))
}
const practicadas = (...fechas: string[]): Sesion[] =>
  fechas.map((fecha) => ({ id: fecha, fecha, momento: 1, categoria: 'Acordes', minutos: 20, nota: '', origen: 'manual' }))

/** Lo que cada apertura deja oyendo en el documento: se retira antes de la siguiente, como al cerrar la aplicación. */
const oyendo: Parameters<typeof document.removeEventListener>[] = []
const cerrar = () => oyendo.splice(0).forEach((o) => document.removeEventListener(...o))

/** Abre Akogi con estos ajustes y estas sesiones, como al arrancar la aplicación. */
async function abrir(ajustes: Partial<AjustesLocales> = {}, sesiones: Sesion[] = []) {
  localStorage.setItem('seis-cuerdas:ajustes', JSON.stringify({ avisos: true, recordatorio: false, avisoAnimo: false, ...ajustes }))
  if (sesiones.length) localStorage.setItem('seis-cuerdas:practica', JSON.stringify({ version: 2, rutina: [], sesiones }))
  cerrar()
  const oir = vi.spyOn(document, 'addEventListener')
  vi.resetModules()
  const avisos = await import('./avisos')
  const practica = await import('./practiceStore')
  const { cambiarAjuste } = await import('./ajustesLocales')
  const { cambiarIdioma } = await import('../i18n')
  avisos.vigilarAvisos()
  oyendo.push(...(oir.mock.calls as typeof oyendo))
  oir.mockRestore()
  await reposo()
  return { ...avisos, ...practica, cambiarAjuste, cambiarIdioma }
}

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('seis-cuerdas:idioma', 'es')
  android.programados.clear()
  android.canales.clear()
  Object.assign(android, { permiso: 'granted', alPedir: 'granted', exacta: 'granted', bateriaLibre: true, peticiones: 0, fallaProgramar: false })
  // Martes 10 de marzo de 2026, 17:00.
  vi.useFakeTimers({ now: new Date(2026, 2, 10, 17), toFake: ['Date'] })
})
afterEach(() => {
  cerrar()
  vi.useRealTimers()
})

test('sin activarlas no se programa nada ni se pide el permiso', async () => {
  await abrir({ avisos: false, recordatorio: true, avisoAnimo: true, avisoRacha: true, avisoResumen: true }, practicadas('2026-03-09', '2026-03-10'))
  expect(programados()).toEqual([])
  expect(android.peticiones).toBe(0)
})

test('al activarlas pide el permiso y programa el recordatorio en su canal, con su icono', async () => {
  android.permiso = 'prompt'
  const { cambiarAvisos } = await abrir({ avisos: false, recordatorio: true })
  await cambiarAvisos(true)
  await reposo()
  expect(android.peticiones).toBe(1)
  expect(programados()).toHaveLength(7)
  for (const aviso of programados())
    expect(aviso).toMatchObject({
      channelId: 'akogi-recordatorio', smallIcon: 'ic_recordatorio', isExactNotification: true,
      title: '¿Un ratito de guitarra?', body: 'Tu guitarra te espera. Cinco minutos bastan.',
      schedule: { on: { hour: 19, minute: 0, second: 0 }, allowWhileIdle: true },
    })
  expect(sonarian('akogi-recordatorio', 3)).toEqual(['2026-03-10 19:00', '2026-03-11 19:00', '2026-03-12 19:00'])
  expect(android.canales.get('akogi-recordatorio')).toMatchObject({ importance: 4 })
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
  document.dispatchEvent(new Event('visibilitychange'))
  await reposo()
  expect(programados()).toHaveLength(7)
  expect(problemas.actual()).toMatchObject({ bloqueado: false })
})

test('sin permiso de hora exacta programa igual, sin pedirla', async () => {
  android.exacta = 'denied'
  await abrir({ recordatorio: true })
  expect(programados()).toHaveLength(7)
  expect(programados().some((n) => n.isExactNotification)).toBe(false)
})

test('después de practicar calla el recordatorio de hoy y deja el de los demás días', async () => {
  const { registrarSesion } = await abrir({ recordatorio: true })
  expect(sonarian('akogi-recordatorio', 1)).toEqual(['2026-03-10 19:00'])
  registrarSesion('Acordes', 10)
  await reposo()
  expect(sonarian('akogi-recordatorio', 7)).toEqual([
    '2026-03-11 19:00', '2026-03-12 19:00', '2026-03-13 19:00', '2026-03-14 19:00', '2026-03-15 19:00', '2026-03-16 19:00',
  ])
})

test('si se borra la práctica de hoy, el recordatorio de hoy vuelve', async () => {
  const { borrarSesion, registrarSesion } = await abrir({ recordatorio: true })
  const id = registrarSesion('Acordes', 10)
  await reposo()
  borrarSesion(id)
  await reposo()
  expect(sonarian('akogi-recordatorio', 1)).toEqual(['2026-03-10 19:00'])
})

test('menos de un minuto no cuenta como práctica: el recordatorio de hoy se queda', async () => {
  const { registrarUso } = await abrir({ recordatorio: true })
  registrarUso('Afinador', Date.now() - 30_000, Date.now())
  await reposo()
  expect(sonarian('akogi-recordatorio', 1)).toEqual(['2026-03-10 19:00'])
})

test('callar el de hoy no apaga ese día las semanas siguientes, aunque no se vuelva a abrir Akogi', async () => {
  const { registrarSesion } = await abrir({ recordatorio: true, diasRecordatorio: [3] }) // solo los martes
  registrarSesion('Acordes', 10)
  await reposo()
  expect(sonarian('akogi-recordatorio', 29)).toEqual(['2026-03-17 19:00', '2026-03-24 19:00', '2026-03-31 19:00', '2026-04-07 19:00'])
})

test('practicar después de la hora del recordatorio no cambia los siguientes', async () => {
  reloj(2026, 3, 10, 20)
  const { registrarSesion } = await abrir({ recordatorio: true, diasRecordatorio: [3] })
  registrarSesion('Acordes', 10)
  await reposo()
  expect(sonarian('akogi-recordatorio', 28)).toEqual(['2026-03-17 19:00', '2026-03-24 19:00', '2026-03-31 19:00', '2026-04-07 19:00'])
})

test('al volver otro día no quedan recordatorios repetidos', async () => {
  const { registrarSesion } = await abrir({ recordatorio: true, diasRecordatorio: [3] })
  registrarSesion('Acordes', 10)
  await reposo()
  reloj(2026, 3, 11, 9)
  document.dispatchEvent(new Event('visibilitychange'))
  await reposo()
  expect(programados()).toHaveLength(1)
  expect(sonarian('akogi-recordatorio', 14)).toEqual(['2026-03-17 19:00', '2026-03-24 19:00'])
})

test('callar el de hoy funciona en Nochevieja y al final de febrero', async () => {
  reloj(2026, 12, 31, 17)
  const { registrarSesion } = await abrir({ recordatorio: true })
  registrarSesion('Acordes', 10)
  await reposo()
  expect(sonarian('akogi-recordatorio', 2)).toEqual(['2027-01-01 19:00'])

  localStorage.removeItem('seis-cuerdas:practica')
  reloj(2028, 2, 28, 17)
  const bisiesto = await abrir({ recordatorio: true })
  bisiesto.registrarSesion('Acordes', 10)
  await reposo()
  expect(sonarian('akogi-recordatorio', 2)).toEqual(['2028-02-29 19:00'])
})

test('la racha en peligro avisa hoy si no se ha practicado, y pasa a mañana al practicar', async () => {
  const { registrarSesion } = await abrir({ avisoRacha: true }, practicadas('2026-03-07', '2026-03-08', '2026-03-09'))
  expect(sonarian('akogi-racha', 5)).toEqual(['2026-03-10 21:00'])
  expect(programados()[0].title).toBe('Tu racha de 3 días está en juego')
  registrarSesion('Acordes', 10)
  await reposo()
  expect(sonarian('akogi-racha', 5)).toEqual(['2026-03-11 21:00'])
  expect(programados()[0].title).toBe('Tu racha de 4 días está en juego')
})

test('con una racha de un día, o ya perdida, no hay aviso de racha', async () => {
  await abrir({ avisoRacha: true }, practicadas('2026-03-09'))
  expect(programados()).toEqual([])
  await abrir({ avisoRacha: true }, practicadas('2026-03-06', '2026-03-07', '2026-03-08'))
  expect(programados()).toEqual([])
})

test('una hora que ya pasó hoy no se programa: Android la haría sonar al instante', async () => {
  reloj(2026, 3, 10, 22)
  await abrir({ avisoRacha: true, avisoAnimo: true }, practicadas('2026-03-08', '2026-03-09'))
  for (const { schedule } of programados()) expect(schedule.at!.getTime()).toBeGreaterThan(Date.now())
  expect(sonarian('akogi-racha', 5)).toEqual([])
})

test('el mensaje de ánimo sale una vez al día durante siete días', async () => {
  reloj(2026, 3, 10, 9)
  await abrir({ avisoAnimo: true })
  expect(sonarian('akogi-animo', 30)).toEqual(Array.from({ length: 7 }, (_, n) => `${sumarDias('2026-03-10', n)} 12:00`))
})

test('si el mensaje de ánimo de hoy ya salió, cambiar la hora no trae otro hoy', async () => {
  reloj(2026, 3, 10, 9)
  const { cambiarAjuste } = await abrir({ avisoAnimo: true })
  reloj(2026, 3, 10, 13)
  cambiarAjuste({ horaAnimo: '20:00' })
  await reposo()
  expect(sonarian('akogi-animo', 1.5)).toEqual(['2026-03-11 20:00'])
})

test('el resumen sale el domingo a las 18:00 con lo practicado esta semana', async () => {
  await abrir({ avisoResumen: true }, practicadas('2026-03-08', '2026-03-09', '2026-03-10')) // el 8 es domingo: semana anterior
  expect(sonarian('akogi-resumen', 14)).toEqual(['2026-03-15 18:00'])
  expect(programados()[0]).toMatchObject({ title: 'Tu semana con la guitarra', body: 'Practicaste 2 días: 40\u00a0min en total.', isExactNotification: false })
})

test('al apagarlas se cancela todo lo programado', async () => {
  const { cambiarAvisos, registrarSesion } = await abrir(
    { recordatorio: true, avisoAnimo: true, avisoRacha: true, avisoResumen: true }, practicadas('2026-03-08', '2026-03-09'))
  registrarSesion('Acordes', 10)
  await reposo()
  expect(programados().length).toBeGreaterThan(10)
  await cambiarAvisos(false)
  await reposo()
  expect(programados()).toEqual([])
})

test('al cambiar de idioma cambian los textos ya programados', async () => {
  const { cambiarIdioma } = await abrir({ recordatorio: true })
  const antes = programados()[0].title
  cambiarIdioma('ja')
  await reposo()
  expect(programados()).toHaveLength(7)
  expect(programados()[0].title).not.toBe(antes)
  expect(programados()[0].title).toMatch(/[ぁ-んァ-ン一-龯]/)
})

test('si Android falla al programar, el siguiente cambio lo vuelve a intentar', async () => {
  android.fallaProgramar = true
  const { registrarSesion } = await abrir({ recordatorio: true })
  expect(programados()).toEqual([])
  android.fallaProgramar = false
  registrarSesion('Acordes', 10)
  await reposo()
  expect(sonarian('akogi-recordatorio', 3)).toEqual(['2026-03-11 19:00', '2026-03-12 19:00'])
})
