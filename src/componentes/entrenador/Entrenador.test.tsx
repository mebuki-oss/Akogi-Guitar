import { MotionGlobalConfig } from 'motion/react'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Veredicto } from '../../audio/escucha'
import { CIFRAS, parDe } from '../../datos/cambios'
import { cambiarIdioma } from '../../i18n'
import { cambiarAjuste } from '../../lib/ajustesLocales'
import { simularCompra } from '../../lib/compras'
import { anotarIntento, aplicarProgreso, obtenerEstado } from '../../lib/practiceStore'
import { Elegir } from './Elegir'
import { BotonPracticar, PracticarCambio } from './Entrenador'

/** El sonido y el micrófono no existen aquí: cada minuto se da por acabado a mano, con lo que se habría oído. */
const minuto = vi.hoisted(() => ({ empezar: vi.fn(async (_tempo?: number) => {}), acabar: () => {}, compases: [] as Veredicto[] }))
vi.mock('../../hooks/useEjercicio', () => ({
  useEjercicio: ({ alAcabar }: { alAcabar: () => void }) => {
    minuto.acabar = alAcabar
    return { estado: { fase: 'quieto' }, empezar: minuto.empezar, parar: () => {} }
  },
}))
const nada = vi.hoisted(() => ({ encender: async () => 'lista', apagar: () => {} }))
vi.mock('../../hooks/useEscucha', () => ({ useEscucha: () => ({ estado: 'apagado', error: null, compases: minuto.compases, nivel: 0, suena: false, ...nada }) }))
vi.hoisted(() => Reflect.deleteProperty(Element.prototype, 'animate')) // como en App.test.tsx

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
MotionGlobalConfig.skipAnimations = true

let raiz: Root
let caja: HTMLElement
beforeEach(() => {
  vi.clearAllMocks()
  minuto.compases = []
  cambiarIdioma('es')
  cambiarAjuste({ notacion: 'cifrado', escuchar: true, speedTrainerStep: 0 })
  aplicarProgreso({ ...obtenerEstado().datos, sesiones: [], intentos: [] })
  caja = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caja)
})
afterEach(() => {
  act(() => { raiz.unmount(); simularCompra(false) })
  caja.remove()
})
const poner = (que: ReactNode) => act(() => raiz.render(que))
const boton = (texto: string | RegExp) =>
  [...caja.querySelectorAll('button')].find((b) => (typeof texto === 'string' ? b.textContent === texto : texto.test(b.textContent!)))!
const tocar = (texto: string | RegExp) => act(async () => boton(texto).click())

/** Elige dos acordes en la pantalla y toca «Practicar». Devuelve qué pasó. */
function elegir(completo: boolean) {
  const alPracticar = vi.fn()
  const alBloqueo = vi.fn()
  return {
    probar: (con: string, otro: string) => {
      alPracticar.mockClear()
      alBloqueo.mockClear()
      poner(<Elegir key={`${con} ${otro}`} con={con} completo={completo} alPracticar={alPracticar} alBloqueo={alBloqueo} />)
      const [nota, sufijo] = [otro.replace(/m$|7$/, ''), /(m|7)?$/.exec(otro)![0]]
      act(() => boton(nota).click())
      act(() => boton({ '': 'Mayor', m: 'Menor', 7: 'Séptima' }[sufijo]!).click())
      act(() => boton(/Practicar/).click())
      return alPracticar.mock.lastCall?.[0] ?? (alBloqueo.mock.calls.length ? 'bloqueado' : 'nada')
    },
    alPracticar, alBloqueo,
  }
}

test('gratis, de los 630 pares solo se abre C – G', () => {
  const { probar } = elegir(false)
  const abiertos: string[] = []
  CIFRAS.forEach((a, i) => CIFRAS.slice(i + 1).forEach((b) => {
    const salio = probar(a, b)
    if (salio !== 'bloqueado') abiertos.push(salio)
  }))
  expect(abiertos).toEqual(['C-G'])
}, 60_000)

test('con PRO se abre cada uno de los 36 acordes', () => {
  const { probar } = elegir(true)
  for (const b of CIFRAS.slice(1)) expect(probar('C', b)).toBe(parDe('C', b))
})

test.each([['G – D – Em – C', 'G-D-Em-C'], ['Am – F – C – G', 'Am-F-C-G']])('la progresión %s pide PRO, y con PRO se practica', (nombre, par) => {
  for (const completo of [false, true]) {
    const { alBloqueo, alPracticar } = elegir(completo)
    poner(<Elegir key={String(completo)} completo={completo} alPracticar={alPracticar} alBloqueo={alBloqueo} />)
    act(() => boton(new RegExp(`^${nombre.replace(/ /g, '\\s')}$`)).click())
    act(() => boton(/Practicar/).click())
    expect(alPracticar.mock.calls).toEqual(completo ? [[par]] : [])
    expect(alBloqueo).toHaveBeenCalledTimes(completo ? 0 : 1)
  }
})

test('una progresión propia de tres o cuatro acordes pide PRO, y con PRO se practica', () => {
  for (const [cuantos, par] of [['3 acordes', 'C-Am-G'], ['4 acordes', 'C-Am-G-F']])
    for (const completo of [false, true]) {
      const { alBloqueo, alPracticar } = elegir(completo)
      poner(<Elegir key={cuantos + completo} completo={completo} alPracticar={alPracticar} alBloqueo={alBloqueo} />)
      act(() => boton(cuantos).click())
      act(() => boton(/Practicar/).click())
      expect(alPracticar.mock.calls).toEqual(completo ? [[par]] : [])
      expect(alBloqueo).toHaveBeenCalledTimes(completo ? 0 : 1)
    }
})

test('gratis, desde la pestaña Acordes el candado abre la oferta y no empieza nada', async () => {
  poner(<BotonPracticar cifra="F♯m" />)
  await tocar(/Practicar/)
  await tocar(/Practicar .*F♯m/)
  expect(caja.textContent).toContain('Akogi PRO')
  expect(caja.querySelectorAll('dialog')).toHaveLength(2)
  expect(minuto.empezar).not.toHaveBeenCalled()
})

/** Practica C – G con PRO desde `bpm`, con todos los minutos limpios, hasta que deja de subir solo. */
async function subirDesde(bpm: number, salto: 2 | 5, dominado = true) {
  simularCompra(true)
  cambiarAjuste({ speedTrainerStep: salto })
  if (dominado) anotarIntento('C-G', 100, 'bien')
  anotarIntento('C-G', bpm, 'regular')
  poner(<PracticarCambio par="C-G" alCerrar={() => {}} />)
  await tocar('Empezar un minuto')
  const tempos = [minuto.empezar.mock.lastCall![0]]
  for (let vuelta = 0; vuelta < 80; vuelta++) {
    const antes = minuto.empezar.mock.calls.length
    minuto.compases = Array(80).fill('bien')
    await act(async () => minuto.acabar())
    if (minuto.empezar.mock.calls.length === antes) break
    tempos.push(minuto.empezar.mock.lastCall![0])
  }
  return tempos
}

test.each([
  { salto: 5 as const, desde: 140, tempos: [140, 145, 150, 155, 160] },
  { salto: 5 as const, desde: 153, tempos: [153, 158, 160] },
  { salto: 2 as const, desde: 155, tempos: [155, 157, 159, 160] },
  { salto: 5 as const, desde: 160, tempos: [160] },
])('+$salto desde $desde BPM: sube tras cada minuto limpio y nunca pasa de 160', async ({ salto, desde, tempos }) => {
  expect(await subirDesde(desde, salto)).toEqual(tempos)
  expect(Math.max(...obtenerEstado().datos.intentos.map((i) => i.bpm))).toBeLessThanOrEqual(160)
})

test('la primera vez que se domina un cambio se para a celebrarlo, aunque la subida esté encendida', async () => {
  expect(await subirDesde(90, 5, false)).toEqual([90, 95, 100])
  expect(caja.textContent).toMatch(/Volverá dentro de \d+ días/)
})
