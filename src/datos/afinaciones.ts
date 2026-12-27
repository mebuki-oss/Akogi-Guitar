/** Las afinaciones del afinador, de la 6ª cuerda (grave) a la 1ª (aguda). */
export interface Cuerda {
  nota: string
  numero: number
  midi: number
  grosor: number
}

/** La estándar. Los acordes y el entrenador usan siempre esta. */
export const CUERDAS: Cuerda[] = [
  { nota: 'E2', numero: 6, midi: 40, grosor: 5 },
  { nota: 'A2', numero: 5, midi: 45, grosor: 4.2 },
  { nota: 'D3', numero: 4, midi: 50, grosor: 3.4 },
  { nota: 'G3', numero: 3, midi: 55, grosor: 2.6 },
  { nota: 'B3', numero: 2, midi: 59, grosor: 2 },
  { nota: 'E4', numero: 1, midi: 64, grosor: 1.5 },
]

const BEMOLES = ['E♭2', 'A♭2', 'D♭3', 'G♭3', 'B♭3', 'E♭4']

export const AFINACIONES = {
  standard: CUERDAS,
  dropD: CUERDAS.map((c) => (c.numero === 6 ? { ...c, nota: 'D2', midi: 38 } : c)),
  ebStandard: CUERDAS.map((c, i) => ({ ...c, nota: BEMOLES[i], midi: c.midi - 1 })),
}
export type IdAfinacion = keyof typeof AFINACIONES
export const IDS_AFINACION = Object.keys(AFINACIONES) as IdAfinacion[]
export const esAfinacion = (v: unknown): v is IdAfinacion => IDS_AFINACION.some((id) => id === v)
