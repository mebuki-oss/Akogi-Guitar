import { beforeEach, expect, test, vi } from 'vitest'

const CLAVE = 'seis-cuerdas:ajustes'
/** Como si se volviera a abrir Akogi. */
const abrir = async () => {
  vi.resetModules()
  return import('./ajustesLocales')
}
beforeEach(() => localStorage.clear())

test('quien ya usaba Akogi conserva sus ajustes, y lo nuevo empieza apagado', async () => {
  localStorage.setItem(CLAVE, JSON.stringify({ notacion: 'solfeo', a4: 442, escuchar: false }))
  expect((await abrir()).ajustesLocales()).toMatchObject({
    notacion: 'solfeo', a4: 442, escuchar: false, leftHanded: false, selectedTuning: 'standard', speedTrainerStep: 0,
  })
})

test('el modo zurdo, la afinación y la subida siguen ahí al volver a abrir', async () => {
  const nuevos = { leftHanded: true, selectedTuning: 'dropD', speedTrainerStep: 5 } as const
  ;(await abrir()).cambiarAjuste(nuevos)
  expect(JSON.parse(localStorage.getItem(CLAVE)!)).toMatchObject(nuevos)
  expect((await abrir()).ajustesLocales()).toMatchObject(nuevos)
})

test('un valor que no existe vuelve al inicial', async () => {
  localStorage.setItem(CLAVE, JSON.stringify({ leftHanded: 'si', selectedTuning: 'toString', speedTrainerStep: 50 }))
  expect((await abrir()).ajustesLocales()).toMatchObject({ leftHanded: false, selectedTuning: 'standard', speedTrainerStep: 0 })
})

test('quien empieza tiene las notificaciones encendidas, a hora fija y con el aviso de racha junto al recordatorio', async () => {
  expect((await abrir()).ajustesLocales()).toMatchObject({
    avisos: true, recordatorio: true, modoRecordatorio: 'fija', horaRecordatorio: '19:00', avisoRacha: true, horaRacha: '21:00', avisoVuelta: true, avisoResumen: false,
  })
})

test('las notificaciones solo están apagadas si quedó guardado así', async () => {
  for (const [guardado, avisos] of [[{ avisos: false }, false], [{ recordatorio: false }, false], [{ avisos: true }, true], [{ a4: 442 }, true]] as const) {
    localStorage.setItem(CLAVE, JSON.stringify(guardado))
    expect((await abrir()).ajustesLocales().avisos, JSON.stringify(guardado)).toBe(avisos)
  }
})

test('apagarlas se respeta al volver a abrir', async () => {
  ;(await abrir()).cambiarAjuste({ avisos: false })
  expect((await abrir()).ajustesLocales().avisos).toBe(false)
})

test('al actualizar, la racha se enciende solo si había recordatorio, y el ánimo apagado deja apagada la vuelta', async () => {
  const antes = { avisos: true, recordatorio: true, avisoAnimo: true, horaAnimo: '12:00', avisoRacha: false, horaRacha: '21:00' }
  localStorage.setItem(CLAVE, JSON.stringify(antes))
  expect((await abrir()).ajustesLocales()).toMatchObject({ avisos: true, avisoRacha: true, avisoVuelta: true })
  localStorage.setItem(CLAVE, JSON.stringify({ ...antes, recordatorio: false, avisoAnimo: false }))
  expect((await abrir()).ajustesLocales()).toMatchObject({ avisoRacha: false, avisoVuelta: false })
})

test('apagar la racha se respeta al volver a abrir', async () => {
  localStorage.setItem(CLAVE, JSON.stringify({ avisos: true, recordatorio: true, avisoRacha: false }))
  ;(await abrir()).cambiarAjuste({ avisoRacha: false, avisoVuelta: false, modoRecordatorio: 'inteligente' })
  expect((await abrir()).ajustesLocales()).toMatchObject({ avisoRacha: false, avisoVuelta: false, modoRecordatorio: 'inteligente' })
})

test('la hora de la racha se queda en la tarde o la noche, antes del silencio de las 22:00', async () => {
  for (const [guardada, vale] of [['23:30', '21:45'], ['22:00', '21:45'], ['08:00', '17:00'], ['20:15', '20:15'], ['25:00', '21:00']]) {
    localStorage.setItem(CLAVE, JSON.stringify({ horaRacha: guardada }))
    expect((await abrir()).ajustesLocales().horaRacha, guardada).toBe(vale)
  }
})
