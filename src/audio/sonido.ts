/** Todo lo que necesita Tone.js. Se carga aparte (carga.ts) para que Akogi abra antes. */
import * as Tone from 'tone'

export { sonarClic } from './clics'
export { rasguear, tocarCuerda } from './cuerdas'
export { iniciarAudio } from './motor'

export const fijarBpm = (bpm: number) => {
  Tone.getTransport().bpm.value = bpm
}

export function pararPulso() {
  Tone.getTransport().stop().cancel()
  Tone.getDraw().cancel(0) // sin el 0 se salva el pulso que está a punto de sonar, y se pintaría ya parado
}

/** `alSonar` recibe el momento exacto de cada negra, y devuelve lo que hay que pintar cuando se oiga. */
export function iniciarPulso(alSonar: (momento: number) => () => void) {
  const transporte = Tone.getTransport()
  transporte.stop().cancel()
  transporte.scheduleRepeat((momento) => Tone.getDraw().schedule(alSonar(momento), momento), '4n')
  transporte.start('+0.05')
}

/** Negras desde el inicio, con decimales, según el reloj de audio. */
export function pulsosTranscurridos() {
  const transporte = Tone.getTransport()
  return transporte.getTicksAtTime(Tone.immediate()) / transporte.PPQ
}
