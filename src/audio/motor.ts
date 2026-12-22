import * as Tone from 'tone'

let salida: Tone.Limiter | undefined

/** Salida común con limitador para evitar saturación. */
export const obtenerSalida = () => (salida ??= new Tone.Limiter(-2).toDestination())

/** Los navegadores exigen un gesto del usuario antes de sonar. */
export const iniciarAudio = () => Tone.start()
