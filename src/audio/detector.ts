/** Banda útil de las seis cuerdas y sus primeros armónicos; fuera de ella solo hay ruido. */
export const BANDA = { grave: 70, aguda: 1000 }

const VENTANA = 4096
/** Rango de una guitarra, con margen para cuerdas muy desafinadas. */
const FRECUENCIA_MIN = 63
const FRECUENCIA_MAX = 500
/** Por debajo de este nivel (RMS, unos −76 dB) no hay ninguna cuerda sonando. */
const NIVEL_MIN = 0.00015
/** Con esta claridad basta una lectura; entre las dos, tienen que coincidir varias seguidas. */
const CLARIDAD_SEGURA = 0.9
const CLARIDAD_MIN = 0.55
const COINCIDENCIAS = 3
/** Cuánto puede bajar la claridad de una nota antes de dejar de medirla. */
const CAIDA = 0.15
const RETENCION = 1500
const RETENCION_MAX = 4000
/** Retardo máximo, en muestras, para afinar la medida con varios periodos. */
const ALCANCE = 1200

const semitonos = (a: number, b: number) => Math.abs(12 * Math.log2(a / b))

/** La señal multiplicada por ella misma `k` muestras después. De cuatro en cuatro cuesta la mitad, y se repite unas 7000 veces por segundo. */
function producto(x: Float32Array, k: number) {
  const n = x.length - k
  let a = 0
  let b = 0
  let c = 0
  let d = 0
  let i = 0
  for (; i + 3 < n; i += 4) {
    a += x[i] * x[i + k]
    b += x[i + 1] * x[i + k + 1]
    c += x[i + 2] * x[i + k + 2]
    d += x[i + 3] * x[i + k + 3]
  }
  for (; i < n; i++) a += x[i] * x[i + k]
  return a + b + c + d
}

/** Parecido (−1 a 1) entre la señal y ella misma `k` muestras después. `total`: dos veces la energía de toda la señal. */
function parecido(x: Float32Array, k: number, total: number) {
  let energia = total
  for (let i = 0; i < k; i++) energia -= x[i] * x[i] + x[x.length - 1 - i] * x[x.length - 1 - i]
  return energia > 0 ? (2 * producto(x, k)) / energia : 0
}

/** Posición exacta de un pico entre muestras, con la parábola que pasa por sus vecinos. */
const vertice = (k: number, a: number, b: number, c: number) => k + (a - c) / (2 * (a - 2 * b + c) || 1)

/**
 * Tono por autocorrelación normalizada (método de McLeod), buscando solo periodos posibles
 * en una guitarra: así el ruido grave no puede ganar a la cuerda.
 */
function buscarTono(x: Float32Array, muestreo: number, nsdf: Float32Array): [frecuencia: number, claridad: number] {
  const primero = Math.floor(muestreo / FRECUENCIA_MAX)
  const ultimo = Math.ceil(muestreo / FRECUENCIA_MIN)
  // Igual que `parecido`, pero restando la energía de los bordes en vez de volver a sumarla.
  const total = 2 * producto(x, 0)
  let energia = total
  for (let k = 1; k <= ultimo + 1; k++) {
    energia -= x[k - 1] ** 2 + x[x.length - k] ** 2
    if (k < primero - 1) continue
    nsdf[k] = energia > 0 ? (2 * producto(x, k)) / energia : 0
  }
  const esPico = (k: number) => nsdf[k] > nsdf[k - 1] && nsdf[k] >= nsdf[k + 1]
  let maximo = 0
  for (let k = primero; k <= ultimo; k++) if (esPico(k) && nsdf[k] > maximo) maximo = nsdf[k]
  if (!maximo) return [0, 0]
  // El primer pico casi tan alto como el mayor es el periodo; los siguientes son sus múltiplos.
  let pico = primero
  while (!esPico(pico) || nsdf[pico] < maximo * 0.88) pico++
  const claridad = nsdf[pico]
  let periodo = vertice(pico, nsdf[pico - 1], claridad, nsdf[pico + 1])

  // Medir sobre varios periodos reparte el error y aleja el sesgo del ruido.
  for (let m = 2; m * periodo < ALCANCE; m *= 2) {
    const centro = Math.round(m * periodo)
    const margen = Math.max(3, Math.round(centro * 0.015))
    const v = Array.from({ length: 2 * margen + 3 }, (_, i) => parecido(x, centro - margen - 1 + i, total))
    let mejor = 1
    for (let i = 2; i < v.length - 1; i++) if (v[i] > v[mejor]) mejor = i
    if (v[mejor] < claridad * 0.6 || v[mejor] < v[mejor - 1] || v[mejor] < v[mejor + 1]) break
    periodo = vertice(centro - margen - 1 + mejor, v[mejor - 1], v[mejor], v[mejor + 1]) / m
  }
  return [muestreo / periodo, claridad]
}

/** Sigue el tono de una cuerda. Espera audio ya filtrado a BANDA. */
export function crearDetector(muestreo: number) {
  // Tras el filtro sobran muestras: tomar una de cada `salto` alarga la ventana sin costar más.
  const salto = muestreo > 64000 ? 4 : 2
  const reducidas = new Float32Array(VENTANA)
  const nsdf = new Float32Array(VENTANA)
  const recientes: number[] = []
  const candidatas: number[] = []
  let mejorClaridad = 0
  let medida = -Infinity // última lectura fiable
  let oida = -Infinity // última vez que se oyó la nota, aunque ya débil

  return {
    /** Muestras que hay que entregar en cada llamada. */
    muestras: VENTANA * salto,

    /** Frecuencia de la cuerda que suena, o null si no hay ninguna. `ahora` en ms. */
    leer(entrada: Float32Array, ahora: number): number | null {
      let energia = 0
      for (let i = 0; i < VENTANA; i++) {
        reducidas[i] = entrada[i * salto]
        energia += reducidas[i] ** 2
      }
      const suena = Math.sqrt(energia / VENTANA) > NIVEL_MIN
      let [frecuencia, claridad] = suena ? buscarTono(reducidas, muestreo / salto, nsdf) : [0, 0]

      if (claridad > CLARIDAD_MIN) {
        const previa = recientes.at(-1)
        // Al apagarse, la cuerda puede leerse una octava arriba o abajo: sigue siendo la misma nota.
        if (previa && semitonos(frecuencia, previa * 2) < 0.4) frecuencia /= 2
        else if (previa && claridad < CLARIDAD_SEGURA && semitonos(frecuencia, previa / 2) < 0.6) frecuencia *= 2

        if (previa !== undefined && semitonos(frecuencia, previa) < 0.6) {
          candidatas.length = 0
          oida = ahora
          mejorClaridad = Math.max(mejorClaridad, claridad)
          // Ya muy débil, el ruido la desvía: se mantiene la última lectura buena.
          if (claridad > mejorClaridad - CAIDA) anotar(frecuencia, ahora)
        } else {
          if (candidatas.length && semitonos(frecuencia, candidatas.at(-1)!) > 0.4) candidatas.length = 0
          candidatas.push(frecuencia)
          if (claridad > CLARIDAD_SEGURA || candidatas.length >= COINCIDENCIAS) {
            recientes.length = 0
            mejorClaridad = claridad
            oida = ahora
            anotar(frecuencia, ahora)
          }
        }
      } else candidatas.length = 0

      if (ahora - oida > RETENCION || ahora - medida > RETENCION_MAX) recientes.length = 0
      return recientes.length ? [...recientes].sort((a, b) => a - b)[recientes.length >> 1] : null
    },
  }

  function anotar(frecuencia: number, ahora: number) {
    recientes.push(frecuencia)
    if (recientes.length > 5) recientes.shift()
    medida = ahora
  }
}
