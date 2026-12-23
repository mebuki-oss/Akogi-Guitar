import { useEffect } from 'react'
import { registrarUso, type Categoria } from '../lib/practiceStore'

const LATIDO = 10_000
/** Más tiempo sin latido significa que el dispositivo durmió: eso no es práctica. En segundo plano llega cada minuto. */
const DORMIDO = 150_000

/**
 * Anota cuánto tiempo estuvo en marcha una herramienta, si el usuario lo activó.
 * Con `aLaVista` solo cuenta mientras Akogi está en pantalla.
 */
export function useRegistroAutomatico(categoria: Categoria, enUso: boolean, aLaVista = false) {
  useEffect(() => {
    if (!enUso) return
    let inicio = Date.now()
    let despierto = inicio
    let cuenta = !aLaVista || !document.hidden
    const anotar = () => {
      const ahora = Date.now()
      if (cuenta) registrarUso(categoria, inicio, ahora - despierto > DORMIDO ? despierto : ahora)
      inicio = despierto = ahora
      cuenta = !aLaVista || !document.hidden
    }
    const reloj = setInterval(() => {
      if (Date.now() - despierto > DORMIDO) anotar()
      despierto = Date.now()
    }, LATIDO)
    window.addEventListener('pagehide', anotar)
    document.addEventListener('visibilitychange', anotar) // en segundo plano Android puede cerrar Akogi sin avisar
    return () => {
      clearInterval(reloj)
      window.removeEventListener('pagehide', anotar)
      document.removeEventListener('visibilitychange', anotar)
      anotar()
    }
  }, [categoria, enUso, aLaVista])
}
