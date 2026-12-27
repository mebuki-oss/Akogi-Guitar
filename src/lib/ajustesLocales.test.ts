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
