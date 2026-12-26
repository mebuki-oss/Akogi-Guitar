/** Cambios entre dos acordes. Un par vale en los dos sentidos y se guarda siempre igual: «C-G». */
import { posicionesDe, RAICES, TIPOS, type Posicion } from './acordes'

const ACORDES = new Map(RAICES.flatMap((nota, raiz) => TIPOS.map(({ valor: tipo, sufijo }) => [nota + sufijo, { raiz, tipo }] as const)))
export const CIFRAS = [...ACORDES.keys()]

export const acordeDe = (cifra: string) => ACORDES.get(cifra)!
export const posicionDe = (cifra: string): Posicion => {
  const { raiz, tipo } = acordeDe(cifra)
  return posicionesDe(raiz, tipo)[0]
}

export const parDe = (a: string, b: string) => [a, b].sort((x, y) => CIFRAS.indexOf(x) - CIFRAS.indexOf(y)).join('-')
export const cifrasDe = (par: string) => par.split('-') as [string, string]
export const esPar = (v: unknown): v is string => {
  if (typeof v !== 'string') return false
  const [a, b, ...resto] = v.split('-')
  return !resto.length && a !== b && ACORDES.has(a) && ACORDES.has(b) && parDe(a, b) === v
}

/** El que se practica sin comprar nada. */
export const PAR_GRATIS = parDe('G', 'C')

/** Orden en que se proponen los cambios nuevos: primero los que mueven pocos dedos, al final las cejillas. */
export const CAMINO = [
  ['Em', 'Am'], ['E', 'Am'], ['C', 'Am'], ['Am', 'Dm'], ['G', 'C'], ['Em', 'G'], ['A', 'D'], ['D', 'E'], ['G', 'D'], ['Em', 'C'],
  ['A', 'E'], ['Em', 'D'], ['Dm', 'C'], ['E7', 'Am'], ['G7', 'C'], ['A7', 'D'], ['D7', 'G'], ['Em', 'B7'], ['E', 'B7'], ['Am', 'G'],
  ['C', 'F'], ['Am', 'F'], ['F', 'G'], ['Dm', 'F'], ['D', 'Bm'], ['G', 'Bm'], ['Em', 'Bm'], ['A', 'F♯m'], ['F', 'B♭'], ['E', 'B'],
].map(([a, b]) => parDe(a, b))

/** Con qué acorde practicar otro: el primero del camino que lo lleva o, si no hay, el que está una cuarta más arriba. */
export const companeroDe = (cifra: string) => {
  const par = CAMINO.map(cifrasDe).find((dos) => dos.includes(cifra))
  return par ? par[par[0] === cifra ? 1 : 0] : RAICES[(acordeDe(cifra).raiz + 5) % RAICES.length]
}

export type Consejo = { tipo: 'forma' | 'juntos' } | { tipo: 'quietos' | 'deslizan'; dedos: number[] }

/** Dónde pisa cada dedo: cuerdas y traste contado desde la cejuela. */
function pisadas({ trastes, dedos, trasteBase }: Posicion) {
  const porDedo = new Map<number, { cuerdas: number[]; traste: number }>()
  dedos.forEach((dedo, cuerda) => {
    if (!dedo) return
    const pisada = porDedo.get(dedo) ?? { cuerdas: [], traste: trastes[cuerda] + trasteBase - 1 }
    pisada.cuerdas.push(cuerda)
    porDedo.set(dedo, pisada)
  })
  return porDedo
}

/** Qué hacer con los dedos al cambiar, comparando las dos posiciones. */
export function consejoDe(par: string): Consejo {
  const [a, b] = cifrasDe(par).map((cifra) => pisadas(posicionDe(cifra)))
  const comunes = [...a.keys()].filter((dedo) => b.has(dedo)).sort()
  const mismasCuerdas = comunes.filter((dedo) => String(a.get(dedo)!.cuerdas) === String(b.get(dedo)!.cuerdas))
  const salto = (dedo: number) => b.get(dedo)!.traste - a.get(dedo)!.traste

  const quietos = mismasCuerdas.filter((dedo) => !salto(dedo))
  if (quietos.length) return { tipo: 'quietos', dedos: quietos }

  const [uno] = comunes
  const lado = uno && b.get(uno)!.cuerdas[0] - a.get(uno)!.cuerdas[0]
  const igual = (dedo: number) =>
    salto(dedo) === salto(uno) && String(a.get(dedo)!.cuerdas.map((cuerda) => cuerda + lado)) === String(b.get(dedo)!.cuerdas)
  if (comunes.length === a.size && comunes.length === b.size && comunes.every(igual)) return { tipo: 'forma' }

  return mismasCuerdas.length ? { tipo: 'deslizan', dedos: mismasCuerdas } : { tipo: 'juntos' }
}
