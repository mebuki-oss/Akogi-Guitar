import datos from './acordes.json'

export interface Posicion {
  trastes: number[]
  dedos: number[]
  cejillas: number[]
  trasteBase: number
}
export type Tipo = 'major' | 'minor' | '7'

export const RAICES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B']

export const TIPOS: { valor: Tipo; sufijo: string }[] = [
  { valor: 'major', sufijo: '' },
  { valor: 'minor', sufijo: 'm' },
  { valor: '7', sufijo: '7' },
]

export const posicionesDe = (raiz: number, tipo: Tipo) =>
  (datos as Record<Tipo, Posicion[]>[])[raiz][tipo]
