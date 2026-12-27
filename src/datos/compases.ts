export type Acento = 'fuerte' | 'medio' | 'debil'
export interface Compas {
  nombre: string
  acentos: Acento[]
  unidad: 'negras' | 'corcheas'
  /** Pulsos marcados que forman un tiempo del compás. */
  pulsosPorTiempo: number
}

export const BPM_MIN = 30
export const BPM_MAX = 240

export const COMPASES: Compas[] = [
  { nombre: '2/4', acentos: ['fuerte', 'debil'], unidad: 'negras', pulsosPorTiempo: 1 },
  { nombre: '3/4', acentos: ['fuerte', 'debil', 'debil'], unidad: 'negras', pulsosPorTiempo: 1 },
  { nombre: '4/4', acentos: ['fuerte', 'debil', 'debil', 'debil'], unidad: 'negras', pulsosPorTiempo: 1 },
  { nombre: '6/8', acentos: ['fuerte', 'debil', 'debil', 'medio', 'debil', 'debil'], unidad: 'corcheas', pulsosPorTiempo: 3 },
]

/** El que se usa para tocar uno que Akogi no tiene: 12/8 se cuenta como 6/8. */
export const compasDe = (nombre: string) =>
  COMPASES.find((c) => c.nombre === (nombre.endsWith('/8') ? '6/8' : nombre)) ?? COMPASES.find((c) => c.nombre === '4/4')!

const TEMPOS: [number, string][] = [
  [60, 'Largo'], [76, 'Adagio'], [108, 'Andante'], [120, 'Moderato'], [168, 'Allegro'], [200, 'Presto'],
]
export const nombreTempo = (bpm: number) => TEMPOS.find(([max]) => bpm < max)?.[1] ?? 'Prestissimo'
