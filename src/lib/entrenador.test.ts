import { expect, test } from 'vitest'
import type { Veredicto } from '../audio/escucha'
import { ajustarA, cambioDe, CAMINO, CIFRAS, companeroDe, consejoDe, esCambio, esPar, PAR_GRATIS, parDe, PROGRESIONES } from '../datos/cambios'
import {
  BPM_MAXIMO, BPM_META, BPM_MINIMO, cambiosDe, compasesDe, hechosHoy, masDificil, notaSegun, planDe, porMinuto, POR_DIA, PULSOS, resumirEscucha,
} from './entrenador'
import { sumarDias, type Intento, type Nota } from './practiceStore'

const HOY = '2026-03-10'
let reloj = 0
/** Un intento a mediodía, `dias` días después de hoy. */
const intento = (dias: number, par: string, bpm: number, nota: Nota): Intento => ({
  momento: new Date(2026, 2, 10 + dias, 12).getTime() + reloj++, par, bpm, nota,
})
const uno = (...intentos: Intento[]) => cambiosDe(intentos)[0]

test('un par es el mismo en los dos sentidos, y los inventados no valen', () => {
  expect(parDe('G', 'C')).toBe('C-G')
  expect(parDe('C', 'G')).toBe('C-G')
  for (const valido of ['C-G', 'C-Am', 'C♯m-B♭7']) expect(esPar(valido)).toBe(true)
  for (const falso of ['G-C', 'C-C', 'C', 'C-H', 'C-G-D', '', null, 7]) expect(esPar(falso)).toBe(false)
})

test('el camino para empezar no repite pares y todos existen', () => {
  expect(CAMINO.every(esPar)).toBe(true)
  expect(new Set(CAMINO).size).toBe(CAMINO.length)
})

test('el tempo sube si salió, se queda si fue regular y baja si costó', () => {
  expect(uno(intento(0, 'C-G', 60, 'bien'))).toMatchObject({ bpm: 64, mejor: 60 })
  expect(uno(intento(0, 'C-G', 60, 'regular'))).toMatchObject({ bpm: 60, mejor: 0 })
  expect(uno(intento(0, 'C-G', 60, 'mal'))).toMatchObject({ bpm: 54, mejor: 0 })
})

test('dos seguidos que salen suben el doble, y un tropiezo corta la serie', () => {
  expect(uno(intento(0, 'C-G', 60, 'bien'), intento(0, 'C-G', 64, 'bien'))).toMatchObject({ bpm: 72, mejor: 64 })
  expect(uno(intento(0, 'C-G', 60, 'bien'), intento(0, 'C-G', 64, 'regular'), intento(0, 'C-G', 64, 'bien')).bpm).toBe(68)
})

test('parte del tempo que se tocó de verdad, no del que proponía', () => {
  expect(uno(intento(0, 'C-G', 90, 'bien'), intento(0, 'C-G', 50, 'bien'))).toMatchObject({ bpm: 58, mejor: 90 })
})

test('el tempo nunca se sale de sus límites', () => {
  expect(uno(intento(0, 'C-G', 40, 'mal')).bpm).toBe(40)
  expect(uno(intento(0, 'C-G', 160, 'bien')).bpm).toBe(160)
})

test('el orden en que lleguen los intentos no cambia nada', () => {
  const lista = [intento(-2, 'C-G', 60, 'bien'), intento(-1, 'C-G', 64, 'mal'), intento(0, 'C-G', 58, 'bien')]
  expect(cambiosDe([...lista].reverse())).toEqual(cambiosDe(lista))
})

test('lo que aún se aprende vuelve mañana; lo dominado, cada vez más tarde', () => {
  expect(uno(intento(0, 'C-G', 60, 'bien'))).toMatchObject({ toca: '2026-03-11', dominado: false })
  const lista = [intento(0, 'C-G', BPM_META, 'bien')]
  expect(uno(...lista)).toMatchObject({ toca: '2026-03-13', dominado: true })
  lista.push(intento(0, 'C-G', BPM_META, 'bien')) // el mismo día no cuenta dos veces
  expect(uno(...lista).toca).toBe('2026-03-13')
  lista.push(intento(3, 'C-G', BPM_META, 'bien'))
  expect(uno(...lista).toca).toBe('2026-03-20')
  lista.push(intento(10, 'C-G', BPM_META, 'mal'))
  expect(uno(...lista)).toMatchObject({ toca: '2026-03-21', dominado: false })
})

test('el primer día propone tres cambios para empezar', () => {
  expect(planDe([], HOY)).toEqual(CAMINO.slice(0, 3))
})

test('quien ya probó el gratis tiene tres al desbloquear, y el gratis es uno de ellos', () => {
  const plan = planDe([intento(-1, PAR_GRATIS, 60, 'bien')], HOY)
  expect(plan).toHaveLength(3)
  expect(plan[0]).toBe(PAR_GRATIS)
})

test('el plan no cambia mientras se practica', () => {
  const antes = CAMINO.slice(0, 3).map((par) => intento(-1, par, 60, 'bien'))
  const plan = planDe(antes, HOY)
  expect(plan).toHaveLength(POR_DIA)
  const despues = [...antes, ...plan.map((par) => intento(0, par, 64, 'bien'))]
  expect(planDe(despues, HOY)).toEqual(plan)
  expect(hechosHoy(despues, HOY)).toEqual(new Set(plan))
})

test('lo que costó va primero', () => {
  const [a, b, c] = CAMINO
  const plan = planDe([intento(-1, a, 60, 'bien'), intento(-1, b, 60, 'regular'), intento(-1, c, 60, 'mal')], HOY)
  expect(plan.slice(0, 3)).toEqual([c, b, a])
})

test('con cuatro cambios a medio aprender no añade ninguno nuevo', () => {
  const cuatro = CAMINO.slice(0, POR_DIA)
  expect(new Set(planDe(cuatro.map((par) => intento(-1, par, 60, 'bien')), HOY))).toEqual(new Set(cuatro))
})

test('nunca pasa de cuatro, aunque se hayan elegido muchos', () => {
  expect(planDe(CAMINO.slice(0, 9).map((par) => intento(-1, par, 60, 'bien')), HOY)).toHaveLength(POR_DIA)
})

test('un cambio quitado desaparece y no se vuelve a proponer, hasta que se practica otra vez', () => {
  const [par] = CAMINO
  const lista = [intento(-2, par, 80, 'bien'), intento(0, par, 80, 'fuera')]
  expect(cambiosDe(lista)).toEqual([])
  expect(planDe(lista, HOY)).not.toContain(par)
  expect(planDe(lista, sumarDias(HOY, 5))).not.toContain(par)
  expect(hechosHoy(lista, HOY).size).toBe(0)
  lista.push(intento(1, par, 60, 'bien'))
  expect(uno(...lista)).toMatchObject({ bpm: 64, mejor: 60 }) // empieza de nuevo
})

test('cada cambio dura cuatro pulsos', () => expect(porMinuto(60)).toBe(15))

test.each([
  { par: ['C', 'Am'], caso: 'dedos que se quedan', consejo: { tipo: 'quietos', dedos: [1, 2] } },
  { par: ['E', 'Am'], caso: 'misma forma en otras cuerdas', consejo: { tipo: 'forma' } },
  { par: ['F', 'F♯'], caso: 'misma cejilla en otro traste', consejo: { tipo: 'forma' } },
  { par: ['D', 'E'], caso: 'dedo que se desliza', consejo: { tipo: 'deslizan', dedos: [1] } },
  { par: ['C', 'G'], caso: 'todos se levantan', consejo: { tipo: 'juntos' } },
])('consejo: $caso', ({ par: [a, b], consejo }) => {
  expect(consejoDe(parDe(a, b))).toEqual(consejo)
})

/** Un minuto a 60: 16 compases, alternando los dos acordes. `fallos` son los compases que no salieron. */
const minuto = (fallos: number[], como: Veredicto = 'otro') => Array.from({ length: 16 }, (_, n): Veredicto => (fallos.includes(n) ? como : 'bien'))

test('cuenta los acordes que salieron, por separado', () => {
  expect(resumirEscucha(minuto([1, 3, 5]), 16)).toEqual({ bien: 13, total: 16, porAcorde: [8, 5] })
})

test('propone la nota según lo que oyó', () => {
  const nota = (fallos: number) => notaSegun(resumirEscucha(minuto(Array.from({ length: fallos }, (_, i) => i)), 16)!)
  expect([0, 3, 4, 8, 9, 16].map(nota)).toEqual(['bien', 'bien', 'regular', 'regular', 'mal', 'mal'])
})

test('si casi no se oyó la guitarra, no propone nada', () => {
  expect(resumirEscucha(minuto(Array.from({ length: 11 }, (_, i) => i), 'nada'), 16)).toBeNull()
  expect(resumirEscucha([], 16)).toBeNull()
  expect(resumirEscucha(minuto([]).slice(0, 9), 16)).toBeNull() // el micrófono se cortó a mitad
})

test('un compás suelto que no se pudo juzgar no estropea el minuto', () => {
  const lista = minuto([])
  delete lista[4]
  expect(resumirEscucha(lista, 16)).toEqual({ bien: 15, total: 16, porAcorde: [7, 8] })
})

test('señala el acorde que más cuesta solo si hay diferencia', () => {
  expect(masDificil({ bien: 13, total: 16, porAcorde: [8, 5] })).toBe(1)
  expect(masDificil({ bien: 12, total: 16, porAcorde: [5, 7] })).toBe(0)
  expect(masDificil({ bien: 13, total: 16, porAcorde: [7, 6] })).toBeNull()
})

test('cada acorde tiene con quién practicarse', () => {
  expect(companeroDe('Em')).toBe('Am')
  for (const cifra of CIFRAS) expect(esPar(parDe(cifra, companeroDe(cifra)))).toBe(true)
})

test('una progresión guarda su orden, y no puede repetir el mismo acorde dos veces seguidas', () => {
  expect(cambioDe(['G', 'C'])).toBe('C-G')
  expect(cambioDe(['G', 'D', 'Em', 'C'])).toBe('G-D-Em-C')
  for (const valida of [...PROGRESIONES, 'C-G', 'G-C-D', 'C-G-C-F']) expect(esCambio(valida)).toBe(true)
  // Tras el último vuelve el primero: «C-F-C» tendría dos Do seguidos.
  for (const falsa of ['G-C', 'C-F-C', 'C-C-G', 'C-G-H', 'C-G-D-A-E', 'C', '', null]) expect(esCambio(falsa)).toBe(false)
})

test('al pedir más o menos acordes se conservan los que ya estaban', () => {
  expect(ajustarA(['C', 'G'], 4)).toEqual(['C', 'G', 'Am', 'F'])
  expect(ajustarA(['G', 'D', 'Em', 'C'], 2)).toEqual(['G', 'D'])
  for (const cifra of CIFRAS) for (const n of [3, 4]) expect(esCambio(cambioDe(ajustarA([cifra, companeroDe(cifra)], n)))).toBe(true)
})

test('en una progresión todos los acordes suenan las mismas veces, en alrededor de un minuto', () => {
  for (const cuantos of [2, 3, 4]) for (let bpm = BPM_MINIMO; bpm <= BPM_MAXIMO; bpm++) {
    const compases = compasesDe(bpm, cuantos)
    expect(compases % cuantos).toBe(0)
    expect(Math.abs((compases * PULSOS * 60) / bpm - 60)).toBeLessThanOrEqual(15)
  }
})

test('una progresión se practica, se repasa y se quita como cualquier cambio', () => {
  const [progresion] = PROGRESIONES
  const lista = [intento(-1, progresion, 60, 'bien')]
  expect(uno(...lista)).toMatchObject({ par: progresion, bpm: 64 })
  expect(planDe(lista, HOY)[0]).toBe(progresion)
  expect(cambiosDe([...lista, intento(0, progresion, 64, 'fuera')])).toEqual([])
  expect(consejoDe(progresion)).toEqual({ tipo: 'progresion' })
})

test('con la subida automática el tempo sube lo elegido, y solo si salió', () => {
  const con = (salto: number, ...notas: Nota[]) => uno(...notas.map((nota) => ({ ...intento(0, 'C-G', 60, nota), salto }))).bpm
  expect(con(2, 'bien')).toBe(62)
  expect(con(5, 'bien', 'bien')).toBe(65) // sin el doble de dos seguidos
  expect(con(5, 'regular')).toBe(60)
  expect(con(5, 'mal')).toBe(54)
})

test('en una progresión también cuenta cada acorde y señala el que más cuesta', () => {
  const oido = resumirEscucha(minuto([2, 6, 10]), 16, 4)!
  expect(oido).toEqual({ bien: 13, total: 16, porAcorde: [4, 4, 1, 4] })
  expect(masDificil(oido)).toBe(2)
})
