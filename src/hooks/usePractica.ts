import { useEffect, useState, useSyncExternalStore } from 'react'
import { claveFecha, obtenerEstado, suscribir } from '../lib/practiceStore'

export const usePractica = () => useSyncExternalStore(suscribir, obtenerEstado)

/** Fecha de hoy; se renueva a medianoche o al volver a la aplicación. */
export function useHoy() {
  const [hoy, setHoy] = useState(() => claveFecha())
  useEffect(() => {
    const revisar = () => setHoy(claveFecha())
    const reloj = setInterval(revisar, 20_000)
    document.addEventListener('visibilitychange', revisar)
    return () => {
      clearInterval(reloj)
      document.removeEventListener('visibilitychange', revisar)
    }
  }, [])
  return hoy
}
