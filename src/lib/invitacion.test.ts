import { beforeEach, expect, test, vi } from 'vitest'

let compra = { completo: false, precio: '3,99 US$' as string | null, pendiente: false }
vi.mock('./compras', () => ({ estadoCompra: () => compra }))

const CLAVE = 'akogi_invitacion'
const DIA = 864e5
const HOY = new Date('2026-12-26T18:00').getTime()
/** Vuelve a leer lo guardado, como al abrir la aplicación. */
const abrir = () => {
  vi.resetModules()
  return import('./invitacion')
}
const guardar = (desde: string, ultima = 0) => localStorage.setItem(CLAVE, JSON.stringify({ desde, ultima }))

beforeEach(() => {
  localStorage.clear()
  compra = { completo: false, precio: '3,99 US$', pendiente: false }
  vi.useFakeTimers({ now: HOY })
  return () => vi.useRealTimers()
})

test('el primer día no invita al abrir; al día siguiente, sí', async () => {
  const { puedeInvitar } = await abrir()
  expect(puedeInvitar('abrir')).toBe(false)
  expect((await abrir()).puedeInvitar('abrir')).toBe(false)
  vi.setSystemTime(HOY + DIA)
  expect((await abrir()).puedeInvitar('abrir')).toBe(true)
})

test('al terminar de afinar puede invitar desde el primer día', async () => {
  expect((await abrir()).puedeInvitar('afinado')).toBe(true)
})

test('tras una invitación descansa: 3 días la del afinador y 5 la de abrir', async () => {
  guardar('2026-12-01')
  const { anotarInvitacion } = await abrir()
  anotarInvitacion()
  const { puedeInvitar } = await abrir()
  const alCabo = (dias: number) => {
    vi.setSystemTime(HOY + dias * DIA)
    return [puedeInvitar('afinado'), puedeInvitar('abrir')]
  }
  expect(alCabo(0)).toEqual([false, false])
  expect(alCabo(2.9)).toEqual([false, false])
  expect(alCabo(3)).toEqual([true, false])
  expect(alCabo(4.9)).toEqual([true, false])
  expect(alCabo(5)).toEqual([true, true])
})

test('no invita a quien ya lo tiene, a quien ha pagado y espera, ni si Google Play no lo vende ahora', async () => {
  guardar('2026-12-01')
  const { puedeInvitar } = await abrir()
  const casos = [{ completo: true }, { pendiente: true }, { precio: null }]
  for (const caso of casos) {
    compra = { completo: false, precio: '3,99 US$', pendiente: false, ...caso }
    expect(puedeInvitar('afinado') || puedeInvitar('abrir'), JSON.stringify(caso)).toBe(false)
  }
})

test('con la hora del teléfono adelantada al invitar, no se queda callada para siempre', async () => {
  guardar('2026-12-01', HOY + 400 * DIA)
  expect((await abrir()).puedeInvitar('abrir')).toBe(true)
})

test('si no puede recordarlo, no invita', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('bloqueado') })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('bloqueado') })
  const { anotarInvitacion, puedeInvitar } = await abrir()
  anotarInvitacion()
  expect(puedeInvitar('afinado')).toBe(false)
  vi.restoreAllMocks()
})

test('un dato estropeado cuenta como primer día', async () => {
  localStorage.setItem(CLAVE, '{"desde":7}')
  expect((await abrir()).puedeInvitar('abrir')).toBe(false)
  vi.setSystemTime(HOY + DIA)
  expect((await abrir()).puedeInvitar('abrir')).toBe(true)
})

test('no parece un dato de práctica: quien llega nuevo sigue viendo la bienvenida', async () => {
  await abrir()
  expect(Object.keys(localStorage).filter((c) => c.startsWith('seis-cuerdas:'))).toEqual([])
})
