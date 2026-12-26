import * as Tone from 'tone'
import { DrawClass } from 'tone/build/esm/core/util/Draw.js'
import { expect, test, vi } from 'vitest'
import { pararPulso } from './sonido'

/** Lo que Tone.Draw usa del contexto: la hora, y un `now()` que va 0,1 s por delante, como el de verdad. */
class Contexto {
  currentTime = 1
  transport = { stop: vi.fn().mockReturnThis(), cancel: vi.fn() }
  draw = new DrawClass({ context: this as unknown as Tone.Context })
  now = () => this.currentTime + 0.1
}

test.each([
  { caso: 'sonando, el pulso se pinta cuando se oye', detener: false, veces: 1 },
  { caso: 'al detener no queda ningún pulso por pintar', detener: true, veces: 0 },
])('$caso', async ({ detener, veces }) => {
  const contexto = new Contexto()
  Tone.setContext(contexto as unknown as Tone.BaseContext)
  const pintar = vi.fn()
  Tone.getDraw().schedule(pintar, contexto.currentTime + 0.05) // ya programado, pero aún no ha sonado
  if (detener) pararPulso()
  contexto.currentTime += 0.06
  await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
  expect(pintar).toHaveBeenCalledTimes(veces)
})
