/** Comprueba si suena el acorde que toca. No adivina cuál es: ya se sabe, y basta con compararlo con los demás. */
import { CUERDAS } from '../datos/afinacion'
import { CIFRAS, posicionDe } from '../datos/cambios'

/** Muestras por tramo: a 48 kHz son 0,34 s, lo justo para separar dos semitonos graves. */
export const TRAMO = 16384
/** Fuera de aquí hay golpes, voces y el clic del metrónomo. */
const GRAVE = 75
const AGUDA = 1000

export type Veredicto = 'bien' | 'otro' | 'nada'

/** Parte de la energía que está en notas y no en ruido. Límites medidos con guitarra simulada: 95 % de acordes reconocidos. */
const TONAL_MIN = 0.33
/** Parecido mínimo con el acorde que toca, de 0 a 1. */
const PARECIDO_MIN = 0.7
/** Cuánto puede parecerse más a otro acorde: varios comparten casi todas las notas. */
const VENTAJA_MAX = 0.1

const unidad = (v: number[]) => {
  const largo = Math.hypot(...v) || 1
  return v.map((n) => n / largo)
}
const parecido = (a: number[], b: number[]) => a.reduce((suma, n, i) => suma + n * b[i], 0)

/** Cuánto suena cada una de las doce notas en un acorde, contando los primeros armónicos de cada cuerda. */
function perfilDe(cifra: string) {
  const { trastes, trasteBase } = posicionDe(cifra)
  const notas = Array<number>(12).fill(0)
  trastes.forEach((traste, cuerda) => {
    if (traste < 0) return
    const midi = CUERDAS[cuerda].midi + (traste > 0 ? traste + trasteBase - 1 : 0)
    for (let armonico = 1; armonico <= 5; armonico++) notas[Math.round(midi + 12 * Math.log2(armonico)) % 12] += 0.75 ** (armonico - 1)
  })
  return unidad(notas.map(Math.sqrt))
}
let perfiles: Map<string, number[]> | undefined
const obtenerPerfiles = () => (perfiles ??= new Map(CIFRAS.map((cifra) => [cifra, perfilDe(cifra)])))

/** Junta lo que se oye durante un compás. Recibe el espectro en decibelios de un AnalyserNode con `fftSize` TRAMO. */
export function crearOido(muestreo: number, a4: number) {
  const ancho = muestreo / TRAMO
  const primero = Math.ceil(GRAVE / ancho)
  const ultimo = Math.floor(AGUDA / ancho)
  const nivel = new Float64Array(ultimo + 3)
  let notas = Array<number>(12).fill(0)
  let tonal = 0
  let total = 0

  const vaciar = () => {
    notas = Array<number>(12).fill(0)
    tonal = total = 0
  }

  return {
    vaciar,

    oir(espectro: Float32Array) {
      for (let k = primero - 2; k <= ultimo + 2; k++) nivel[k] = 10 ** (espectro[k] / 20) // un silencio total es −∞, y da 0
      for (let k = primero; k <= ultimo; k++) {
        total += nivel[k] ** 2
        if (nivel[k] <= nivel[k - 1] || nivel[k] < nivel[k + 1]) continue
        // El pico exacto cae entre dos muestras del espectro.
        const pico = k + (nivel[k - 1] - nivel[k + 1]) / (2 * (nivel[k - 1] - 2 * nivel[k] + nivel[k + 1]) || 1)
        const midi = 69 + 12 * Math.log2((pico * ancho) / a4)
        const nota = Math.round(midi)
        // La raíz acerca las cuerdas flojas a las fuertes; lo que cae entre dos notas casi no cuenta.
        notas[nota % 12] += Math.sqrt(nivel[k]) * Math.exp(-(((midi - nota) / 0.25) ** 2))
        for (let i = k - 2; i <= k + 2; i++) if (nivel[k] > nivel[k - 2] * 2 && nivel[k] > nivel[k + 2] * 2) tonal += nivel[i] ** 2
      }
    },

    /** Medidas en crudo, para ajustar los límites. */
    medir(esperada: string, otra: string) {
      const oidas = unidad(notas)
      const con = (cifra: string) => parecido(oidas, obtenerPerfiles().get(cifra)!)
      const suyo = con(esperada)
      return { tonal: total ? tonal / total : 0, suyo, otra: con(otra), mejor: Math.max(...CIFRAS.map(con)) }
    },

    /** Qué sonó en el compás; después empieza de cero con el siguiente. */
    juzgar(esperada: string, otra: string): Veredicto {
      const m = this.medir(esperada, otra)
      vaciar()
      if (m.tonal < TONAL_MIN) return 'nada'
      return m.suyo >= PARECIDO_MIN && m.suyo > m.otra && m.mejor - m.suyo <= VENTAJA_MAX ? 'bien' : 'otro'
    },
  }
}
