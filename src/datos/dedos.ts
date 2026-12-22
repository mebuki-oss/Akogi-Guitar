/** Dedos de la mano izquierda, numerados como en los diagramas de acordes. */
export const DEDOS = [
  { numero: 1, color: 'var(--dedo-1)' },
  { numero: 2, color: 'var(--dedo-2)' },
  { numero: 3, color: 'var(--dedo-3)' },
  { numero: 4, color: 'var(--dedo-4)' },
]

export const colorDedo = (numero: number) => (DEDOS[numero - 1] ?? DEDOS[0]).color
