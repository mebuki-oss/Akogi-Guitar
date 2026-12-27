import * as Tone from 'tone'
import { CUERDAS, cuerdasElegidas, midiAFrecuencia } from '../datos/afinacion'
import type { Posicion } from '../datos/acordes'
import { ajustesLocales } from '../lib/ajustesLocales'
import { sintetizarCuerda } from './karplus'
import { iniciarAudio, obtenerSalida } from './motor'

type AlPulsar = (cuerda: number) => void

const muestras = new Map<number, Tone.ToneAudioBuffer>()
const sonando = new Map<number, Tone.ToneBufferSource>()
let caja: Tone.Filter | undefined
let a4Muestras = 0

function muestra(midi: number) {
  const { a4 } = ajustesLocales()
  if (a4 !== a4Muestras) {
    muestras.clear() // cambió la referencia: hay que volver a sintetizar
    a4Muestras = a4
  }
  let buffer = muestras.get(midi)
  if (!buffer) {
    buffer = Tone.ToneAudioBuffer.fromArray(
      sintetizarCuerda(midiAFrecuencia(midi), Tone.getContext().sampleRate),
    )
    muestras.set(midi, buffer)
  }
  return buffer
}

/** Realce grave que imita la resonancia de la caja. */
const obtenerCaja = () =>
  (caja ??= new Tone.Filter({ type: 'peaking', frequency: 180, Q: 0.8, gain: 5 }).connect(obtenerSalida()))

function pulsar(cuerda: number, midi: number, momento: number, volumen: number, alPulsar: AlPulsar) {
  sonando.get(cuerda)?.stop(momento) // una cuerda solo da una nota a la vez
  const fuente = new Tone.ToneBufferSource({ url: muestra(midi), fadeOut: 0.03 }).connect(obtenerCaja())
  fuente.onended = () => {
    if (sonando.get(cuerda) === fuente) sonando.delete(cuerda)
  }
  fuente.start(momento, 0, undefined, volumen)
  sonando.set(cuerda, fuente)
  Tone.getDraw().schedule(() => alPulsar(cuerda), momento)
}

/** La nota de referencia de una cuerda, en la afinación elegida. */
export async function tocarCuerda(cuerda: number, alPulsar: AlPulsar) {
  await iniciarAudio()
  const { midi } = cuerdasElegidas()[cuerda]
  muestra(midi)
  pulsar(cuerda, midi, Tone.now(), 0.7, alPulsar)
}

export async function rasguear({ trastes, trasteBase }: Posicion, alPulsar: AlPulsar) {
  await iniciarAudio()
  const notas = trastes.map((t, i) => (t < 0 ? null : CUERDAS[i].midi + (t > 0 ? t + trasteBase - 1 : 0)))
  notas.forEach((midi) => midi !== null && muestra(midi)) // sintetizar antes de fijar el inicio
  const inicio = Tone.now()
  let orden = 0
  notas.forEach((midi, cuerda) => {
    if (midi === null) sonando.get(cuerda)?.stop(inicio)
    else pulsar(cuerda, midi, inicio + orden++ * 0.045, 0.38, alPulsar)
  })
}
