import { useCallback, useState } from 'react'

/** Cuenta los toques de cada cuerda; cada incremento lanza su vibración. */
export function usePulsaciones() {
  const [pulsaciones, setPulsaciones] = useState([0, 0, 0, 0, 0, 0])
  const alPulsar = useCallback(
    (cuerda: number) => setPulsaciones((p) => p.map((v, i) => (i === cuerda ? v + 1 : v))),
    [],
  )
  return { pulsaciones, alPulsar }
}
