/** Reglas del entrenador de cambios: a qué tempo toca cada uno y cuáles practicar hoy. Todo sale de repasar los intentos en orden. */
import type { Veredicto } from '../audio/escucha'
import { CAMINO } from '../datos/cambios'
import { claveFecha, sumarDias, type Intento, type Nota } from './practiceStore'

export const BPM_INICIAL = 60
export const BPM_MINIMO = 40
export const BPM_MAXIMO = 160
/** A este tempo un cambio ya sirve para casi cualquier canción: se da por dominado. */
export const BPM_META = 100
/** Cambios al día: unos cinco minutos. */
export const POR_DIA = 4
/** Pulsos que dura cada acorde. */
export const PULSOS = 4
const SUBIR = 4
const BAJAR = 6
/** Días que tarda en volver un cambio dominado, más cada vez que sale. */
const REPASOS = [3, 7, 14, 30]

export interface Cambio {
  par: string
  /** Tempo que toca la próxima vez. */
  bpm: number
  /** El más alto al que salió bien; 0 si ninguno. */
  mejor: number
  dominado: boolean
  /** Día en que vuelve a tocar. */
  toca: string
  /** Cómo fue la última vez. */
  ultima: Nota
  intentos: Intento[]
}

export const limitarBpm = (bpm: number) => Math.min(BPM_MAXIMO, Math.max(BPM_MINIMO, Math.round(bpm)))
export const porMinuto = (bpm: number) => Math.round(bpm / PULSOS)
/**
 * Compases de un ejercicio con `cuantos` acordes: alrededor de un minuto, y los mismos para cada uno.
 * Con el compás de entrada pasa siempre del minuto, que es lo que hace falta para que el día cuente en la racha.
 */
export function compasesDe(bpm: number, cuantos = 2) {
  const compases = cuantos * Math.round(bpm / PULSOS / cuantos)
  return ((compases + 1) * PULSOS * 60) / bpm > 60 ? compases : compases + cuantos
}
const fechaDe = (i: Intento) => claveFecha(new Date(i.momento))

function seguir(previo: (Cambio & { repasos: number }) | undefined, intento: Intento) {
  const { par, bpm, nota } = intento
  const fecha = fechaDe(intento)
  const anterior = previo?.intentos.at(-1)
  let repasos = previo?.repasos ?? 0
  if (nota === 'mal') repasos = 0
  else if (nota === 'bien' && bpm >= BPM_META) {
    // Repetirlo el mismo día no lo aleja más.
    const yaHoy = previo?.intentos.some((i) => i.nota === 'bien' && i.bpm >= BPM_META && fechaDe(i) === fecha)
    if (!yaHoy || !repasos) repasos++
  }
  const salto = nota === 'bien' ? (intento.salto ?? SUBIR * (anterior?.nota === 'bien' ? 2 : 1)) : nota === 'mal' ? -BAJAR : 0
  return {
    par,
    bpm: limitarBpm(bpm + salto),
    mejor: nota === 'bien' ? Math.max(previo?.mejor ?? 0, bpm) : (previo?.mejor ?? 0),
    dominado: repasos > 0,
    toca: sumarDias(fecha, nota === 'bien' && repasos ? REPASOS[Math.min(repasos, REPASOS.length) - 1] : 1),
    ultima: nota,
    intentos: [...(previo?.intentos ?? []), intento],
    repasos,
  }
}

const enOrden = (intentos: Intento[]) => [...intentos].sort((a, b) => a.momento - b.momento)

/** Estado de cada cambio que se está practicando. Los quitados no salen. */
export function cambiosDe(intentos: Intento[]): Cambio[] {
  const porPar = new Map<string, ReturnType<typeof seguir>>()
  for (const intento of enOrden(intentos)) {
    if (intento.nota === 'fuera') porPar.delete(intento.par)
    else porPar.set(intento.par, seguir(porPar.get(intento.par), intento))
  }
  return [...porPar.values()]
}

const quitadosDe = (intentos: Intento[]) => {
  const ultimas = new Map(enOrden(intentos).map((i) => [i.par, i.nota]))
  return new Set([...ultimas].filter(([, nota]) => nota === 'fuera').map(([par]) => par))
}

const URGENCIA: Record<Nota, number> = { mal: 0, regular: 1, bien: 2, fuera: 3 }

/** Los cambios de hoy. Se decide con lo de los días anteriores, así que no varía mientras se practica. */
export function planDe(intentos: Intento[], hoy: string): string[] {
  const antes = cambiosDe(intentos.filter((i) => fechaDe(i) < hoy))
  const quitados = quitadosDe(intentos)
  const tocan = antes
    .filter((c) => c.toca <= hoy && !quitados.has(c.par))
    .sort((a, b) => URGENCIA[a.ultima] - URGENCIA[b.ultima] || a.toca.localeCompare(b.toca) || a.bpm - b.bpm)
    .slice(0, POR_DIA)

  const aprendiendo = antes.filter((c) => !c.dominado).length
  const conocidos = new Set(antes.map((c) => c.par))
  // Tres para empezar y después uno al día, sin pasar de cuatro a medio aprender.
  const cupo = aprendiendo < POR_DIA ? Math.min(Math.max(1, 3 - aprendiendo), POR_DIA - tocan.length) : 0
  const nuevos = CAMINO.filter((par) => !conocidos.has(par) && !quitados.has(par)).slice(0, cupo)
  return [...tocan.map((c) => c.par), ...nuevos]
}

export const hechosHoy = (intentos: Intento[], hoy: string) =>
  new Set(intentos.filter((i) => i.nota !== 'fuera' && fechaDe(i) === hoy).map((i) => i.par))

/** Lo que se oyó en un minuto: cuántos acordes salieron, en total y de cada uno. */
export interface Oido {
  bien: number
  total: number
  porAcorde: number[]
}

/** Null si no se oyó lo suficiente como para opinar. `compases` puede tener huecos. */
export function resumirEscucha(compases: Veredicto[], total: number, cuantos = 2): Oido | null {
  const juzgados = compases.filter(Boolean)
  if (juzgados.length < total - 2 || juzgados.filter((v) => v === 'nada').length > total * 0.6) return null
  const porAcorde = Array.from({ length: cuantos }, (_, acorde) => compases.filter((v, n) => v === 'bien' && n % cuantos === acorde).length)
  return { bien: porAcorde.reduce((a, b) => a + b), total, porAcorde }
}

/** Una propuesta: el micrófono se equivoca a veces, así que decide quien toca. */
export const notaSegun = ({ bien, total }: Oido): Exclude<Nota, 'fuera'> => (bien >= total * 0.8 ? 'bien' : bien >= total * 0.5 ? 'regular' : 'mal')

/** Cuál sale menos, si la diferencia no puede ser casualidad. */
export function masDificil({ porAcorde }: Oido) {
  const menos = Math.min(...porAcorde)
  return Math.max(...porAcorde) - menos < 2 ? null : porAcorde.indexOf(menos)
}
