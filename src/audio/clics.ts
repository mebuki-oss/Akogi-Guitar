import * as Tone from 'tone'
import type { Acento } from '../datos/compases'
import { obtenerSalida } from './motor'

const SONIDOS: Record<Acento, [frecuencia: number, volumen: number]> = {
  fuerte: [2100, 1],
  medio: [1550, 0.65],
  debil: [1100, 0.45],
}

let sinte: Tone.Synth | undefined

export function sonarClic(acento: Acento, momento: number) {
  sinte ??= new Tone.Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 },
  }).connect(obtenerSalida())
  const [frecuencia, volumen] = SONIDOS[acento]
  sinte.triggerAttackRelease(frecuencia, 0.05, momento, volumen)
}
