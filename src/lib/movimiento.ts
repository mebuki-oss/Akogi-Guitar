/** Cómo se mueve la interfaz: las mismas curvas y muelles en todas partes. */

/** Para entrar y para salir: arranca rápido y frena. index.css repite esta curva en `.entrar`. */
export const CURVA = [0.2, 0, 0, 1] as const
/** El fondo que se desliza hasta la opción elegida. */
export const MARCADOR = { type: 'spring', stiffness: 480, damping: 36 } as const
/** Lo mismo para una raya fina, que recorre más distancia. */
export const RAYA = { type: 'spring', stiffness: 700, damping: 48 } as const
