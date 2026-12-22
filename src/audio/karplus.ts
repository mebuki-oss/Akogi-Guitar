/**
 * Cuerda pulsada por Karplus-Strong. El retardo fraccionario (filtro pasa-todo)
 * mantiene la afinación exacta, imprescindible para un tono de referencia.
 */
export function sintetizarCuerda(frecuencia: number, muestreo: number, segundos = 4) {
  const total = Math.floor(muestreo * segundos)
  const y = new Float32Array(total)
  const brillo = Math.max(0.12, Math.min(0.5, 41 / frecuencia)) // las agudas pierden energía más deprisa
  const periodo = muestreo / frecuencia - brillo // retardo que añade el filtro de amortiguación
  const n = Math.floor(periodo - 0.2)
  const fraccion = periodo - n
  const c = (1 - fraccion) / (1 + fraccion)
  const perdida = 10 ** (-3 / (frecuencia * Math.max(3.5, 8 - frecuencia / 90)))

  // Púa: ruido suavizado, pulsado a 1/6 de la cuerda y sin componente continua.
  const ruido = new Float32Array(n)
  let previo = 0
  for (let i = 0; i < n; i++) ruido[i] = previo = previo * 0.55 + (Math.random() * 2 - 1) * 0.45
  const pua = Math.max(1, Math.round(n / 6))
  const excitacion = ruido.map((v, i) => v - ruido[(i - pua + n) % n])
  const media = excitacion.reduce((a, b) => a + b, 0) / n

  let entradaPrevia = 0
  let salidaPrevia = 0
  let pico = 0
  for (let i = 0; i < total; i++) {
    if (i < n) y[i] = excitacion[i] - media
    else {
      const entrada = perdida * ((1 - brillo) * y[i - n] + (i > n ? brillo * y[i - n - 1] : 0))
      y[i] = c * entrada + entradaPrevia - c * salidaPrevia
      entradaPrevia = entrada
      salidaPrevia = y[i]
    }
    pico = Math.max(pico, Math.abs(y[i]))
  }
  for (let i = 0; i < total; i++) y[i] /= pico
  return y
}
